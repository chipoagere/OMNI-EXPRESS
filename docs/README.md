<p align="center">
  <img src="images/cover.svg" alt="OMNI EXPRESS — every dollar that moves is verified to a person" width="900">
</p>

# OMNI EXPRESS — User Manual

**OMNI EXPRESS** turns informal WhatsApp‑group cash‑in / cash‑out coordination into an
accountable liquidity network. Field messages become structured transactions, every
collection is verified to a real person before money is released, and managers and
executives get a single reconciled view with AI oversight.

This manual walks through the whole product — for field agents, managers, and
executives — with pictures of every screen.

> **New here? The 60‑second version:** open the app, click a demo account on the login
> screen, and explore. The password for all demo accounts is `omni1234`.

---

## Contents

1. [What OMNI EXPRESS does](#1-what-omni-express-does)
2. [Getting started](#2-getting-started)
3. [Demo accounts](#3-demo-accounts)
4. [The three roles](#4-the-three-roles)
5. [Signing in](#5-signing-in)
6. [Registering a new field agent](#6-registering-a-new-field-agent)
7. [Field Agent guide](#7-field-agent-guide)
8. [Verifying a collection](#8-verifying-a-collection)
9. [Manager guide (Operations)](#9-manager-guide-operations)
10. [Executive guide (Analytics)](#10-executive-guide-analytics)
11. [Reading the ledger](#11-reading-the-ledger)
12. [AI features & turning on OpenRouter](#12-ai-features--turning-on-openrouter)
13. [Real WhatsApp mode (optional)](#13-real-whatsapp-mode-optional)
14. [Data, persistence & resetting](#14-data-persistence--resetting)
15. [Troubleshooting & FAQ](#15-troubleshooting--faq)
16. [Glossary](#16-glossary)

---

## 1. What OMNI EXPRESS does

Money moves through field agents on the strength of chat messages — with no
verification, no shared ledger, and no fraud control. OMNI ingests those messages as
structured transactions, **forces per‑transaction verification before money is
released**, and reconciles everything into one ledger with AI oversight.

<p align="center">
  <img src="images/how-it-works.svg" alt="How money flows: WhatsApp message, AI parse, pending entry, verification wall, reconciled ledger, with AI oversight" width="960">
</p>

**The five steps**

| Step | What happens |
|------|--------------|
| 1 · Field group | A member posts a plain‑words message like *"i want to send 8000 dollars."* |
| 2 · Ingest | AI reads the intent and turns it into a structured cash‑in / cash‑out. |
| 3 · On account | It lands as a **Pending** entry on the sender's linked OMNI account. |
| 4 · The wall | The agent authorizes it with **password**, **biometric passkey**, or **AI ID scan**. |
| 5 · Ledger | It becomes **Verified** and joins the reconciled ledger and running float. |

**Always on: the fraud engine.** Two deterministic rules run over every transaction:

- **High Volume Anomaly** — any WhatsApp amount **greater than $5,000** is auto‑flagged.
- **Negative Float Risk** — if the running float drops **below $0**, the transaction that
  caused it is flagged so liquidity can be injected before the midnight hand‑off.

**Midnight hand‑off.** Every batch day ends with an automated
`TRANSFERRED TO GODWN BATCH` entry that sweeps the remaining float back to **$0**, so each
day starts clean and every dollar is accounted for.

---

## 2. Getting started

**Prerequisites:** [Node.js](https://nodejs.org) 18+ and npm.

```bash
npm install     # first time only
npm run dev
```

Then open **http://localhost:3000** — you'll land on the login screen.

Everything works out of the box. The AI features and real WhatsApp are optional add‑ons
(covered in [§12](#12-ai-features--turning-on-openrouter) and
[§13](#13-real-whatsapp-mode-optional)); without them the app falls back to a built‑in
simulator and a deterministic engine, so nothing breaks.

---

## 3. Demo accounts

Three seeded accounts are ready to explore. **The password for all three is `omni1234`.**

| Role | Email | Opens |
|------|-------|-------|
| 🟢 Field Agent *(user end)* | `agent@omni.express` | Agent Console — `/agent` |
| 🟠 Super Admin *(manager)* | `manager@omni.express` | Operations — `/admin` |
| ⚫ Super Super Admin *(executive)* | `exec@omni.express` | Executive + Operations |

On the login screen you can **click any demo row** to auto‑fill its email and password.

---

## 4. The three roles

Each account type has its own login and dashboard — but they share one vocabulary. A
**Pending / Verified / Flagged** badge means exactly the same thing to everyone.

<p align="center">
  <img src="images/roles.svg" alt="Three roles: Field Agent verifies, Manager watches the money live, Executive reports" width="960">
</p>

- **Field Agent (USER)** — runs a physical cash point. Links a WhatsApp number, then
  confirms and verifies each collection. *Their job: verify, not oversee.*
- **Manager (SUPER ADMIN)** — the all‑seeing operational eye. Watches the whole ledger,
  filters, exports, and leans on AI to flag anomalies and balance the sheet in real time.
- **Executive (SUPER SUPER ADMIN)** — organisation leadership. Reads reports over all
  history and an AI‑written performance summary. Can also open Operations.

---

## 5. Signing in

<p align="center">
  <img src="images/login.svg" alt="Login screen with brand panel, email and password fields, and clickable demo accounts" width="960">
</p>

1. Go to **http://localhost:3000** — the login screen appears.
2. Enter your **email** and **password**, or **click a demo account** in the box at the
   bottom to auto‑fill it (password `omni1234`).
3. Press **Sign in**. You're routed straight to the dashboard for your role.

New field agent? Use the **"Link your WhatsApp & create an account"** link — see the next
section.

> **Tip:** the left rail has a **theme toggle** (light/dark) and a **Logout** button at
> the bottom. The sidebar collapses with the chevron for more screen width.

---

## 6. Registering a new field agent

Field agents self‑register at **`/register`**. This links a WhatsApp number to a new OMNI
account so that field‑group messages from that number become transactions on the account.

You'll provide:

| Field | Notes |
|-------|-------|
| **Full name** | e.g. *Jethro* |
| **WhatsApp number** | The number that posts in your field group, e.g. `+263 77 000 0000` |
| **National ID number** | Secures the money against theft and fraud |
| **Email** | Your sign‑in email |
| **Password** | Minimum 6 characters |

Submit **"Create account & link WhatsApp"** and you're signed in and taken to the Agent
Console.

---

## 7. Field Agent guide

The **Agent Console** (`/agent`) is where an agent confirms the money they actually
handled and clears each pending collection.

<p align="center">
  <img src="images/agent-console.svg" alt="Agent Console: account facts, Account Security, WhatsApp simulator, and verification queue" width="960">
</p>

**A. Set up account security (do this once)**
Under **Account Security**:
- **Biometric passkey** → **Register** to create a real device passkey (Windows Hello,
  Touch ID, or fingerprint). Once active it shows a green **Active** badge.
- **National ID (AI scan)** → **Scan ID** to capture/upload your national ID; AI reads it
  and matches it to your account, then shows **Verified**.

**B. Bring in a transaction**
Use the **WhatsApp Gateway Simulator**: type a message the way a group member would —
plain words, no commands — e.g. *"i want to send 8000 dollars"* or
*"cash out 2700 for Longchen"*. Tap a suggested example to prefill, then **Send webhook**
(or press **Ctrl/⌘ + Enter**). The AI turns it into a pending cash‑in / cash‑out.

> Real Meta Cloud API messages arrive exactly the same way once WhatsApp is configured —
> the simulator is just a stand‑in you don't have to set up.

**C. Clear the queue**
New items appear in the **Verification Queue** with a **Pending** badge and, if the fraud
engine caught something, a red ⚠ reason. Press **Verify** on a row to open the
authorization modal — see the next section.

The four tiles at the top show your linked **WhatsApp number**, **National ID**, **email**,
and how many collections are **awaiting verification**. Everything attributed to your
account — verified and pending — is listed in **My Transactions** below.

---

## 8. Verifying a collection

Verification is a **wall, not a suggestion**: nothing is released until a real person
proves who they are. Press **Verify** on any pending row to open the **Authorize
collection** modal, which offers three real methods.

<p align="center">
  <img src="images/verification.svg" alt="Authorize collection modal with Password, Biometric, and ID scan tabs, and an explanation of each method" width="960">
</p>

| Method | What it is | Setup |
|--------|-----------|-------|
| 🔑 **Password** | Your OMNI account password. The quickest path. | None — always available |
| 👆 **Biometric passkey** | A **real WebAuthn passkey** (Windows Hello / Touch ID / fingerprint). | Register once under Account Security |
| 🪪 **AI ID scan** | Capture/upload your national ID; **OpenRouter vision** reads the name & ID number and matches your account. | Needs an OpenRouter key (falls back to manual approval without one) |

Pick a tab, complete the check, and the collection flips from **Pending** to **Verified**.
A toast confirms the amount and the method used.

---

## 9. Manager guide (Operations)

The **Operations** dashboard (`/admin`) is the all‑seeing ledger across every field node,
with AI oversight. Open it as `manager@omni.express` (or as the executive).

<p align="center">
  <img src="images/manager.svg" alt="Operations dashboard: float and volume stats, AI real-time analysis, AI sheet balancer, and the filterable ledger" width="960">
</p>

**The four stat tiles**

- **Live active float** — the current branch balance (turns red if it goes negative).
- **Total cash‑in** / **Total cash‑out** — inbound vs outbound volume and counts.
- **Flagged** — how many transactions the fraud engine flagged, plus pending/verified counts.

**AI Real‑Time Analysis** — a live briefing of what's happening on the ledger. Press
**Regenerate** to get a fresh read. With an OpenRouter key this is AI‑written; without one
it uses a deterministic summary.

**AI Sheet Balancer** — confirms the books reconcile: total cash‑in minus cash‑out matches
every midnight hand‑off. Shows **100% Reconciled** in green, or flips to red if a
transaction pushed the float below zero.

**The ledger** — every transaction across every agent. **Filter** by runner, date, or
status, and **export** the reconciled ledger to **CSV** or **Excel**. Row tint encodes
state (flagged rows read red, pending rows amber).

---

## 10. Executive guide (Analytics)

The **Executive** dashboard (`/executive`) is organisation‑wide reporting over every
transaction ever recorded. It's reporting, not operations. Open it as `exec@omni.express`.

<p align="center">
  <img src="images/executive.svg" alt="Executive Analytics: aggregate volume and velocity stats, daily throughput chart, network vitals, and AI performance summary" width="960">
</p>

- **Stat tiles** — aggregate system volume, transaction velocity (per batch), active flag
  rate, and active field nodes.
- **Daily Throughput** — cash‑in (green) vs cash‑out (red) for each batch day.
- **Network Vitals** — the transaction mix and a breakdown of inbound liquidity, outbound
  settlements, hand‑offs, net position, and verification counts.
- **AI‑Generated Executive Performance Summary** — a narrative report over the whole
  dataset. **Regenerate** for a fresh version.
- **Full Transaction History** — the complete ledger across all nodes and batches.

The executive can also open **Operations** from the sidebar.

---

## 11. Reading the ledger

The ledger is the source of truth. Everywhere it appears, these badges mean the same thing:

| Badge | Meaning |
|-------|---------|
| 🟢 **Verified** | Authorized by a real person; money released. |
| 🟠 **Pending** | Awaiting verification. Money is *not* released yet. |
| 🔴 **Flagged** | The fraud engine caught it (High Volume Anomaly or Negative Float Risk). |
| 🟢 **Cash‑in** | Money coming in (positive, green, `+`). |
| 🔴 **Cash‑out** | Money going out (negative, red, `−`). |
| ⚪ **Hand‑off** | The midnight `TRANSFERRED TO GODWN BATCH` sweep to $0. |

Each transaction has an ID like `OMX‑1023`, a runner, a date/time, a type, a status, and a
signed amount that ties back to the running float.

---

## 12. AI features & turning on OpenRouter

Three features use AI, and **all degrade gracefully** — without a key they fall back to a
deterministic engine, so the app always works:

| Feature | With an OpenRouter key | Without a key |
|---------|------------------------|---------------|
| Message ingestion | AI reads plain‑words intent | Deterministic parser |
| Manager / executive briefings | AI‑written analysis | Deterministic summary |
| National‑ID scan | OpenRouter vision reads the ID | Manual approval |

**To turn on live AI:**

1. Get a free key at **https://openrouter.ai/keys**.
2. Paste it into `.env.local` → `LLM_API_KEY="sk-or-..."`.
3. Restart `npm run dev`.

Defaults are the free `meta-llama/llama-3.3-70b-instruct:free` (text) and
`meta-llama/llama-3.2-90b-vision-instruct:free` (vision). Change `LLM_MODEL` /
`LLM_VISION_MODEL` in `.env.local` for a stronger paid model.

> **Note:** the demo passkeys are *real* WebAuthn and work on `localhost` with no key —
> only the AI features depend on OpenRouter.

---

## 13. Real WhatsApp mode (optional)

The in‑app simulator works with zero setup. To connect the **real Meta Cloud API**:

1. Expose the app on a public HTTPS URL:
   `cloudflared tunnel --url http://localhost:3000` (or `ngrok http 3000`).
2. In **Meta → WhatsApp → Configuration**, set the callback URL to
   `https://<your-tunnel>/api/webhook/whatsapp` and the verify token to match
   `WHATSAPP_VERIFY_TOKEN` in `.env.local`. Subscribe to the **messages** field.
3. Fill `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, and `WHATSAPP_PHONE_NUMBER_ID`.
4. Inbound field‑group messages are matched to the account whose WhatsApp number sent them
   and appear as pending collections.

Behind a tunnel, also set `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` to the tunnel host so
passkeys bind to the right origin.

---

## 14. Data, persistence & resetting

Accounts, passkeys, and transactions persist to a local **`omni-data.json`** file at the
project root. To **reset everything to the fresh seed**, stop the dev server, delete
`omni-data.json`, and start again:

```bash
rm omni-data.json
npm run dev
```

`omni-data.json` and your secrets (`.env.local`) are git‑ignored — they stay on your
machine and are never committed.

---

## 15. Troubleshooting & FAQ

**I signed in but got sent back to login.**
Your session expired or the store was reset. Sign in again.

**The AI briefing / ID scan says "fallback".**
No OpenRouter key is set, or the free model was rate‑limited. Add/rotate `LLM_API_KEY` in
`.env.local` (see [§12](#12-ai-features--turning-on-openrouter)) and restart.

**Biometric "Register" or "Verify" does nothing.**
Passkeys need a platform authenticator (Windows Hello, Touch ID, fingerprint) and work on
`localhost`. Behind a tunnel, set `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` to the tunnel host.

**A transaction is stuck on Pending.**
Pending means it hasn't been verified yet. Open the Agent Console, press **Verify** on the
row, and complete one of the three methods.

**Why is a $8,000 transaction flagged?**
Any WhatsApp amount over **$5,000** trips the **High Volume Anomaly** rule. This is
expected — it's the fraud engine doing its job.

**How do I start over?**
Delete `omni-data.json` (see [§14](#14-data-persistence--resetting)).

---

## 16. Glossary

| Term | Meaning |
|------|---------|
| **Cash‑in** | Money received into the branch float. |
| **Cash‑out** | Money paid out of the branch float. |
| **Float** | The running branch balance. Should never silently go negative. |
| **Hand‑off** | The automated midnight sweep of remaining float to $0 (`TRANSFERRED TO GODWN BATCH`). |
| **Runner** | The person associated with a transaction in the field group. |
| **Passkey** | A real WebAuthn credential bound to your device biometric. |
| **Flag** | An automatic fraud/risk marker (High Volume Anomaly or Negative Float Risk). |
| **Reconciled** | Total cash‑in minus cash‑out matches every hand‑off — the books balance. |

---

<p align="center">
  <sub>OMNI EXPRESS · WhatsApp‑native liquidity network · Next.js + Tailwind.
  Numbers in the screenshots reflect the seeded demo data.</sub>
</p>
