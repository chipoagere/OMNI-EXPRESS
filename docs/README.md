<p align="center">
  <img src="images/cover.svg" alt="OMNI EXPRESS — every dollar that moves is verified to a person" width="900">
</p>

# OMNI EXPRESS — User Manual

OMNI EXPRESS turns WhatsApp texts into an accountable cash ledger. An agent texts
one line — *"Pomona - John Doe deposited 8000"* — and it appears on the right
branch's dashboard as a recorded transaction, waiting for a human to confirm it.
Managers see every branch, customer and dollar in one place.

This manual is written for the people who will actually use it: branch clerks,
managers, and the owner. No technical knowledge is needed for sections 1–8.

---

## Contents

1. [The one idea to understand](#1-the-one-idea-to-understand)
2. [First time setup (owner)](#2-first-time-setup-owner)
3. [Signing in and the three roles](#3-signing-in-and-the-three-roles)
4. [Finding your way around](#4-finding-your-way-around)
5. [Recording money by text message](#5-recording-money-by-text-message)
6. [Confirming (verifying) transactions](#6-confirming-verifying-transactions)
7. [Bringing in your old records](#7-bringing-in-your-old-records)
8. [Settings you can change any time](#8-settings-you-can-change-any-time)
9. [Going live with real WhatsApp (technical)](#9-going-live-with-real-whatsapp-technical)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. The one idea to understand

Money in OMNI moves in three ways, and every movement is one line in the ledger:

| Movement | What it means | Example text |
|---|---|---|
| **Deposit** | A customer hands cash IN at a branch | `Harare - Tendai Moyo deposited 1000` |
| **Collection** | A customer (or someone they sent) takes cash OUT | `Gweru - Tendai Moyo collected 400` |
| **Transfer** | Cash physically moves between two branches | recorded in the app by a clerk |

Two rules keep it honest:

- **Start with the branch name.** The first word of a text says which branch is
  holding the cash. That is how the money lands on the right dashboard.
- **"From" names the account owner.** `Angel collected 200 from Tendai` means
  Angel physically took the cash, but it comes off **Tendai's** balance.

Everything that arrives by text is **Pending** until a person confirms it in the
app. Unconfirmed money is never treated as settled.

## 2. First time setup (owner)

On a brand-new install the app is empty. Do these once, in order:

1. **Open the app.** You are taken straight to *Create the owner account*. Fill it
   in — the first account automatically becomes the Owner.
2. **Go to Branches.** Add each real branch: its name, the cash it starts with
   (count the drawer), and the **WhatsApp numbers of the agents who work there**.
   Texts from those numbers are accepted and default to that branch.
3. **Go to Settings.** Set your business name, the OMNI WhatsApp number (the one
   agents text), the fee per deposit, the cash cap per branch, and the amount
   above which transactions get flagged.
4. **(Optional) Go to Import records** to bring in history — see section 7.

If you were using the demo first: **Settings → Start fresh** wipes all demo data
(keeping only your login), then continue from step 2.

## 3. Signing in and the three roles

| Role | Who | What they see |
|---|---|---|
| **Branch Clerk** | Runs one branch | *My Branch* — their branch's cash, queue of transactions to confirm |
| **Manager** | Runs operations | Every page: Overview, Transactions, Customers, Flagged, Branches, Import, Settings |
| **Owner** | Leadership | Everything a manager sees, plus *Reports* |

Staff create their own accounts on the *Create your account* page; a manager then
assigns clerks to branches.

## 4. Finding your way around

The left sidebar is the whole map — one page per job:

- **Overview** — how the business stands right now: cash in branches, what is
  owed to customers, what needs attention. Start the day here.
- **Reports** *(owner only)* — performance over time: volume, mix, flag rate.
- **Transactions** — every entry ever recorded, filter and export; plus the box
  to type in a text message by hand.
- **Customers** — every customer's balance: deposited, collected, remaining.
- **Flagged** — the transactions the rules stopped for a second look.
- **Branches** — add branches and manage each one's agent WhatsApp numbers.
- **Import records** — bring in old records (section 7).
- **Settings** — business rules (section 8).

Dashboards refresh themselves every few seconds — a transaction texted in
appears on screen without touching the keyboard. The moon/sun button at the
bottom of the sidebar switches dark mode.

## 5. Recording money by text message

The everyday flow. An agent texts the OMNI number one line:

```
<Branch> <what happened> <amount> <customer>
```

Real examples the system reads correctly:

- `Harare received 1000 from Tendai Moyo` — deposit at Harare
- `Gweru - Mary Sithole deposited 500` — deposit at Gweru
- `Harare: Tendai Moyo collected 300` — Tendai took cash out at Harare
- `Gweru - Angel Moyo collected 200 from Tendai Moyo` — Angel picked up 200
  from **Tendai's** account at Gweru

Notes:

- Dashes and colons after the branch name are all fine.
- If the sender's number is registered to a branch and the text names no branch,
  it defaults to their branch.
- Small talk is ignored; only messages with a readable amount become entries.
- The AI helps read messy phrasing, but a built-in reader works even with no AI,
  so texting never stops working.

No phone at hand? The same line can be typed into the box at the top of the
**Transactions** page.

## 6. Confirming (verifying) transactions

Texted money arrives **Pending**. A clerk or manager confirms each entry —
password, fingerprint/passkey, or an AI scan of the collector's national ID —
and it becomes **Verified**. Entries that break a rule show as **Flagged** on
the Flagged page with the reason written out:

- The amount is above the flag threshold (Settings).
- A branch paid out more cash than it holds.
- A customer collected more than their balance.
- A branch holds more cash than its cap.

A flag is a "look at this", not a verdict. Verify it after checking, or follow
it up with the person named.

## 7. Bringing in your old records

**Import records** takes your history from before OMNI:

1. Paste lines (or upload a `.txt`/`.csv` file) — one transaction per line, the
   same way you would text it. Dates work too:
   `2026-05-12 Harare - Tendai Moyo deposited 1000`.
   A spreadsheet CSV with a header row (branch, type, customer, amount, date)
   also works.
2. Press **Preview** — nothing is saved yet. Check the table: each line shows how
   it was read, or why it could not be.
3. Press **Import**. Readable lines become verified transactions on their
   original dates; unreadable lines are skipped, never guessed.

Import in batches of up to 2,000 lines.

## 8. Settings you can change any time

Everything connective is on the Settings page and applies immediately:

| Setting | What it does |
|---|---|
| Business name | The name across the app and receipts |
| OMNI WhatsApp number | The number agents text (shown to staff) |
| Fee per deposit | Dollars kept by the business per deposit |
| Branch cash cap | A branch holding more than this gets flagged |
| Flag threshold | Transactions above this get flagged |
| Flag alert number | The phone that big transactions report to |
| Start fresh | Wipe demo/test data before going live (owner action) |

Branch-level pointers (agent numbers, starting cash) live on the **Branches**
page and are also editable at any time.

## 9. Going live with real WhatsApp (technical)

This section is for whoever operates the server. Two supported channels:

**A. The bridge (no Meta account).** `whatsapp-bridge.mjs` links your real
WhatsApp number by QR code (like WhatsApp Web) and forwards texts into the app:

```bash
npm run dev            # or: npm run build && npm start
node whatsapp-bridge.mjs
# scan the QR with the OMNI number's phone: WhatsApp → Linked Devices
```

Texts to that number now record automatically, and the sender gets a
"✅ recorded" reply. Note: this uses an unofficial API — fine for pilots, but
plan to move to the official channel.

**B. Meta Cloud API (official).** The webhook at `/api/webhook/whatsapp` already
speaks Meta's format. Configure the callback URL + verify token in the Meta
dashboard and subscribe to `messages`. See `DEPLOY.md`.

**Security switches for production** (in `.env.local`):

- `SEED_DEMO` — leave unset so the app boots empty (no demo accounts).
- `WHATSAPP_ENFORCE_ALLOWLIST="true"` — only numbers registered on the Branches
  page (or listed in `WHATSAPP_ALLOWED_SENDERS`) can create transactions.
- `AUTH_SECRET` — set to a long random string.

The full go-live checklist is in `DEPLOY.md`.

## 10. Troubleshooting

| Symptom | Likely cause · fix |
|---|---|
| A text did nothing | The bridge/server is not running, or (in production) the sender's number is not registered on the Branches page. |
| Transaction landed at the wrong branch | The text did not start with a branch name — edit habits, or register the sender's number to their branch so it defaults correctly. |
| Wrong customer name on an entry | The AI was rate-limited and the fallback reader guessed. The amounts are still right; the pattern `Branch - Name deposited Amount` always reads cleanly. |
| "Books OUT OF BALANCE" on Overview | A branch paid out more than it holds. Check Flagged, then record a transfer to cover it. |
| AI briefing says "deterministic" | No/rate-limited OpenRouter key. Everything still works; add credit or a key in `.env.local` for live AI. |
| Demo accounts show on login | `SEED_DEMO="true"` with demo data loaded. Unset it and use Start fresh for production. |
