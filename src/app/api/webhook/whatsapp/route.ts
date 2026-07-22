import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { guessParties, interpretMessage } from "@/lib/ai";
import {
  addWhatsAppTransaction,
  findBranchByAgentNumber,
  findBranchByName,
  findUserByPhone,
  getBranches,
} from "@/lib/store";
import type { Branch } from "@/lib/types";
import {
  parseMetaPayload,
  sendWhatsApp,
  verifyMetaSignature,
} from "@/lib/whatsapp";
import { usd } from "@/lib/format";

/** Resolve which branch a message is for: the branch the AI named, else the
 *  branch named as the first word of the raw text. Undefined if neither. */
async function resolveBranch(
  named: string | null | undefined,
  rawText: string
): Promise<Branch | undefined> {
  if (named) {
    const b = await findBranchByName(named);
    if (b) return b;
  }
  const lead = (rawText || "").trim().split(/\s+/)[0];
  return lead ? findBranchByName(lead) : undefined;
}

const onlyDigits = (s: string) => (s || "").replace(/\D/g, "");

/**
 * Who may create transactions over WhatsApp. When WHATSAPP_ENFORCE_ALLOWLIST is
 * "true" (production), a sender is allowed only if it matches a registered user
 * (by phone), one of a branch's registered agent numbers (managed in the
 * Branches screen), or an explicit number in WHATSAPP_ALLOWED_SENDERS. Off by
 * default so the demo keeps working; turn it on before going live.
 */
async function senderAllowed(from: string): Promise<boolean> {
  if (process.env.WHATSAPP_ENFORCE_ALLOWLIST !== "true") return true;
  if (await findUserByPhone(from)) return true;
  if (await findBranchByAgentNumber(from)) return true;
  const d = onlyDigits(from);
  if (!d) return false;
  return (process.env.WHATSAPP_ALLOWED_SENDERS || "")
    .split(",")
    .map((n) => onlyDigits(n))
    .filter(Boolean)
    .some((a) => a === d || a.endsWith(d) || d.endsWith(a));
}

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
    const fallbackBranch = (await getBranches())[0]?.id ?? "";
    let ingested = 0;
    let rejected = 0;
    for (const msg of messages) {
      // Only registered branch numbers may move money (when enforcement is on).
      if (!(await senderAllowed(msg.from))) {
        rejected += 1;
        continue;
      }
      const owner = await findUserByPhone(msg.from);
      const parsed = await interpretMessage(msg.text);
      if (!parsed.ok) continue;
      // The message names its own branch ("Pomona received 500 ..."); fall back
      // to the sender's own branch (registered agent number or linked account),
      // then the first branch.
      const branch =
        (await resolveBranch(parsed.branch, msg.text)) ??
        (await findBranchByAgentNumber(msg.from));
      const branchId = branch?.id ?? owner?.branchId ?? fallbackBranch;
      // Trust the AI's names; for any fallback source re-read them from the text
      // (the heuristic can't tell the branch/customer/collector apart on its own).
      const guessed = guessParties(msg.text, branch?.name, parsed.type);
      const useAi = parsed.source === "openrouter";
      const counterparty = (useAi ? parsed.counterparty?.trim() : "") || guessed.customer || null;
      const collectorName =
        parsed.type === "cash-out"
          ? (useAi ? parsed.collector?.trim() : "") || guessed.collector || null
          : null;
      const tx = await addWhatsAppTransaction({
        branchId,
        type: parsed.type!,
        counterparty,
        collectorName,
        amount: parsed.amount!,
        ownerId: owner?.id ?? null,
      });
      ingested += 1;
      const who = counterparty ? ` for ${counterparty}` : "";
      const where = branch ? ` at ${branch.name}` : "";
      void sendWhatsApp(
        msg.from,
        `OMNI EXPRESS: ${parsed.type === "cash-in" ? "deposit" : "collection"} of ${usd(
          parsed.amount!
        )}${who} recorded${where} (${tx.id}). Open your dashboard to confirm.`
      );
    }
    // Always 200 so Meta does not retry.
    return NextResponse.json({ ok: true, ingested, rejected });
  }

  // ---- (b) In-app simulator ----
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = await interpretMessage(String(b.message ?? ""));
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  // The branch named in the message wins ("Pomona received 500 ..."); otherwise
  // the chosen default branch, then the clerk's own branch.
  const named = await resolveBranch(parsed.branch, String(b.message ?? ""));
  const chosen = String(b.branchId ?? "").trim();
  const branches = await getBranches();
  const branchId =
    named?.id ||
    (chosen && branches.some((br) => br.id === chosen) ? chosen : "") ||
    user.branchId ||
    branches[0]?.id ||
    "";
  const branchName = branches.find((br) => br.id === branchId)?.name ?? null;
  const guessed = guessParties(String(b.message ?? ""), named?.name, parsed.type);
  const useAi = parsed.source === "openrouter";
  const customerName =
    (useAi ? parsed.counterparty?.trim() : "") || guessed.customer || "Walk-in customer";
  const collectorName =
    parsed.type === "cash-out"
      ? (useAi ? parsed.collector?.trim() : "") || guessed.collector || null
      : null;
  const tx = await addWhatsAppTransaction({
    branchId,
    type: parsed.type!,
    counterparty: customerName,
    collectorName,
    amount: parsed.amount!,
    ownerId: user.id,
  });
  return NextResponse.json({
    ok: true,
    tx,
    customerName,
    branchName,
    interpretation: {
      source: parsed.source,
      confidence: parsed.confidence,
      reason: parsed.reason ?? null,
    },
  });
}
