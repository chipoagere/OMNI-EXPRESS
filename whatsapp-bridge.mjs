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

const OMNI_URL = (process.env.OMNI_URL || "http://localhost:3000").replace(/\/$/, "");
const WEBHOOK = `${OMNI_URL}/api/webhook/whatsapp`;

// Registered branch numbers. When set, the bridge also accepts texts sent TO
// this number by those senders (production: each branch agent texts in). When
// empty, it stays in single-phone demo mode (only your own "Message Yourself").
const ALLOWED = (process.env.WHATSAPP_ALLOWED_SENDERS || "")
  .split(",")
  .map((n) => n.replace(/\D/g, ""))
  .filter(Boolean);
const isAllowed = (digits) =>
  ALLOWED.some((a) => a === digits || a.endsWith(digits) || digits.endsWith(a));

const client = new Client({
  authStrategy: new LocalAuth({ clientId: "omni" }),
  puppeteer: { headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] },
});

client.on("qr", (qr) => {
  console.log("\n================  SCAN THIS QR  ================");
  console.log("On the OMNI number's phone: WhatsApp > Settings > Linked Devices > Link a device\n");
  qrcode.generate(qr, { small: true });
});

client.on("authenticated", () =>
  console.log("Authenticated — session saved. You won't need to scan again next time.")
);

client.on("ready", () => {
  console.log(`\n✅ OMNI WhatsApp bridge is LIVE. Forwarding texts -> ${WEBHOOK}`);
  if (ALLOWED.length) {
    console.log(`Production mode: accepting texts from ${ALLOWED.length} registered number(s),`);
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
  const sender = String(msg.author || msg.from || "").split("@")[0].replace(/\D/g, "");
  if (isSelfNote) {
    // always allowed — single-phone demo path
  } else if (msg.fromMe) {
    return; // your normal outgoing DMs to other people
  } else if (ALLOWED.length === 0 || !isAllowed(sender)) {
    return; // incoming from a non-registered number (or demo mode) — ignore
  }

  const from = String(msg.from || msg.to || "").split("@")[0];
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

client.on("disconnected", (r) => console.log(`Disconnected: ${r}. Restart the bridge to reconnect.`));

console.log("Starting OMNI WhatsApp bridge... (first run may take a few seconds to open a browser)");
client.initialize();
