// ============================================================
// OMNI EXPRESS — deterministic bank engine.
// Walks the ordered ledger, tracks every branch's physical float and
// every customer's network-wide balance, applies the flag rules, and
// derives the balancing picture:
//     Σ branch floats = Σ starting cash + Σ customer balances + fees
// ============================================================

import {
  Branch,
  BranchSummary,
  Customer,
  CustomerSummary,
  LedgerResult,
  Metrics,
  ProcessedTransaction,
  Settings,
  Transaction,
  TxStatus,
  WhatsAppParseResult,
} from "./types";
import { usd } from "./format";

const REASON_NEGATIVE_FLOAT = "Negative branch float";
const REASON_OVER_CAP = "Branch over cash cap";
const REASON_OVERDRAWN = "Customer overdrawn";
const reasonLarge = (threshold: number) => `Large transaction (over ${usd(threshold)})`;

function effectiveCap(branch: Branch | undefined, settings: Settings): number {
  return branch?.cap ?? settings.branchCap;
}

export function processLedger(
  txns: Transaction[],
  branches: Branch[],
  customers: Customer[],
  settings: Settings
): LedgerResult {
  const branchById = new Map(branches.map((b) => [b.id, b]));
  const custById = new Map(customers.map((c) => [c.id, c]));

  const floatByBranch = new Map<string, number>();
  for (const b of branches) floatByBranch.set(b.id, b.startingCash);
  const balByCust = new Map<string, number>();
  for (const c of customers) balByCust.set(c.id, 0);

  // per-branch / per-customer running aggregates
  const bAgg = new Map<string, { cashIn: number; cashOut: number; tIn: number; tOut: number; count: number }>();
  for (const b of branches) bAgg.set(b.id, { cashIn: 0, cashOut: 0, tIn: 0, tOut: 0, count: 0 });
  const cAgg = new Map<string, { deposited: number; collected: number; count: number; last: string | null }>();
  for (const c of customers) cAgg.set(c.id, { deposited: 0, collected: 0, count: 0, last: null });

  let retainedFees = 0;
  const ordered = [...txns].sort((a, b) => a.createdAt - b.createdAt);
  const rows: ProcessedTransaction[] = [];

  for (const t of ordered) {
    const reasons: string[] = [];
    let flagged = false;

    const branch = branchById.get(t.branchId);
    const branchName = branch?.name ?? t.branchId;
    const toBranch = t.toBranchId ? branchById.get(t.toBranchId) : undefined;
    const toBranchName = toBranch?.name ?? t.toBranchId ?? null;
    const customer = t.customerId ? custById.get(t.customerId) : undefined;
    const customerName = customer?.name ?? null;
    const net = t.kind === "deposit" ? t.amount - t.fee : t.amount;

    let branchFloatAfter = floatByBranch.get(t.branchId) ?? 0;
    let customerBalanceAfter: number | null = null;

    if (t.kind === "deposit") {
      branchFloatAfter += t.amount;
      floatByBranch.set(t.branchId, branchFloatAfter);
      retainedFees += t.fee;
      if (t.customerId) {
        customerBalanceAfter = (balByCust.get(t.customerId) ?? 0) + net;
        balByCust.set(t.customerId, customerBalanceAfter);
      }
      const cap = effectiveCap(branch, settings);
      if (branchFloatAfter > cap) {
        flagged = true;
        reasons.push(REASON_OVER_CAP);
      }
    } else if (t.kind === "collection") {
      branchFloatAfter -= t.amount;
      floatByBranch.set(t.branchId, branchFloatAfter);
      if (t.customerId) {
        customerBalanceAfter = (balByCust.get(t.customerId) ?? 0) - t.amount;
        balByCust.set(t.customerId, customerBalanceAfter);
        if (customerBalanceAfter < 0) {
          flagged = true;
          reasons.push(REASON_OVERDRAWN);
        }
      }
      if (branchFloatAfter < 0) {
        flagged = true;
        reasons.push(REASON_NEGATIVE_FLOAT);
      }
    } else {
      // transfer: physical cash leaves branchId, arrives at toBranchId
      branchFloatAfter -= t.amount;
      floatByBranch.set(t.branchId, branchFloatAfter);
      if (t.toBranchId) {
        floatByBranch.set(t.toBranchId, (floatByBranch.get(t.toBranchId) ?? 0) + t.amount);
      }
      if (branchFloatAfter < 0) {
        flagged = true;
        reasons.push(REASON_NEGATIVE_FLOAT);
      }
    }

    // Large-transaction rule: customer-facing money movements only.
    if (t.kind !== "transfer" && t.amount > settings.flagThreshold) {
      flagged = true;
      reasons.push(reasonLarge(settings.flagThreshold));
    }

    // running aggregates
    const ba = bAgg.get(t.branchId);
    if (ba) {
      ba.count += 1;
      if (t.kind === "deposit") ba.cashIn += t.amount;
      else if (t.kind === "collection") ba.cashOut += t.amount;
      else ba.tOut += t.amount;
    }
    if (t.kind === "transfer" && t.toBranchId) {
      const tb = bAgg.get(t.toBranchId);
      if (tb) tb.tIn += t.amount;
    }
    if (t.customerId) {
      const ca = cAgg.get(t.customerId);
      if (ca) {
        ca.count += 1;
        ca.last = t.dateISO;
        if (t.kind === "deposit") ca.deposited += t.amount;
        else ca.collected += t.amount;
      }
    }

    const status: TxStatus = t.verified ? "Verified" : flagged ? "Flagged" : "Pending";

    rows.push({
      ...t,
      branchName,
      toBranchName,
      customerName,
      net,
      branchFloatAfter,
      customerBalanceAfter,
      flagged,
      flagReason: reasons.length ? reasons.join(" · ") : null,
      status,
      // legacy display aliases
      runner: branchName,
      counterparty: t.kind === "transfer" ? (toBranchName ? `→ ${toBranchName}` : null) : customerName,
      runningBalance: branchFloatAfter,
    });
  }

  const branchSummaries = buildBranchSummaries(branches, floatByBranch, bAgg, settings);
  const customerSummaries = buildCustomerSummaries(customers, balByCust, cAgg);
  const metrics = computeMetrics(rows, branchSummaries, customerSummaries, retainedFees, branches);

  return { rows, branches: branchSummaries, customers: customerSummaries, metrics };
}

function buildBranchSummaries(
  branches: Branch[],
  floatByBranch: Map<string, number>,
  bAgg: Map<string, { cashIn: number; cashOut: number; tIn: number; tOut: number; count: number }>,
  settings: Settings
): BranchSummary[] {
  return branches.map((branch) => {
    const float = floatByBranch.get(branch.id) ?? branch.startingCash;
    const cap = effectiveCap(branch, settings);
    const agg = bAgg.get(branch.id) ?? { cashIn: 0, cashOut: 0, tIn: 0, tOut: 0, count: 0 };
    return {
      branch,
      float,
      cap,
      overCap: float > cap,
      negative: float < 0,
      utilisation: cap > 0 ? float / cap : 0,
      cashIn: agg.cashIn,
      cashOut: agg.cashOut,
      transfersIn: agg.tIn,
      transfersOut: agg.tOut,
      txnCount: agg.count,
    };
  });
}

function buildCustomerSummaries(
  customers: Customer[],
  balByCust: Map<string, number>,
  cAgg: Map<string, { deposited: number; collected: number; count: number; last: string | null }>
): CustomerSummary[] {
  return customers
    .map((customer) => {
      const balance = balByCust.get(customer.id) ?? 0;
      const agg = cAgg.get(customer.id) ?? { deposited: 0, collected: 0, count: 0, last: null };
      return {
        customer,
        balance,
        deposited: agg.deposited,
        collected: agg.collected,
        overdrawn: balance < 0,
        lastActivityISO: agg.last,
        txnCount: agg.count,
      };
    })
    .sort((a, b) => b.balance - a.balance);
}

function computeMetrics(
  rows: ProcessedTransaction[],
  branchSummaries: BranchSummary[],
  customerSummaries: CustomerSummary[],
  retainedFees: number,
  branches: Branch[]
): Metrics {
  let totalCashIn = 0;
  let totalCashOut = 0;
  let totalTransfers = 0;
  let depositCount = 0;
  let collectionCount = 0;
  let transferCount = 0;
  let pendingCount = 0;
  let verifiedCount = 0;
  let flaggedCount = 0;
  let negativeEvents = 0;

  const dateSet = new Set<string>();

  for (const r of rows) {
    if (r.kind === "deposit") {
      totalCashIn += r.amount;
      depositCount += 1;
    } else if (r.kind === "collection") {
      totalCashOut += r.amount;
      collectionCount += 1;
    } else {
      totalTransfers += r.amount;
      transferCount += 1;
    }
    dateSet.add(r.dateISO);
    if (r.flagReason?.includes("Negative branch float")) negativeEvents += 1;

    if (r.status === "Pending") pendingCount += 1;
    else if (r.status === "Verified") verifiedCount += 1;
    else if (r.status === "Flagged") flaggedCount += 1;
  }

  const totalFloat = branchSummaries.reduce((s, b) => s + b.float, 0);
  const totalOwed = customerSummaries.reduce((s, c) => s + c.balance, 0);
  const startingCash = branches.reduce((s, b) => s + b.startingCash, 0);
  const bankCapital = totalFloat - totalOwed - retainedFees;
  const negativeBranches = branchSummaries.filter((b) => b.negative).length;
  const overCapBranches = branchSummaries.filter((b) => b.overCap).length;

  const txnCount = depositCount + collectionCount;
  const days = Math.max(dateSet.size, 1);
  // The invariant is exact by construction; balanced also requires solvency.
  const balanced = negativeBranches === 0 && Math.abs(bankCapital - startingCash) < 0.01;

  return {
    totalFloat,
    totalOwed,
    retainedFees,
    bankCapital,
    balanced,
    totalCashIn,
    totalCashOut,
    totalTransfers,
    depositCount,
    collectionCount,
    transferCount,
    branchCount: branchSummaries.length,
    customerCount: customerSummaries.length,
    overCapBranches,
    negativeBranches,
    flaggedCount,
    pendingCount,
    verifiedCount,
    entryCount: rows.length,
    txnCount,
    days,
    velocity: txnCount / days,
    flagRate: txnCount ? flaggedCount / txnCount : 0,
    // legacy aliases
    liveFloat: totalFloat,
    reconciled: balanced,
    totalHandoff: totalTransfers,
    aggregateVolume: totalCashIn + totalCashOut,
    negativeEvents,
    activeNodes: branchSummaries.filter((b) => b.txnCount > 0).length,
    cashInCount: depositCount,
    cashOutCount: collectionCount,
  };
}

/** One branch's ledger with a running float, in chronological order.
 *  Pass the branch's starting cash as `opening` so the running drawer
 *  matches what is physically in it. */
export function branchLedger(
  rows: ProcessedTransaction[],
  branchId: string,
  opening = 0
): ProcessedTransaction[] {
  let float = opening;
  const out: ProcessedTransaction[] = [];
  for (const r of rows) {
    const isSource = r.branchId === branchId;
    const isDest = r.kind === "transfer" && r.toBranchId === branchId;
    if (!isSource && !isDest) continue;

    // Direction of this row from THIS branch's point of view.
    if (r.kind === "deposit") float += r.amount;
    else if (r.kind === "collection") float -= r.amount;
    else float += isDest ? r.amount : -r.amount; // transfer in / out

    out.push({ ...r, branchFloatAfter: float, runningBalance: float });
  }
  return out;
}

// ------------------------------------------------------------------
// Day-end balancing. For a chosen date, derive what every branch's
// drawer held at open, what moved during the day, and what the drawer
// should hold at close — the number the clerk counts against.
// ------------------------------------------------------------------
export interface DayEndBranchRow {
  branch: Branch;
  opening: number; // cash at start of the day (starting cash + all prior days)
  deposits: number;
  depositCount: number;
  collections: number;
  collectionCount: number;
  transfersIn: number;
  transfersOut: number;
  fees: number; // fees kept at this branch today (part of the drawer)
  closing: number; // what the drawer should hold at close
  unconfirmedCount: number; // today's entries not yet verified
  txnCount: number; // today's entries touching this branch
}

export interface DayEndReport {
  dateISO: string;
  branches: DayEndBranchRow[];
  entries: ProcessedTransaction[]; // everything recorded on that date
  totals: {
    opening: number;
    deposits: number;
    collections: number;
    transfers: number;
    fees: number;
    closing: number;
    unconfirmedCount: number;
    entryCount: number;
  };
  shortBranches: number; // branches expected to close below zero
}

export function dayEndReport(
  rows: ProcessedTransaction[],
  branches: Branch[],
  dateISO: string
): DayEndReport {
  const byId = new Map<string, DayEndBranchRow>();
  for (const b of branches) {
    byId.set(b.id, {
      branch: b,
      opening: b.startingCash,
      deposits: 0,
      depositCount: 0,
      collections: 0,
      collectionCount: 0,
      transfersIn: 0,
      transfersOut: 0,
      fees: 0,
      closing: 0,
      unconfirmedCount: 0,
      txnCount: 0,
    });
  }

  const entries: ProcessedTransaction[] = [];

  // rows are already chronological; YYYY-MM-DD compares correctly as text.
  for (const r of rows) {
    if (r.dateISO > dateISO) continue;
    const src = byId.get(r.branchId);
    const dst = r.kind === "transfer" && r.toBranchId ? byId.get(r.toBranchId) : undefined;

    if (r.dateISO < dateISO) {
      // Before today: fold into the opening drawer.
      if (src) {
        if (r.kind === "deposit") src.opening += r.amount;
        else src.opening -= r.amount; // collection or transfer out
      }
      if (dst) dst.opening += r.amount;
      continue;
    }

    // Today's movement.
    entries.push(r);
    if (src) {
      src.txnCount += 1;
      if (!r.verified) src.unconfirmedCount += 1;
      if (r.kind === "deposit") {
        src.deposits += r.amount;
        src.depositCount += 1;
        src.fees += r.fee;
      } else if (r.kind === "collection") {
        src.collections += r.amount;
        src.collectionCount += 1;
      } else {
        src.transfersOut += r.amount;
      }
    }
    if (dst) {
      dst.transfersIn += r.amount;
      dst.txnCount += 1;
    }
  }

  const list = Array.from(byId.values());
  for (const b of list) {
    b.closing = b.opening + b.deposits - b.collections + b.transfersIn - b.transfersOut;
  }

  const totals = list.reduce(
    (t, b) => ({
      opening: t.opening + b.opening,
      deposits: t.deposits + b.deposits,
      collections: t.collections + b.collections,
      transfers: t.transfers + b.transfersOut,
      fees: t.fees + b.fees,
      closing: t.closing + b.closing,
      unconfirmedCount: t.unconfirmedCount + b.unconfirmedCount,
      entryCount: t.entryCount,
    }),
    {
      opening: 0,
      deposits: 0,
      collections: 0,
      transfers: 0,
      fees: 0,
      closing: 0,
      unconfirmedCount: 0,
      entryCount: entries.length,
    }
  );

  return {
    dateISO,
    branches: list,
    entries,
    totals,
    shortBranches: list.filter((b) => b.closing < 0).length,
  };
}

// ------------------------------------------------------------------
// WhatsApp treasury-message parser. Kept from the group era so the AI
// message-understanding layer has a deterministic fallback. Grammar:
//   Received 5000 Jethro            -> cash-in,  customer Jethro
//   Received 268 from Mudiwa T M    -> cash-in,  customer Mudiwa T M
//   Charity Hwata collected 6700    -> cash-out, customer Charity Hwata
//   /tx buy 8000 Jethro
// ------------------------------------------------------------------
const AMT = String.raw`\$?\s*([\d,]+(?:\.\d{1,2})?)`;

const CMD_REGEX = new RegExp(
  String.raw`^\s*(?:\/?tx\s+)?(buy|sell|cash[-\s]?in|cash[-\s]?out|in|out|deposit|collect)\s+${AMT}\s+(.+?)\s*$`,
  "i"
);
const COLLECTED_REGEX = new RegExp(String.raw`^\s*(.+?)\s+collected\s+${AMT}\s*$`, "i");
const RECEIVED_REGEX = new RegExp(
  String.raw`^\s*(?:received|deposit(?:ed)?)\s+${AMT}\s+(?:from\s+)?(.+?)\s*$`,
  "i"
);

const cleanName = (s: string) => s.trim().replace(/\s+/g, " ");
const toAmount = (s: string) => Number(s.replace(/,/g, ""));

export function parseWhatsApp(input: string): WhatsAppParseResult {
  const raw = (input || "").trim();
  if (!raw) return { ok: false, error: "Empty message — nothing to parse." };

  const collected = raw.match(COLLECTED_REGEX);
  if (collected) {
    const amount = toAmount(collected[2]);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount must be a positive number." };
    }
    return { ok: true, type: "cash-out", amount, counterparty: cleanName(collected[1]) };
  }

  const received = raw.match(RECEIVED_REGEX);
  if (received) {
    const amount = toAmount(received[1]);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount must be a positive number." };
    }
    return { ok: true, type: "cash-in", amount, counterparty: cleanName(received[2]) };
  }

  const cmd = raw.match(CMD_REGEX);
  if (cmd) {
    const [, verbRaw, amountRaw, nameRaw] = cmd;
    const verb = verbRaw.toLowerCase().replace(/[\s-]/g, "");
    const type: "cash-in" | "cash-out" =
      verb === "buy" || verb === "cashin" || verb === "in" || verb === "deposit" ? "cash-in" : "cash-out";
    const amount = toAmount(amountRaw);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Amount must be a positive number." };
    }
    const counterparty = cleanName(nameRaw);
    return counterparty ? { ok: true, type, amount, counterparty } : { ok: true, type, amount };
  }

  return {
    ok: false,
    error: 'Could not read that. Try "Received 5000 Tendai Moyo" or "Tendai Moyo collected 1000".',
  };
}
