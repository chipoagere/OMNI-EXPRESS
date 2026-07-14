// ============================================================
// OMNI EXPRESS — WhatsApp Meta Cloud API integration (server only).
// The in-app simulator works without any of this configured; when the
// WHATSAPP_* env vars are set, real inbound group messages are ingested
// and confirmations are sent back.
// ============================================================

import crypto from "crypto";

export function whatsappConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}

/** Validates Meta's X-Hub-Signature-256 against the raw request body. */
export function verifyMetaSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !signature) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export interface InboundMessage {
  from: string; // sender phone (digits)
  text: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseMetaPayload(body: any): InboundMessage[] {
  const out: InboundMessage[] = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      for (const m of change?.value?.messages ?? []) {
        if (m?.type === "text" && m?.text?.body) {
          out.push({ from: String(m.from), text: String(m.text.body) });
        }
      }
    }
  }
  return out;
}

export async function sendWhatsApp(to: string, text: string): Promise<void> {
  if (!whatsappConfigured()) return;
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const token = process.env.WHATSAPP_ACCESS_TOKEN!;
  try {
    await fetch(`https://graph.facebook.com/v21.0/${id}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: text },
      }),
    });
  } catch {
    // best effort — never block ingestion on a failed reply
  }
}
