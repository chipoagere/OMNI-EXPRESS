# OMNI EXPRESS — Deployment Runbook

A pragmatic guide to getting OMNI live safely. This covers the app as it stands
(prototype hardened for a controlled pilot). Items marked **[senior dev]** are
deeper platform work intentionally left for the incoming senior engineer.

---

## 1. What runs where

Two long-running processes:

1. **The web app** — Next.js. Build once, run in production mode.
2. **The WhatsApp bridge** (`whatsapp-bridge.mjs`) — links the OMNI WhatsApp
   number and forwards texts into the app. Unofficial (whatsapp-web.js); see §6.

Both must stay running. Host them in the **cloud**, not on an office machine —
that alone removes local power/internet outages from the failure list.

---

## 2. Prerequisites

- A Linux server (any small VPS: DigitalOcean / Hetzner / Linode, ~$5–40/mo).
- Node.js 20+.
- A domain + HTTPS (free via Let's Encrypt / a reverse proxy like Caddy/Nginx).
- A dedicated phone + SIM for the OMNI WhatsApp number (kept powered/online, or
  moved to the official WhatsApp Business API — see §6).

---

## 3. Configure environment

Copy `.env.example` to `.env.local` and set, at minimum:

| Var | Production value |
| --- | --- |
| `AUTH_SECRET` | A long random string — `openssl rand -base64 48`. **Must** be changed from the default or sessions are forgeable. |
| `BRIDGE_SECRET` | A long random string — lets the WhatsApp bridge read the registered branch phones from the app (cloud deployments; see `docs/GOOGLE-CLOUD.md`). |
| `LLM_API_KEY` | Your OpenRouter key. Consider paid models — the free tier rate-limits (the app still works without AI via the offline parser). |
| `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` | Your real domain (e.g. `omni.example.com` / `https://omni.example.com`). |
| `WHATSAPP_ENFORCE_ALLOWLIST` | `true` — only known numbers can move money. Agent numbers are managed per-branch in the app (**Branches** page); `WHATSAPP_ALLOWED_SENDERS` is an optional extra env list. |

First-run flow on the server: open the app → create the owner account → add
branches + agent WhatsApp numbers on the Branches page → set business rules in
Settings → (optionally) bulk-import history on the Import page.

`.env.local` is gitignored. Never commit real secrets. Delete the stray
`API KEY.txt` from the project folder.

---

## 4. Build & run

```bash
npm ci
npm run build
npm start            # serves the production build (default port 3000)

# separate process:
node whatsapp-bridge.mjs
```

Put both behind a process manager that restarts them on crash/reboot
(**pm2** or a systemd unit). Front the app with HTTPS (Caddy/Nginx reverse
proxy to port 3000).

---

## 5. Security checklist (before real money)

- [x] WhatsApp transactions land **unverified/pending** — a human must confirm
      each one in the dashboard before it counts. (Already enforced in code.)
- [x] **Sender allow-list** — set `WHATSAPP_ENFORCE_ALLOWLIST=true`; allowed
      numbers are the agent numbers registered per branch in the app, plus any
      in `WHATSAPP_ALLOWED_SENDERS`. Unknown senders are rejected.
- [x] **No demo data, ever** — the app boots empty and the setup wizard
      creates the real accounts, branches and records.
- [x] **Crash-safe writes** — the ledger is saved atomically (temp file +
      rename), so a power cut can't corrupt it.
- [x] Strong `AUTH_SECRET`; HTTPS everywhere.
- [ ] **[senior dev]** Move the JSON store (`omni-data.json`) to PostgreSQL with
      automated backups + point-in-time recovery. The single JSON file is fine
      for a pilot but is the top thing to replace for scale/durability.
- [ ] **[senior dev]** Message idempotency (dedupe retried/duplicate texts).
- [ ] **[senior dev]** Append-only, tamper-evident audit log of every change.
- [ ] **[senior dev]** Independent security review / pen-test.
- [ ] **[non-technical, important]** Confirm RBZ licensing + KYC/AML obligations
      for handling customer money in Zimbabwe.

---

## 6. The WhatsApp channel

Currently the **unofficial bridge** (`whatsapp-bridge.mjs`): links the OMNI
number by QR, no Meta account needed. Trade-offs: against WhatsApp's ToS, the
number can be banned, and it needs a phone + the bridge process always online.

- **Demo / pilot:** the bridge is fine. In production set
  `WHATSAPP_ALLOWED_SENDERS` so it only accepts your branch agents (this also
  silences the incoming-status noise).
- **[senior dev] Recommended for scale:** migrate to the **official WhatsApp
  Business API**. It's Meta-hosted (no always-on phone/machine of yours), which
  also fixes the outage exposure. The webhook already speaks Meta's payload
  format, so the app side is largely ready.

---

## 7. Backups (do this from day one)

`omni-data.json` is the entire ledger until the DB migration. Back it up on a
schedule (e.g. hourly cron copy to off-server storage). Losing it = losing every
balance and transaction.

```bash
# example: hourly off-site copy
0 * * * * cp /path/to/omni/omni-data.json /backups/omni-$(date +\%Y\%m\%d\%H).json
```
