# OMNI EXPRESS

A WhatsApp-native cash-in / cash-out ledger for a multi-branch money business.
An agent texts one line — `Pomona - John Doe deposited 8000` — and it lands on
that branch's dashboard as a pending transaction; a human confirms it (password,
real biometric passkey, or AI ID scan) before it counts. Managers see every
branch, customer and dollar in one reconciled view.

Next.js 15 + Tailwind + Base UI. Strict neutral theme, light and dark.

📖 **[User Manual →](docs/)** — written for non-technical staff.
🚀 **[Deployment runbook →](DEPLOY.md)** — go-live checklist and security switches.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

- **Production (default):** the app boots **empty**. The first account to
  register becomes the **Owner**, who adds branches + agent WhatsApp numbers
  (Branches page), sets the rules (Settings), and can bulk-import history
  (Import records).
- **Demo:** set `SEED_DEMO="true"` in `.env.local` to boot the sample bank
  (3 branches, sample customers; demo password `omni1234`). *Settings → Start
  fresh* wipes it again.

## The pages

| Page | Who | What |
|---|---|---|
| My Branch | Clerk | Their branch's cash + the queue of transactions to confirm |
| Overview | Manager/Owner | Cash across branches, owed to customers, what needs attention |
| Reports | Owner | Volume, mix, flag rate over the whole history |
| Transactions | Manager/Owner | Full ledger, filters, CSV/Excel export, manual message entry |
| Customers | Manager/Owner | Every customer balance |
| Flagged | Manager/Owner | Entries the rules stopped, with reasons |
| Branches | Manager/Owner | Add branches; register each branch's agent WhatsApp numbers |
| Import records | Manager/Owner | Paste/upload old records; preview; import |
| Settings | Manager/Owner | Business name, OMNI number, fee, caps, flag threshold; Start fresh |
| /privacy · /terms | Public | Plain-language privacy policy & terms (templates — have a lawyer review before launch) |

## What is real

| Capability | Status |
|---|---|
| **Biometric passkeys** | Real WebAuthn (Windows Hello / Touch ID) for verifying collections |
| **AI message reading** | Real OpenRouter, with a deterministic fallback that keeps texting working when the model is down |
| **AI ID scan** | Real OpenRouter vision; falls back to manual approval |
| **WhatsApp** | Two channels: the QR **bridge** (`whatsapp-bridge.mjs`, links your real number, no Meta account) and the official **Meta Cloud API webhook** (`/api/webhook/whatsapp`) |
| **Fraud rules** | Deterministic: large amounts, negative branch float, overdrawn customers, over-cap branches |

## WhatsApp in one minute

```bash
# terminal 1 — the app
npm run dev
# terminal 2 — the bridge (links your real number by QR, like WhatsApp Web)
node whatsapp-bridge.mjs
```

Scan the QR with the OMNI number's phone (WhatsApp → Linked Devices), then text
the number: `Harare received 1000 from Tendai Moyo`. It records, replies, and
shows up on the Harare dashboard within seconds.

**Production security:** set `WHATSAPP_ENFORCE_ALLOWLIST="true"` so only agent
numbers registered on the Branches page can create transactions.

## AI (optional but recommended)

```
LLM_API_KEY="sk-or-..."   # https://openrouter.ai/keys → .env.local
```

Free-tier models rate-limit; the app degrades gracefully to its deterministic
reader and analytics. Paid models remove the hiccups. All model choices are env
vars (`LLM_MODEL`, `LLM_VISION_MODEL`).
