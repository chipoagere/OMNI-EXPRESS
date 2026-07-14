// ============================================================
// OMNI EXPRESS — AI oversight layer.
// Wraps the OpenRouter client with a deterministic fallback so every AI
// surface (manager briefing, executive report) always returns something,
// key or no key. AI advises; the ledger decides.
// ============================================================

import {
  complete,
  completeVision,
  extractJson,
  activeModel,
  llmConfigured,
} from "./llm";
import { parseWhatsApp } from "./engine";
import { Metrics, ProcessedTransaction, TxType } from "./types";
import { usd } from "./format";

export type AiKind = "manager" | "executive";

export interface AiResult {
  source: "openrouter" | "deterministic";
  model: string | null;
  text: string;
}

/** A compact, model-friendly snapshot of the current ledger state. */
function snapshot(metrics: Metrics, rows: ProcessedTransaction[]): string {
  const flagged = rows
    .filter((r) => r.status === "Flagged")
    .slice(-6)
    .map(
      (r) =>
        `- ${r.dateLabel} ${r.time} ${r.runner} ${r.type} ${usd(r.amount)} :: ${r.flagReason}`
    )
    .join("\n");
  const pending = rows.filter((r) => r.status === "Pending").length;

  return [
    `Window: Jun 01 -> live. Batches: ${metrics.days}. Active nodes: ${metrics.activeNodes}.`,
    `Cash-in total: ${usd(metrics.totalCashIn)} (${metrics.cashInCount} txns).`,
    `Cash-out total: ${usd(metrics.totalCashOut)} (${metrics.cashOutCount} txns).`,
    `GODWN hand-offs transferred: ${usd(metrics.totalHandoff)}. Live active float: ${usd(
      metrics.liveFloat
    )}.`,
    `Reconciliation: ${metrics.reconciled ? "balanced (float >= 0)" : "AT RISK (negative float)"}.`,
    `Velocity: ${metrics.velocity.toFixed(1)} txns/batch. Flag rate: ${(
      metrics.flagRate * 100
    ).toFixed(1)}%.`,
    `Counts: ${metrics.verifiedCount} verified, ${pending} pending, ${metrics.flaggedCount} flagged. Negative-float breach events: ${metrics.negativeEvents}.`,
    flagged ? `Recent flags:\n${flagged}` : "No active flags.",
  ].join("\n");
}

const SYSTEM: Record<AiKind, string> = {
  manager:
    "You are the risk & operations analyst for OMNI EXPRESS, a cash-in/cash-out " +
    "liquidity network. Write a tight, factual real-time briefing for a branch " +
    "manager: float health, reconciliation, suspicious activity, and the single " +
    "next action. 3-4 sentences. Plain back-office English. No marketing words, no em dashes.",
  executive:
    "You are the executive reporting analyst for OMNI EXPRESS, a cash-in/cash-out " +
    "liquidity network. Write an executive performance summary for organisation " +
    "leadership: aggregate volume, transaction mix, network health, flag rate, and " +
    "reconciliation posture. 4-6 sentences. Precise and calm. No marketing words, no em dashes.",
};

export async function generateBriefing(
  kind: AiKind,
  metrics: Metrics,
  rows: ProcessedTransaction[]
): Promise<AiResult> {
  const context = snapshot(metrics, rows);

  if (llmConfigured()) {
    try {
      const text = await complete({
        system: SYSTEM[kind],
        user: `Current ledger snapshot:\n\n${context}\n\nWrite the ${kind} briefing now.`,
        maxTokens: kind === "executive" ? 520 : 320,
      });
      const clean = text.trim();
      if (clean) return { source: "openrouter", model: activeModel(), text: clean };
    } catch {
      // fall through to deterministic
    }
  }

  return { source: "deterministic", model: null, text: deterministic(kind, metrics) };
}

/** Deterministic fallback — the same numbers, composed locally. */
export function deterministic(kind: AiKind, m: Metrics): string {
  const ratio = m.totalCashOut > 0 ? (m.totalCashIn / m.totalCashOut).toFixed(2) : "∞";
  const ratioNum = m.totalCashOut > 0 ? m.totalCashIn / m.totalCashOut : 99;

  if (kind === "manager") {
    const parts = [
      `Live active float sits at ${usd(m.liveFloat)} and the books are ${
        m.reconciled ? "reconciled against every GODWN hand-off" : "OUT OF BALANCE on a negative float"
      }.`,
      `${m.pendingCount} transaction${m.pendingCount === 1 ? "" : "s"} await verification and ${
        m.flaggedCount
      } ${m.flaggedCount === 1 ? "is" : "are"} flagged (${(m.flagRate * 100).toFixed(
        1
      )}% of throughput).`,
      m.negativeEvents > 0
        ? `A negative-float breach was recorded this window; confirm the rescue injection cleared it.`
        : `No negative-float breach this window; inbound coverage ratio is ${ratio}:1.`,
      m.reconciled
        ? `Next action: clear the pending queue so collected cash is fully attributed.`
        : `Next action: inject liquidity now to restore the float before the next hand-off.`,
    ];
    return parts.join(" ");
  }

  return [
    `OMNI EXPRESS routed an aggregate liquidity volume of ${usd(
      m.aggregateVolume
    )} across ${m.entryCount} ledger entries and ${m.days} reconciled batch cycles, moving ${usd(
      m.totalCashIn
    )} inbound against ${usd(m.totalCashOut)} outbound through ${m.activeNodes} active field nodes.`,
    `Network velocity held at ${m.velocity.toFixed(
      1
    )} transactions per batch at a cash-in / cash-out coverage ratio of ${ratio}:1, indicating ${
      ratioNum >= 1 ? "healthy inbound liquidity headroom" : "tightening float coverage"
    }.`,
    m.negativeEvents > 0
      ? `The autonomous risk engine intercepted ${m.negativeEvents} negative-float breach event${
          m.negativeEvents === 1 ? "" : "s"
        }, each auto-escalated for a liquidity rescue within the same cycle.`
      : `No negative-float breach events were recorded across the window.`,
    `Active flag rate stands at ${(m.flagRate * 100).toFixed(1)}% (${
      m.flaggedCount
    } flagged, ${m.pendingCount} pending). End-of-window reconciliation is ${
      m.reconciled ? "confirmed at 100% against the midnight GODWN hand-offs" : "BROKEN and requires action"
    }.`,
  ].join(" ");
}

// ------------------------------------------------------------------
// AI national-ID scanning (OpenRouter vision). Extracts holder fields
// from an ID image and matches them against the account on record.
// ------------------------------------------------------------------
export interface IdScanResult {
  source: "openrouter" | "fallback";
  ok: boolean;
  extracted: {
    fullName?: string;
    idNumber?: string;
    documentType?: string;
    dateOfBirth?: string;
  };
  matchName: boolean;
  matchId: boolean;
  confidence: number;
  message: string;
}

const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

function sharesNameToken(a: string, b: string): boolean {
  const ta = new Set((a || "").toLowerCase().split(/\s+/).filter((t) => t.length >= 3));
  return (b || "")
    .toLowerCase()
    .split(/\s+/)
    .some((t) => t.length >= 3 && ta.has(t));
}

export async function scanIdDocument(input: {
  imageDataUrl: string;
  expectedName: string;
  expectedIdNumber: string;
}): Promise<IdScanResult> {
  if (!llmConfigured()) {
    return {
      source: "fallback",
      ok: true,
      extracted: {},
      matchName: false,
      matchId: false,
      confidence: 0,
      message:
        "No OpenRouter key set — AI extraction skipped, released on manual approval. Add LLM_API_KEY to enable live ID scanning.",
    };
  }

  const system =
    "You are an identity-document verification assistant for a financial app. " +
    "Read the national ID / passport in the image and return STRICT JSON only, no prose.";
  const user =
    `Extract the holder details from this identity document image. Return JSON exactly: ` +
    `{"fullName": string, "idNumber": string, "documentType": string, "dateOfBirth": string, ` +
    `"isIdDocument": boolean, "confidence": number between 0 and 1}. ` +
    `Expected holder name: "${input.expectedName}". Expected ID number: "${input.expectedIdNumber}". ` +
    `If the image is not an identity document, set isIdDocument to false.`;

  try {
    const text = await completeVision({ system, user, imageDataUrl: input.imageDataUrl });
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const parsed = JSON.parse(extractJson(text)) as any;
    const fullName = String(parsed.fullName ?? "");
    const idNumber = String(parsed.idNumber ?? "");
    const isDoc = parsed.isIdDocument !== false;
    const confidence = typeof parsed.confidence === "number" ? parsed.confidence : 0.5;

    const matchName =
      norm(fullName).length > 0 &&
      (norm(fullName).includes(norm(input.expectedName)) ||
        norm(input.expectedName).includes(norm(fullName)) ||
        sharesNameToken(fullName, input.expectedName));
    const matchId =
      norm(idNumber).length > 0 &&
      (norm(idNumber) === norm(input.expectedIdNumber) ||
        norm(idNumber).includes(norm(input.expectedIdNumber)) ||
        norm(input.expectedIdNumber).includes(norm(idNumber)));

    const ok = isDoc && (matchName || matchId);
    return {
      source: "openrouter",
      ok,
      extracted: {
        fullName,
        idNumber,
        documentType: parsed.documentType ? String(parsed.documentType) : undefined,
        dateOfBirth: parsed.dateOfBirth ? String(parsed.dateOfBirth) : undefined,
      },
      matchName,
      matchId,
      confidence,
      message: ok
        ? `Identity confirmed — ${[matchName ? "name" : "", matchId ? "ID number" : ""]
            .filter(Boolean)
            .join(" + ")} matched.`
        : isDoc
          ? "Document read, but it did not match this account's name or ID number."
          : "The image does not look like an identity document.",
    };
  } catch (e) {
    return {
      source: "fallback",
      ok: false,
      extracted: {},
      matchName: false,
      matchId: false,
      confidence: 0,
      message: e instanceof Error ? e.message : "ID scan failed.",
    };
  }
}

// ------------------------------------------------------------------
// Natural-language message understanding (OpenRouter text).
// Turns an informal treasury-group message ("i want to send 8000
// dollars") into a structured cash-in / cash-out. The model reasons
// about intent; a deterministic keyword heuristic is the always-on
// safety net so a rate-limited free tier never blocks ingestion.
// ------------------------------------------------------------------
export interface InterpretedMessage {
  ok: boolean;
  type?: TxType;
  amount?: number;
  runner?: string;
  confidence: number;
  source: "openrouter" | "heuristic" | "none";
  reason?: string; // short justification, shown in the UI
  error?: string;
}

const INTERPRET_SYSTEM =
  "You are the message-understanding layer for OMNI EXPRESS, a WhatsApp-native " +
  "treasury / cash liquidity network. Members type informal messages in a group " +
  "chat. Convert each message into ONE structured cash movement.\n" +
  "Direction, from the treasury's point of view:\n" +
  "- cash-in  = money coming INTO the treasury: send, send in, deposit, pay in, " +
  "bring, give, top up, received, collected, buy, 'cash in'.\n" +
  "- cash-out = money leaving the treasury: withdraw, take out, pay out, cash out, " +
  "disburse, sell, 'send out to a client'.\n" +
  "Return STRICT JSON only, no prose: " +
  '{"intent":"cash-in"|"cash-out"|"none","amount":number,"runner":string|null,' +
  '"confidence":number,"reason":string}. ' +
  "amount is a positive number of US dollars (strip currency words and commas). " +
  "runner is the person named as handling the cash, or null if the sender means themselves. " +
  'If it is small talk or has no clear amount, set intent to "none".\n' +
  'Examples:\n' +
  '"i want to send 8000 dollars" -> {"intent":"cash-in","amount":8000,"runner":null,"confidence":0.9,"reason":"send in = deposit"}\n' +
  '"cash out 2700 for Longchen" -> {"intent":"cash-out","amount":2700,"runner":"Longchen","confidence":0.95,"reason":"explicit cash out"}\n' +
  '"Arlene received 1,500" -> {"intent":"cash-in","amount":1500,"runner":"Arlene","confidence":0.85,"reason":"received = in"}\n' +
  '"good morning team" -> {"intent":"none","amount":0,"runner":null,"confidence":0.99,"reason":"greeting"}';

export async function interpretMessage(
  text: string,
  opts: { defaultRunner?: string } = {}
): Promise<InterpretedMessage> {
  const raw = (text || "").trim();
  if (!raw) {
    return { ok: false, source: "none", confidence: 0, error: "Empty message — nothing to interpret." };
  }

  if (llmConfigured()) {
    try {
      const out = await complete({
        system: INTERPRET_SYSTEM,
        user: `Message: "${raw}"\n\nReturn the JSON now.`,
        maxTokens: 160,
        temperature: 0,
      });
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const parsed = JSON.parse(extractJson(out)) as any;
      const intent = String(parsed.intent ?? "none");
      const amount = Number(parsed.amount);
      if (
        (intent === "cash-in" || intent === "cash-out") &&
        Number.isFinite(amount) &&
        amount > 0
      ) {
        const runner =
          (parsed.runner && String(parsed.runner).trim()) ||
          opts.defaultRunner ||
          "Unassigned";
        return {
          ok: true,
          type: intent as TxType,
          amount,
          runner,
          confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.7,
          source: "openrouter",
          reason: parsed.reason ? String(parsed.reason) : undefined,
        };
      }
      // Model understood but found no transaction (small talk) — try the heuristic.
    } catch {
      // Model unavailable / bad JSON — fall through to the heuristic.
    }
  }

  return heuristicInterpret(raw, opts.defaultRunner);
}

const CASH_OUT_HINTS =
  /\b(cash[-\s]?out|withdraw\w*|take\s*out|pay\s*out|payout|disburse|sell|out)\b/i;
const CASH_IN_HINTS =
  /\b(cash[-\s]?in|deposit|pay\s*in|top\s*up|send|sent|bring|received?|collect\w*|buy|in)\b/i;

/** No-AI fallback: honour the /tx grammar, else amount + keyword direction. */
function heuristicInterpret(raw: string, defaultRunner?: string): InterpretedMessage {
  const strict = parseWhatsApp(raw);
  if (strict.ok) {
    return {
      ok: true,
      type: strict.type,
      amount: strict.amount,
      runner: strict.runner || defaultRunner || "Unassigned",
      confidence: 0.6,
      source: "heuristic",
      reason: "command grammar",
    };
  }

  const amtMatch = raw.match(/(\d[\d,]*(?:\.\d{1,2})?)/);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, "")) : NaN;
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      source: "none",
      confidence: 0,
      error: "Could not read an amount from that message. Try e.g. \"send 8000\".",
    };
  }

  const out = CASH_OUT_HINTS.test(raw);
  const inn = CASH_IN_HINTS.test(raw);
  const type: TxType = out && !inn ? "cash-out" : "cash-in";
  return {
    ok: true,
    type,
    amount,
    runner: defaultRunner || "Unassigned",
    confidence: 0.4,
    source: "heuristic",
    reason: "keyword match",
  };
}
