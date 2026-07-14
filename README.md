# OMNI EXPRESS

WhatsApp-native cash-in / cash-out liquidity network with per-transaction
verification (password, real biometric passkey, AI ID scan) and AI oversight.
Next.js 15 + Tailwind, matching the Quorin house style.

📖 **[Read the illustrated User Manual →](docs/)** — a full walkthrough of every screen
for field agents, managers, and executives.

## Run it

```bash
npm install       # first time only
npm run dev
```

Open http://localhost:3000 → the login screen.

### Demo accounts (password `omni1234`)

| Role | Email | Dashboard |
|------|-------|-----------|
| Field Agent (user end) | `agent@omni.express` | `/agent` |
| Super Admin (manager) | `manager@omni.express` | `/admin` |
| Super Super Admin (executive) | `exec@omni.express` | `/executive` |

New field agents can self-register at `/register` (links their WhatsApp number,
national ID, email). Accounts, passkeys and transactions persist to
`omni-data.json` (delete that file to reset to the fresh seed).

## What is real vs simulated

| Capability | Status |
|------------|--------|
| **Biometric passkeys** | **Real WebAuthn.** Register a passkey on the Agent Console, then verify a collection with Windows Hello / Touch ID / fingerprint. Works on `localhost`. |
| **AI national-ID scan** | **Real OpenRouter vision.** Capture/upload an ID; the model reads it and matches your account's name / ID number. Falls back to manual approval with no key. |
| **AI analytics** | **Real OpenRouter.** Manager real-time briefing + executive report. Falls back to a deterministic engine with no key. |
| **WhatsApp** | Real Meta Cloud API webhook is wired (verify handshake + `X-Hub-Signature-256` + inbound parsing + outbound replies). The in-app **simulator** is primary and needs no setup. |
| **Fraud engine** | Deterministic: WhatsApp amount > $5,000 → High Volume Anomaly; running float < $0 → Negative Float Risk. |

## Turn on OpenRouter (AI analytics + AI ID scan)

1. Get a free key: https://openrouter.ai/keys
2. Paste it into `.env.local` → `LLM_API_KEY="sk-or-..."`
3. Restart `npm run dev`.

Defaults: `meta-llama/llama-3.3-70b-instruct:free` (text) and
`meta-llama/llama-3.2-90b-vision-instruct:free` (ID scan). Change `LLM_MODEL` /
`LLM_VISION_MODEL` for a stronger paid model.

## Turn on real WhatsApp (optional — simulator works without this)

1. Expose the app on a public HTTPS URL:
   `cloudflared tunnel --url http://localhost:3000` (or `ngrok http 3000`).
2. In Meta → WhatsApp → Configuration, set the callback URL to
   `https://<your-tunnel>/api/webhook/whatsapp` and the verify token to match
   `WHATSAPP_VERIFY_TOKEN` in `.env.local`.
3. Fill `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.
4. Inbound field-group messages like `/tx buy 8000 Jethro` are matched to the
   account whose WhatsApp number sent them and appear as pending collections.

Behind a tunnel, also set `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` to the tunnel host
so passkeys bind to the right origin.

## Demo path for the mock test

1. **Agent** (`agent@omni.express`): register a passkey under *Account Security*,
   scan your national ID, then send `/tx buy 8000 Jethro` in the simulator and
   verify the pending collection with the biometric passkey.
2. **Manager** (`manager@omni.express`): watch the ledger, filter, see the
   $8,000 flagged as *High Volume Anomaly*, regenerate the AI analysis, export
   CSV / Excel.
3. **Executive** (`exec@omni.express`): daily throughput, transaction mix, and the
   AI performance report.
