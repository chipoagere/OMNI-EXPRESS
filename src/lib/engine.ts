// ============================================================
// OMNI EXPRESS — deterministic ledger + fraud engine
// Walks the ordered ledger, tracks the live branch float, applies
// the fraud rules, and derives display status + aggregate metrics.
// ============================================================

import {
  Metrics,
  ProcessedTransaction,
  Transaction,
  TxStatus,
  WhatsAppParseResult,
} from "./types";

export const HIGH_VOLUME_THRESHOLD = 5000;

const REASON_HIGH_VOLUME = "High Volume Anomaly";
const REASON_NEGATIVE_FLOAT = "Negative Float Risk Detected";

export function processLedger(raw: Transaction[]): {
  rows: ProcessedTransaction[];
  metrics: Metrics;
} {
  let balance = 0;
  const rows: ProcessedTransaction[] = [];

  for (const t of raw) {
    let amount = t.amount;
    let flagged = false;
    const reasons: string[] = [];

    if (t.kind === "handoff") {
      amount = balance; // transfer whatever remains to the GODWN batch
      balance = 0;
    } else {
      if (t.type === "cash-in") balance += amount;
      else balance -= amount;

      if (balance < 0) {
        flagged = true;
        reasons.push(REASON_NEGATIVE_FLOAT);
      }
      if (t.source === "whatsapp" && amount > HIGH_VOLUME_THRESHOLD) {
        flagged = true;
        reasons.push(REASON_HIGH_VOLUME);
      }
    }

    let status: TxStatus;
    if (t.kind === "handoff") status = "Verified";
    else if (t.verified) status = "Verified";
    else if (flagged) status = "Flagged";
    else status = "Pending";

    rows.push({
      ...t,
      amount,
      runningBalance: balance,
      flagged,
      flagReason: reasons.length ? reasons.join(" · ") : null,
      status,
    });
  }

  return { rows, metrics: computeMetrics(rows, balance) };
}

function computeMetrics(rows: ProcessedTransaction[], liveFloat: number): Metrics {
  let totalCashIn = 0;
  let totalCashOut = 0;
  let totalHandoff = 0;
  let pendingCount = 0;
  let verifiedCount = 0;
  let flaggedCount = 0;
  let negativeEvents = 0;
  let cashInCount = 0;
  let cashOutCount = 0;

  const dateSet = new Set<string>();
  const nodeSet = new Set<string>();

  for (const r of rows) {
    if (r.kind === "handoff") {
      totalHandoff += r.amount;
    } else {
      if (r.type === "cash-in") {
        totalCashIn += r.amount;
        cashInCount += 1;
      } else {
        totalCashOut += r.amount;
        cashOutCount += 1;
      }
      dateSet.add(r.dateISO);
      nodeSet.add(r.runner);
      if (r.flagReason?.includes(REASON_NEGATIVE_FLOAT)) negativeEvents += 1;
    }

    if (r.status === "Pending") pendingCount += 1;
    else if (r.status === "Verified") verifiedCount += 1;
    else if (r.status === "Flagged") flaggedCount += 1;
  }

  const entryCount = rows.length;
  const txnCount = cashInCount + cashOutCount;
  const days = Math.max(dateSet.size, 1);

  return {
    totalCashIn,
    totalCashOut,
    totalHandoff,
    liveFloat,
    reconciled: liveFloat >= 0,
    aggregateVolume: totalCashIn + totalCashOut,
    entryCount,
    txnCount,
    pendingCount,
    verifiedCount,
    flaggedCount,
    days,
    velocity: txnCount / days,
    flagRate: txnCount ? flaggedCount / txnCount : 0,
    negativeEvents,
    activeNodes: nodeSet.size,
    cashInCount,
    cashOutCount,
  };
}

// ------------------------------------------------------------------
// WhatsApp webhook parser. Accepts field-chat style commands, e.g.
//   /tx buy 8000 Jethro   ·   sell 2700 Longchen   ·   cash-in $1,500 Arlene Bews
// ------------------------------------------------------------------
const WA_REGEX =
  /^\s*(?:\/?tx\s+)?(buy|sell|cash[-\s]?in|cash[-\s]?out|in|out)\s+\$?\s*([\d,]+(?:\.\d{1,2})?)\s+(.+?)\s*$/i;

export function parseWhatsApp(input: string): WhatsAppParseResult {
  const raw = (input || "").trim();
  if (!raw) return { ok: false, error: "Empty message — nothing to parse." };

  const match = raw.match(WA_REGEX);
  if (!match) {
    return {
      ok: false,
      error:
        'Could not parse. Use: "/tx buy 8000 Jethro" or "/tx sell 2700 Longchen".',
    };
  }

  const [, verbRaw, amountRaw, runnerRaw] = match;
  const verb = verbRaw.toLowerCase().replace(/[\s-]/g, "");
  const type: "cash-in" | "cash-out" =
    verb === "buy" || verb === "cashin" || verb === "in" ? "cash-in" : "cash-out";

  const amount = Number(amountRaw.replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Amount must be a positive number." };
  }

  const runner = runnerRaw.trim().replace(/\s+/g, " ");
  if (!runner) return { ok: false, error: "Missing runner / node name." };

  return { ok: true, type, amount, runner };
}
