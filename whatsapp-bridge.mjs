// ============================================================
// OMNI EXPRESS — WhatsApp bridge (unofficial, DEMO ONLY).
// Links a real WhatsApp number by QR (exactly like WhatsApp Web) and forwards
// every incoming text into OMNI's existing webhook, so texting the number
// records a transaction on the right branch dashboard. No Meta, no Facebook.
//
//   1. Make sure the app is running:   npm run dev   (http://localhost:3000)
//   2. In another terminal:            node whatsapp-bridge.mjs
//   3. Scan the QR with the OMNI number's phone:
//        WhatsApp > Settings > Linked Devices > Link a device
//   4. Send a transaction, e.g.  "Pomona - John Doe 8000 deposited"
//        - one phone:  type it in your own "Message Yourself" chat
//        - two phones: text the OMNI number from the other phone
//
// The session is saved (.wwebjs_auth), so you only scan once.
// ============================================================

import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
import qrcode from "qrcode-terminal";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Share the app's .env.local so the bridge and the app read ONE config file.
// (Plain `node` does not load .env.local — only Next does — so without this,
// BRIDGE_SECRET / WHATSAPP_ALLOWED_SENDERS set there were invisible here.)
const HERE = path.dirname(fileURLToPath(import.meta.url));
for (const file of [".env.local", ".env"]) {
  try {
    const text = fs.readFileSync(path.join(HERE, file), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1];
      let value = m[2].replace(/\s+#.*$/, "").trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value; // real env wins
    }
  } catch {
    /* file absent — fine */
  }
}

const OMNI_URL = (process.env.OMNI_URL || "http://localhost:3000").replace(/\/$/, "");
const WEBHOOK = `${OMNI_URL}/api/webhook/whatsapp`;

// Registered BRANCH phone numbers. Every number here belongs to a branch, not a
// person: texts from it are accepted and recorded to that branch. Two sources,
// merged: the WHATSAPP_ALLOWED_SENDERS env (static) and — when BRIDGE_SECRET is
// set — the app's own Branches screen via /api/bridge/allowed (live, re-synced
// every minute, so adding a branch phone in the app needs no restart here).
// PILOT MODE: accept texts from ANY number. Set WHATSAPP_ACCEPT_ALL="" before
// go-live so only registered branch phones can record transactions.
const ACCEPT_ALL = /^(1|true|yes)$/i.test(process.env.WHATSAPP_ACCEPT_ALL || "");

const ENV_ALLOWED = (process.env.WHATSAPP_ALLOWED_SENDERS || "")
  .split(",")
  .map((n) => n.replace(/\D/g, ""))
  .filter(Boolean);
let appAllowed = [];
let syncUnreachableWarned = false;

async function syncAllowed() {
  if (!process.env.BRIDGE_SECRET) return;
  try {
    const res = await fetch(`${OMNI_URL}/api/bridge/allowed`, {
      headers: { "x-bridge-secret": process.env.BRIDGE_SECRET },
    });
    if (!res.ok) {
      console.log(
        `[sync] Could not read branch phones from the app (HTTP ${res.status}). ` +
          `Check that BRIDGE_SECRET matches in .env.local and the app was restarted after setting it.`
      );
      return;
    }
    const data = await res.json();
    const before = appAllowed.join(",");
    appAllowed = (data.numbers || []).map((n) => String(n).replace(/\D/g, "")).filter(Boolean);
    if (appAllowed.join(",") !== before) {
      console.log(`[sync] Branch phones from the app: ${appAllowed.length ? appAllowed.join(", ") : "(none registered yet)"}`);
    }
    syncUnreachableWarned = false;
  } catch (e) {
    // Say WHY, once per outage — a silent failure here meant every branch phone
    // stayed blocked while the app was bound to another interface (e.g. -H <ip>).
    if (!syncUnreachableWarned) {
      syncUnreachableWarned = true;
      console.log(
        `[sync] Cannot reach the app at ${OMNI_URL} (${e.message}) — branch phones stay unsynced; ` +
          `retrying every minute. If the app listens on another address (e.g. started with -H), ` +
          `set OMNI_URL in .env.local or start it with -H 0.0.0.0.`
      );
    }
  }
}
setInterval(syncAllowed, 60_000);

const allAllowed = () => [...ENV_ALLOWED, ...appAllowed];
const isAllowed = (digits) =>
  allAllowed().some((a) => a === digits || a.endsWith(digits) || digits.endsWith(a));

// WhatsApp now hides many senders behind an anonymous "@lid" id (e.g.
// 73603206914211@lid) whose digits are NOT a phone number, so allowlist checks
// and branch routing would never match. Resolve lid -> real number, cached so
// it costs one lookup per sender, not per message.
const lidCache = new Map();
async function realNumber(jid) {
  const [raw, server] = String(jid || "").split("@");
  const rawDigits = raw.replace(/\D/g, "");
  if (server !== "lid") return rawDigits;
  if (lidCache.has(rawDigits)) return lidCache.get(rawDigits);
  try {
    const [r] = await client.getContactLidAndPhone([jid]);
    const phone = String(r?.pn || "").split("@")[0].replace(/\D/g, "");
    if (phone) {
      lidCache.set(rawDigits, phone);
      console.log(`[lid] Resolved anonymous sender +${rawDigits} -> real number +${phone}`);
      return phone;
    }
  } catch {
    /* fall through to the raw digits below */
  }
  console.log(`[lid] Could not resolve +${rawDigits}@lid to a phone number — using the lid as-is.`);
  return rawDigits;
}

const client = new Client({
  authStrategy: new LocalAuth({
    clientId: "omni",
    // In the cloud this points at a mounted disk so the QR scan survives restarts.
    dataPath: process.env.WWEBJS_DATA_PATH || undefined,
  }),
  puppeteer: {
    headless: true,
    // In Docker we use the distro's chromium instead of the bundled download.
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  },
});

client.on("qr", (qr) => {
  console.log("\n================  SCAN THIS QR  ================");
  console.log("On the OMNI number's phone: WhatsApp > Settings > Linked Devices > Link a device\n");
  qrcode.generate(qr, { small: true });
});

client.on("authenticated", () =>
  console.log("Authenticated — session saved. You won't need to scan again next time.")
);

client.on("ready", async () => {
  await syncAllowed();
  console.log(`\n✅ OMNI WhatsApp bridge is LIVE. Forwarding texts -> ${WEBHOOK}`);
  const n = allAllowed().length;
  if (ACCEPT_ALL) {
    console.log("PILOT MODE: accepting texts from ANY number (WHATSAPP_ACCEPT_ALL=true).");
    console.log('Set WHATSAPP_ACCEPT_ALL="" in .env.local before go-live.\n');
  } else if (n) {
    console.log(`Production mode: accepting texts from ${n} registered branch phone(s),`);
    console.log("plus your own \"Message Yourself\" chat. Statuses and others are ignored.\n");
  } else {
    console.log('Demo mode (single phone): type a transaction in your own "Message Yourself" chat,');
    console.log('   e.g. "Pomona - John Doe 8000 deposited". Incoming chats/statuses are ignored.\n');
  }
});

// Forward: (a) notes you send yourself ("Message Yourself"), and (b) in
// production, texts sent TO this number by a registered branch. Statuses,
// groups, and unknown senders are dropped, which also kills the noise firehose.
client.on("message_create", async (msg) => {
  if (msg.isStatus || msg.broadcast) return; // status posts
  const isGroup =
    String(msg.from || "").includes("@g.us") || String(msg.to || "").includes("@g.us");
  if (isGroup) return; // group chats

  const text = (msg.body || "").trim();
  if (!text) return;
  if (text.startsWith("✅ OMNI")) return; // never re-process our own confirmations

  const isSelfNote = msg.fromMe && !!msg.from && msg.from === msg.to;
  const sender = await realNumber(msg.author || msg.from || "");
  if (isSelfNote) {
    // always allowed — single-phone demo path
  } else if (msg.fromMe) {
    return; // your normal outgoing DMs to other people
  } else if (ACCEPT_ALL) {
    // pilot mode — every sender is accepted; branch routing happens in the app
  } else if (allAllowed().length === 0) {
    // Say WHY, once per message — a silent drop here cost hours of debugging.
    console.log(
      `[blocked] +${sender}: "${text}" — no branch phones are registered with the bridge. ` +
        `Set BRIDGE_SECRET in .env.local (app + bridge, then restart both) so it reads the ` +
        `Branches screen, or list numbers in WHATSAPP_ALLOWED_SENDERS.`
    );
    return;
  } else if (!isAllowed(sender)) {
    console.log(
      `[blocked] +${sender}: "${text}" — this number is not a registered branch phone. ` +
        `Add it to the branch on the Branches screen.`
    );
    return;
  }

  // Forward the RESOLVED number, not the raw jid — the app matches it against
  // the branch's registered numbers, and a lid would never match there either.
  const from = sender || String(msg.from || msg.to || "").split("@")[0];
  try {
    const res = await fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        object: "whatsapp_business_account",
        entry: [{ changes: [{ value: { messages: [{ from, type: "text", text: { body: text } }] } }] }],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (data && data.ingested > 0) {
      console.log(`[recorded] ${from}: "${text}"`);
      try {
        await msg.reply("✅ OMNI recorded that. Check the dashboard.");
      } catch {
        /* reply is best-effort */
      }
    } else {
      console.log(`[ignored]  ${from}: "${text}"  (no transaction found in it)`);
    }
  } catch (e) {
    console.log(`[ERROR] Could not reach OMNI at ${WEBHOOK} — is 'npm run dev' running? (${e.message})`);
  }
});

client.on("disconnected", (r) => {
  console.log(`Disconnected: ${r}. Exiting so the supervisor (Docker) restarts the bridge.`);
  process.exit(1);
});

console.log("Starting OMNI WhatsApp bridge... (first run may take a few seconds to open a browser)");
client.initialize();
