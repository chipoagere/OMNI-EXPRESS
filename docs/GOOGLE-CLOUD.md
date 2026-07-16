# OMNI EXPRESS on Google Cloud — the always-on WhatsApp receiver

This guide puts OMNI on a small Google Cloud VM so branch texts are received
and recorded **24/7**, even when every office computer is off.

## The honest part first: where the WhatsApp number comes from

Google Cloud **hosts the receiver**; it cannot mint a WhatsApp number.
A WhatsApp number is always a real phone number that WhatsApp has verified.
Your options, in order of practicality:

| Option | What it is | Trade-offs |
|---|---|---|
| **A. Your existing number + QR bridge (what this repo ships)** | The current OMNI number (e.g. `+263 78 401 5494`) stays on its SIM. The cloud VM links to it as a *Linked Device* (exactly like WhatsApp Web) and forwards every text into the app. | Works today, no Meta approval, phone keeps working normally. Unofficial API → small ban risk under heavy use; the phone must come online occasionally. |
| **B. Meta WhatsApp Cloud API** | An official virtual/business number registered with Meta. | Meta's SMS verification has been an impassable wall for Zimbabwe numbers (already attempted). The app's webhook already speaks Meta's format if this ever unblocks — just fill the `WHATSAPP_*` env vars. |
| **C. Twilio WhatsApp sender** | A Twilio virtual number approved for WhatsApp Business. | Real monthly cost + Meta business verification, but it's the legitimate "virtual number in the cloud" if the business outgrows option A. |

Recommendation: **run option A on the VM now**; move to B/C when the business
needs official standing. Nothing in the app changes — only where messages
enter from.

## Every registered phone is a BRANCH phone

Numbers are registered per **branch** (Setup wizard step 3, or the Branches
page later). Routing for an incoming text:

1. If the message names a branch ("`Pomona received 500 from …`"), it goes there.
2. Otherwise it goes to the **sender's branch** — looked up by which branch
   registered that phone number.
3. The bridge refuses texts from numbers no branch has registered.

The bridge re-reads the registered branch phones from the app **every minute**
(via `/api/bridge/allowed`, guarded by `BRIDGE_SECRET`), so adding a branch
phone in the app is enough — nothing to restart.

## Deploy (about 15 minutes)

Prereqs: a Google Cloud account with billing, and the
[gcloud CLI](https://cloud.google.com/sdk/docs/install) (`gcloud auth login`).

### 1. Prepare `.env.local`

On your machine, in the project root, make sure `.env.local` has production
values (see `.env.example`):

```
AUTH_SECRET=<long random string — NOT the dev default>
BRIDGE_SECRET=<another long random string>
WHATSAPP_ENFORCE_ALLOWLIST="true"
LLM_API_KEY=<your OpenRouter key>
```

### 2. Create the VM

```bash
PROJECT_ID=your-project-id bash cloud/gcp/deploy-vm.sh
```

This creates an `e2-small` Debian VM with Docker, a static IP, and an HTTP
firewall rule. It prints the app URL at the end.

### 3. Copy the project up and start it

```bash
gcloud compute scp --recurse . omni-express:~/omni --zone=europe-west1-b
gcloud compute ssh omni-express --zone=europe-west1-b
# on the VM:
cd ~/omni && sudo docker compose up -d --build
```

### 4. Link the WhatsApp number (first run only)

```bash
sudo docker compose logs -f bridge
```

A QR code appears in the terminal. On the phone that owns the OMNI number:
**WhatsApp → Settings → Linked Devices → Link a device** → scan. The session
is saved on the VM's disk — you will not scan again, even after reboots.

### 5. Run the setup wizard

Open `http://<static-ip>` in a browser. The first visit opens the setup
wizard: create the executive account, name the business, add each branch with
its **branch phone number**, and drag-and-drop your current records.

Then text the OMNI number from a registered branch phone:

```
Pomona - John Doe deposited 500
```

It appears on the Pomona dashboard within seconds, pending confirmation.

## Day-2 operations

- **Logs:** `sudo docker compose logs -f app` / `... -f bridge`
- **Update the code:** re-run the `scp`, then `sudo docker compose up -d --build`
- **Backup the ledger:** it's the Docker volume `omni-data`
  (`sudo docker run --rm -v omni_omni-data:/d -v $PWD:/out debian cp /d/omni-data.json /out/`)
  — schedule a daily [disk snapshot](https://cloud.google.com/compute/docs/disks/scheduled-snapshots) as well.
- **HTTPS:** point a domain at the static IP and put
  [Caddy](https://caddyserver.com) in front (add a `caddy` service to the
  compose file), or use a Cloudflare tunnel like the demo did.
- **Cost:** e2-small + 20 GB disk + static IP ≈ **US$15–20/month**.

## Why a VM and not Cloud Run?

Cloud Run containers are stateless and stop when idle. The bridge must hold a
**live WhatsApp session open 24/7** and both services need a persistent disk
(the ledger file, the WhatsApp session). One small always-on VM is the
simplest correct shape. When the business outgrows the JSON ledger, the
senior-dev path is Postgres (Cloud SQL) + Cloud Run for the app — the bridge
stays on a VM either way.
