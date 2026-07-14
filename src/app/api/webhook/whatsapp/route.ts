import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { interpretMessage } from "@/lib/ai";
import { addWhatsAppTransaction, findUserByPhone } from "@/lib/store";
import {
  parseMetaPayload,
  sendWhatsApp,
  verifyMetaSignature,
} from "@/lib/whatsapp";
import { usd } from "@/lib/format";

// GET — Meta webhook verification handshake.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// POST — two shapes:
//   (a) Real Meta Cloud API webhook  -> object === "whatsapp_business_account"
//   (b) In-app simulator (authenticated) -> { message: "/tx ..." }
export async function POST(req: Request) {
  const raw = await req.text();
  let body: unknown = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;

  // ---- (a) Real WhatsApp Cloud API ----
  if (b.object === "whatsapp_business_account") {
    const signature = req.headers.get("x-hub-signature-256");
    // If an app secret is configured, enforce the signature.
    if (process.env.WHATSAPP_APP_SECRET && !verifyMetaSignature(raw, signature)) {
      return new Response("Invalid signature", { status: 401 });
    }

    const messages = parseMetaPayload(b);
    let ingested = 0;
    for (const msg of messages) {
      const owner = findUserByPhone(msg.from);
      const parsed = await interpretMessage(msg.text, { defaultRunner: owner?.name });
      if (!parsed.ok) continue;
      const tx = addWhatsAppTransaction({
        runner: parsed.runner!,
        type: parsed.type!,
        amount: parsed.amount!,
        ownerId: owner?.id ?? null,
      });
      ingested += 1;
      void sendWhatsApp(
        msg.from,
        `OMNI EXPRESS: ${parsed.type === "cash-in" ? "cash-in" : "cash-out"} of ${usd(
          parsed.amount!
        )} for ${parsed.runner} recorded (${tx.id}). Open your dashboard to verify and collect.`
      );
    }
    // Always 200 so Meta does not retry.
    return NextResponse.json({ ok: true, ingested });
  }

  // ---- (b) In-app simulator ----
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = await interpretMessage(String(b.message ?? ""), {
    defaultRunner: user.name,
  });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const tx = addWhatsAppTransaction({
    runner: parsed.runner!,
    type: parsed.type!,
    amount: parsed.amount!,
    ownerId: user.id,
  });
  return NextResponse.json({
    ok: true,
    tx,
    interpretation: {
      source: parsed.source,
      confidence: parsed.confidence,
      reason: parsed.reason ?? null,
    },
  });
}
