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
import {
  BranchSummary,
  CustomerSummary,
  LedgerResult,
  Metrics,
  ProcessedTransaction,
  TxType,
} from "./types";
import { usd } from "./format";

export type AiKind = "manager" | "executive";

export interface AiResult {
  source: "openrouter" | "deterministic";
  model: string | null;
  text: string;
}

/** A compact, model-friendly snapshot of the current bank state. */
function snapshot(metrics: Metrics, rows: ProcessedTransaction[]): string {
  const flagged = rows
    .filter((r) => r.status === "Flagged")
    .slice(-6)
    .map(
      (r) =>
        `- ${r.dateLabel} ${r.time} ${r.branchName} ${r.kind} ${usd(r.amount)} :: ${r.flagReason}`
    )
    .join("\n");
  const pending = rows.filter((r) => r.status === "Pending").length;

  return [
    `Cash held across ${metrics.branchCount} branches: ${usd(metrics.totalFloat)}. Owed to ${
      metrics.customerCount
    } customers: ${usd(metrics.totalOwed)}. Fees kept: ${usd(metrics.retainedFees)}.`,
    `Deposits: ${usd(metrics.totalCashIn)} (${metrics.depositCount}). Collections: ${usd(
      metrics.totalCashOut
    )} (${metrics.collectionCount}). Branch transfers: ${usd(metrics.totalTransfers)}.`,
    `Books ${metrics.balanced ? "balanced" : "OUT OF BALANCE"}. Branches out of cash: ${
      metrics.negativeBranches
    }. Over cash cap: ${metrics.overCapBranches}.`,
    `Verified ${metrics.verifiedCount}, pending ${pending}, flagged ${metrics.flaggedCount} (${(
      metrics.flagRate * 100
    ).toFixed(1)}%).`,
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

/** Deterministic fallback — the same numbers, composed locally, in plain English. */
export function deterministic(kind: AiKind, m: Metrics): string {
  if (kind === "manager") {
    const parts = [
      `Cash across all branches is ${usd(m.totalFloat)} and the books are ${
        m.balanced ? "balanced against what OMNI owes customers" : "OUT OF BALANCE"
      }.`,
      `${m.pendingCount} payout${m.pendingCount === 1 ? "" : "s"} await confirmation and ${
        m.flaggedCount
      } ${m.flaggedCount === 1 ? "is" : "are"} flagged (${(m.flagRate * 100).toFixed(1)}% of activity).`,
      m.negativeBranches > 0
        ? `${m.negativeBranches} branch${m.negativeBranches === 1 ? "" : "es"} paid out more cash than held; move cash to cover ${m.negativeBranches === 1 ? "it" : "them"}.`
        : `Every branch holds enough cash to cover its payouts.`,
      m.balanced
        ? `Next: clear the confirmation queue so every collector is verified.`
        : `Next: send cash from a branch with extra into the one that ran short.`,
    ];
    return parts.join(" ");
  }

  return [
    `OMNI EXPRESS holds ${usd(m.totalFloat)} in cash across ${m.branchCount} branches and owes ${usd(
      m.totalOwed
    )} to ${m.customerCount} customers, having taken ${usd(m.totalCashIn)} in deposits against ${usd(
      m.totalCashOut
    )} paid out.`,
    `It has kept ${usd(m.retainedFees)} in fees and moved ${usd(
      m.totalTransfers
    )} between branches to keep every location liquid, at ${m.velocity.toFixed(1)} transactions per day.`,
    m.negativeBranches > 0
      ? `${m.negativeBranches} branch${m.negativeBranches === 1 ? "" : "es"} ran short of cash and need${m.negativeBranches === 1 ? "s" : ""} a transfer to cover recent payouts.`
      : `No branch has run short of cash.`,
    `The flag rate is ${(m.flagRate * 100).toFixed(1)}% (${m.flaggedCount} flagged, ${
      m.pendingCount
    } pending) and the books are ${m.balanced ? "balanced" : "OUT OF BALANCE and need attention"}.`,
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
  counterparty?: string | null; // the customer / account owner named in the line, or null
  collector?: string | null; // for a pickup, who physically collected the cash, or null
  branch?: string | null; // the branch named at the start of the line, or null
  confidence: number;
  source: "openrouter" | "heuristic" | "none";
  reason?: string; // short justification, shown in the UI
  error?: string;
}

const INTERPRET_SYSTEM =
  "You are the message-understanding layer for OMNI EXPRESS, a WhatsApp-native " +
  "treasury / cash liquidity network. Agents text terse ledger lines to the OMNI " +
  "number. Each line NORMALLY STARTS WITH THE BRANCH NAME (which OMNI branch is " +
  "holding or paying the cash), followed by the movement; the customer is named " +
  "INSIDE the line. Convert each message into ONE structured cash movement.\n" +
  "Direction, from the treasury's point of view:\n" +
  "- cash-in  = money coming INTO the treasury: received, received from, send, send in, " +
  "deposit, pay in, bring, top up, buy, 'cash in'.\n" +
  "- cash-out = money LEAVING the treasury: collected, withdraw, take out, pay out, " +
  "cash out, disburse, sell. IMPORTANT: 'X collected N' means the customer X picked up " +
  "cash, so it is a cash-OUT.\n" +
  "Return STRICT JSON only, no prose: " +
  '{"branch":string|null,"intent":"cash-in"|"cash-out"|"none","amount":number,' +
  '"counterparty":string|null,"collector":string|null,"confidence":number,"reason":string}. ' +
  "branch is the OMNI BRANCH named at the START of the line (the location holding the " +
  "cash), or null if none is named. Do NOT confuse the branch with a person. " +
  "amount is a positive number of US dollars (strip currency words and commas). " +
  "counterparty is the CUSTOMER / account owner: the person the cash is FROM or FOR. " +
  "The person named AFTER the word 'from' is always the account owner (counterparty). " +
  "collector applies ONLY to cash-out: if the line says 'X collected N from Y', X is the " +
  "person who physically picked up the cash (collector) and Y is the account owner " +
  "(counterparty). If just 'X collected N' with no 'from', X is the counterparty and " +
  "collector is null. collector is null for every cash-in. " +
  'If it is small talk or has no clear amount, set intent to "none".\n' +
  'Examples:\n' +
  '"Matimbe received 5000 Jethro" -> {"branch":"Matimbe","intent":"cash-in","amount":5000,"counterparty":"Jethro","collector":null,"confidence":0.9,"reason":"branch Matimbe, received = in"}\n' +
  '"Pomona received 268 from Mudiwa Tinotenda Madzimure" -> {"branch":"Pomona","intent":"cash-in","amount":268,"counterparty":"Mudiwa Tinotenda Madzimure","collector":null,"confidence":0.92,"reason":"received from = in, Mudiwa is the owner"}\n' +
  '"Godwin: Charity Hwata collected 6700" -> {"branch":"Godwin","intent":"cash-out","amount":6700,"counterparty":"Charity Hwata","collector":null,"confidence":0.95,"reason":"collected, no from, Charity is the owner"}\n' +
  '"Godwin - Angel Moyo collected 200 from Tendai Moyo" -> {"branch":"Godwin","intent":"cash-out","amount":200,"counterparty":"Tendai Moyo","collector":"Angel Moyo","confidence":0.95,"reason":"Angel picked up 200 from Tendai\'s account"}\n' +
  '"good morning team" -> {"branch":null,"intent":"none","amount":0,"counterparty":null,"collector":null,"confidence":0.99,"reason":"greeting"}';

export async function interpretMessage(text: string): Promise<InterpretedMessage> {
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
        const counterparty =
          parsed.counterparty && String(parsed.counterparty).trim()
            ? String(parsed.counterparty).trim()
            : null;
        const branch =
          parsed.branch && String(parsed.branch).trim()
            ? String(parsed.branch).trim()
            : null;
        const collector =
          intent === "cash-out" && parsed.collector && String(parsed.collector).trim()
            ? String(parsed.collector).trim()
            : null;
        return {
          ok: true,
          type: intent as TxType,
          amount,
          counterparty,
          collector,
          branch,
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

  return heuristicInterpret(raw);
}

const CASH_OUT_HINTS =
  /\b(cash[-\s]?out|withdraw\w*|take\s*out|pay\s*out|payout|disburse|sell|collect\w*|out)\b/i;
const CASH_IN_HINTS =
  /\b(cash[-\s]?in|deposit|pay\s*in|top\s*up|send|sent|bring|received?|buy|in)\b/i;

// Words that are never part of a customer name: direction verbs, currency, filler.
const NAME_STOPWORDS =
  /\b(received?|deposit(?:ed|s|ing)?|collect(?:ed|s|ing)?|withdraw\w*|paid|pay(?:s|ing|out|in)?|payout|sent|send(?:ing)?|bring|brought|top|up|cash|in|out|from|to|for|the|a|an|of|and|by|dollars?|dollar|usd|bucks?)\b/gi;

/** Strip the known branch and separators so only the people + verbs + amount remain. */
function stripBranchNoise(text: string, branchName?: string | null): string {
  let s = ` ${(text || "").trim()} `;
  if (branchName) {
    const esc = branchName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (esc) s = s.replace(new RegExp(`\\b${esc}\\b`, "gi"), " ");
  }
  return s.replace(/[-:,/]/g, " ").replace(/\s+/g, " ").trim();
}

/** Reduce a fragment to a clean 1-4 word name, dropping amounts/verbs/currency. */
function cleanName(s: string): string | null {
  const out = (s || "")
    .replace(/\b\d[\d,]*(?:\.\d{1,2})?\b/g, " ")
    .replace(/\$/g, " ")
    .replace(NAME_STOPWORDS, " ")
    .replace(/[^A-Za-z\s'’-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!out) return null;
  const words = out.split(" ").filter((w) => w.replace(/[^A-Za-z]/g, "").length >= 2).slice(0, 4);
  return words.length ? words.join(" ") : null;
}

/**
 * No-AI extraction of the parties from a branch-first line. The person AFTER
 * "from" is the account owner (customer); for a pickup, the name BEFORE the verb
 * is the collector.
 *   "Godwin - Angel Moyo collected 200 from Tendai Moyo"
 *     -> { customer: "Tendai Moyo", collector: "Angel Moyo" }
 *   "Matimbe received 268 from Mudiwa" -> { customer: "Mudiwa", collector: null }
 *   "Charity Hwata collected 6700"     -> { customer: "Charity Hwata", collector: null }
 */
export function guessParties(
  text: string,
  branchName?: string | null,
  type?: TxType
): { customer: string | null; collector: string | null } {
  const base = stripBranchNoise(text, branchName);
  const m = base.match(/\bfrom\b/i);
  if (m && typeof m.index === "number") {
    const before = base.slice(0, m.index);
    const after = base.slice(m.index + m[0].length);
    return {
      customer: cleanName(after),
      collector: type === "cash-out" ? cleanName(before) : null,
    };
  }
  return { customer: cleanName(base), collector: null };
}

/** Back-compat: just the customer name from a branch-first line. */
export function guessCustomerName(text: string, branchName?: string | null): string | null {
  return guessParties(text, branchName).customer;
}

/** No-AI fallback: honour the ledger-line grammar, else amount + keyword direction.
 *  Exported so bulk import can run deterministic-first (AI only for hard lines). */
export function heuristicInterpret(raw: string): InterpretedMessage {
  const strict = parseWhatsApp(raw);
  if (strict.ok) {
    return {
      ok: true,
      type: strict.type,
      amount: strict.amount,
      counterparty: strict.counterparty ?? null,
      confidence: 0.6,
      source: "heuristic",
      reason: "ledger-line grammar",
    };
  }

  const amtMatch = raw.match(/(\d[\d,]*(?:\.\d{1,2})?)/);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, "")) : NaN;
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      ok: false,
      source: "none",
      confidence: 0,
      error: "Could not read an amount from that message. Try e.g. \"Received 5000 Jethro\".",
    };
  }

  const out = CASH_OUT_HINTS.test(raw);
  const inn = CASH_IN_HINTS.test(raw);
  const type: TxType = out && !inn ? "cash-out" : "cash-in";
  // Leave the name to the caller: only the webhook knows the resolved branch,
  // so only it can strip the branch token out before reading the customer.
  return {
    ok: true,
    type,
    amount,
    counterparty: null,
    confidence: 0.4,
    source: "heuristic",
    reason: "keyword match",
  };
}

// ------------------------------------------------------------------
// AI insights chatbot. Managers and clerks ask plain questions about
// live data ("how much does John Doe have?", "who collected from Tendai
// and when?"). OpenRouter answers over a compact snapshot; a deterministic
// resolver handles the common questions with no key.
// ------------------------------------------------------------------
export interface InsightResult {
  source: "openrouter" | "deterministic";
  model: string | null;
  answer: string;
}

const norm2 = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** A compact, model-friendly snapshot of the whole bank. */
function insightContext(ledger: LedgerResult): string {
  const branches = ledger.branches
    .map(
      (b) =>
        `- ${b.branch.name}: holds ${usd(b.float)} cash (cap ${usd(b.cap)})${
          b.negative ? " [NEGATIVE]" : b.overCap ? " [OVER CAP]" : ""
        }`
    )
    .join("\n");
  const customers = ledger.customers
    .map(
      (c) =>
        `- ${c.customer.name}: has ${usd(c.balance)} available (deposited ${usd(
          c.deposited
        )}, collected ${usd(c.collected)})`
    )
    .join("\n");
  const recent = ledger.rows
    .slice(-30)
    .map((r) => {
      if (r.kind === "transfer") {
        return `- ${r.dateLabel} ${r.time}: ${r.branchName} sent ${usd(r.amount)} to ${r.toBranchName}`;
      }
      const verb = r.kind === "deposit" ? "deposited" : "collected";
      const who = r.kind === "collection" && r.collectorName ? ` (picked up by ${r.collectorName})` : "";
      return `- ${r.dateLabel} ${r.time}: ${r.customerName ?? "customer"} ${verb} ${usd(r.amount)} at ${r.branchName}${who}${r.flagged ? " [FLAGGED]" : ""}`;
    })
    .join("\n");
  const m = ledger.metrics;
  return [
    `BANK TOTALS: cash held across branches ${usd(m.totalFloat)}, owed to customers ${usd(
      m.totalOwed
    )}, fees kept ${usd(m.retainedFees)}, books ${m.balanced ? "balanced" : "OUT OF BALANCE"}.`,
    `BRANCHES:\n${branches}`,
    `CUSTOMERS (${ledger.customers.length}):\n${customers}`,
    `RECENT ACTIVITY:\n${recent}`,
  ].join("\n\n");
}

const INSIGHT_SYSTEM =
  "You are the insights assistant for OMNI EXPRESS, a cash transfer bank. Answer the " +
  "user's question using ONLY the data snapshot provided. Be short and plain (1-3 " +
  "sentences), give exact dollar amounts, and name people/branches/dates directly. If " +
  "the answer is not in the data, say so plainly. No jargon, no markdown, no em dashes.";

export async function answerInsight(question: string, ledger: LedgerResult): Promise<InsightResult> {
  const q = (question || "").trim();
  if (!q) return { source: "deterministic", model: null, answer: "Ask me something like: how much does Tendai Moyo have?" };

  if (llmConfigured()) {
    try {
      const answer = await complete({
        system: INSIGHT_SYSTEM,
        user: `DATA SNAPSHOT:\n\n${insightContext(ledger)}\n\nQUESTION: ${q}\n\nAnswer now.`,
        maxTokens: 260,
        temperature: 0.1,
      });
      const clean = answer.trim();
      if (clean) return { source: "openrouter", model: activeModel(), answer: clean };
    } catch {
      // fall through
    }
  }
  return { source: "deterministic", model: null, answer: deterministicInsight(q, ledger) };
}

/** No-AI resolver for the common questions. */
export function deterministicInsight(question: string, ledger: LedgerResult): string {
  const q = norm2(question);

  const findCustomer = (): CustomerSummary | undefined => {
    let best: CustomerSummary | undefined;
    let bestLen = 0;
    for (const c of ledger.customers) {
      const name = norm2(c.customer.name);
      const first = name.split(" ")[0];
      if ((q.includes(name) && name.length > bestLen) || (first.length >= 3 && q.includes(first) && first.length > bestLen)) {
        best = c;
        bestLen = Math.max(name.length, first.length);
      }
    }
    return best;
  };
  const findBranch = (): BranchSummary | undefined =>
    ledger.branches.find((b) => q.includes(norm2(b.branch.name)));

  // "who collected from X" / "who took X's money"
  if (q.includes("who") && (q.includes("collect") || q.includes("took") || q.includes("pick"))) {
    const c = findCustomer();
    if (c) {
      const collections = ledger.rows.filter(
        (r) => r.kind === "collection" && r.customerId === c.customer.id
      );
      if (!collections.length) return `No one has collected from ${c.customer.name}'s account yet.`;
      const lines = collections
        .map((r) => `${r.collectorName ?? "someone"} collected ${usd(r.amount)} at ${r.branchName} on ${r.dateLabel} ${r.time}${r.verified ? "" : " (not yet confirmed)"}`)
        .join("; ");
      return `${c.customer.name}'s account: ${lines}.`;
    }
  }

  // balance / how much does X have
  if (q.includes("how much") || q.includes("balance") || q.includes("have") || q.includes("available")) {
    const c = findCustomer();
    if (c) {
      return `${c.customer.name} has ${usd(c.balance)} available (deposited ${usd(
        c.deposited
      )}, collected ${usd(c.collected)} so far).`;
    }
  }

  // branch cash / float
  if (q.includes("float") || q.includes("cash") || q.includes("hold") || q.includes("branch")) {
    const b = findBranch();
    if (b) {
      return `${b.branch.name} is holding ${usd(b.float)} in cash (cap ${usd(b.cap)})${
        b.negative ? " and is NEGATIVE" : b.overCap ? " and is OVER its cap" : ""
      }.`;
    }
  }

  // flagged
  if (q.includes("flag")) {
    const flagged = ledger.rows.filter((r) => r.flagged);
    if (!flagged.length) return "Nothing is flagged right now.";
    const lines = flagged
      .slice(-6)
      .map((r) => `${r.id} ${usd(r.amount)} at ${r.branchName} (${r.flagReason})`)
      .join("; ");
    return `${flagged.length} flagged: ${lines}.`;
  }

  const m = ledger.metrics;
  const c = findCustomer();
  if (c) return `${c.customer.name} has ${usd(c.balance)} available.`;
  return `The bank holds ${usd(m.totalFloat)} across ${m.branchCount} branches and owes customers ${usd(
    m.totalOwed
  )}. Ask about a customer's balance, who collected from someone, or a branch's cash.`;
}
