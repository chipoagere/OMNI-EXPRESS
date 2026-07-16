// ============================================================
// OMNI EXPRESS — core domain types
// A transfer-network bank: depositors hold a network-wide balance,
// branches hold physical cash (float), a flat fee is retained per
// deposit, and cash is rebalanced between branches with transfers.
// ============================================================

export type Role = "USER" | "MANAGER" | "EXECUTIVE";

export type TxType = "cash-in" | "cash-out";
/** deposit = money in, credited to a customer · collection = payout to a
 *  customer (or their sendee) · transfer = physical cash moved branch→branch. */
export type TxKind = "deposit" | "collection" | "transfer";
export type TxSource = "whatsapp" | "app" | "import";
export type TxStatus = "Pending" | "Verified" | "Flagged";
export type VerifyMethod = "password" | "passkey" | "document";

/** A registered WebAuthn passkey (real biometric / platform authenticator). */
export interface StoredCredential {
  id: string; // base64url credential ID
  publicKey: string; // base64url COSE public key
  counter: number;
  transports?: string[];
  label?: string;
  createdAt: number;
}

/** A physical branch. Holds cash (float); one clerk account runs it. */
export interface Branch {
  id: string;
  name: string; // "Matimbe"
  code: string; // "MTB"
  startingCash: number; // opening physical float
  cap: number | null; // per-branch cash cap; null = use Settings.branchCap
  /** WhatsApp numbers of this branch's agents. Texts from these numbers are
   *  accepted and default to this branch. Any format; digits are compared. */
  agentNumbers: string[];
  createdAt: number;
}

/** A depositor. Balance is derived from the ledger, not stored, so it is
 *  always exactly what the transactions say. */
export interface Customer {
  id: string;
  name: string;
  phone: string;
  nationalId: string;
  homeBranchId: string | null; // where first seen
  createdAt: number;
}

/** Network-wide, manager-controlled knobs. Every connective pointer the
 *  business may need to change lives here (editable in Settings at any time). */
export interface Settings {
  businessName: string; // shown in the app chrome, receipts and replies
  omniNumber: string; // the central WhatsApp number agents text
  flatFee: number; // $ kept by the bank on each deposit
  branchCap: number; // default max cash a branch may hold
  flagThreshold: number; // flag any transaction above this ($2,000)
  flagPhone: string; // the central number every large txn reports to
  setupComplete: boolean; // the first-run wizard has been finished
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  whatsapp: string;
  nationalId: string;
  branchId: string | null; // the branch this clerk runs (null for manager / owner)
  credentials: StoredCredential[];
  idVerified: boolean; // has the national ID been AI-scanned + matched
  createdAt: number;
}

/** A ledger entry as stored in the shared server store. */
export interface Transaction {
  id: string;
  dateISO: string; // "2026-06-01"
  dateLabel: string; // "Jun 01"
  time: string; // "08:12"
  kind: TxKind;
  type: TxType; // deposit=cash-in, collection=cash-out, transfer=cash-out (source view)

  branchId: string; // deposit: receiving · collection: paying · transfer: FROM
  toBranchId: string | null; // transfer only: destination branch

  customerId: string | null; // deposit & collection: the account owner (depositor)
  collectorName: string | null; // collection only: who physically took the cash

  amount: number; // gross cash moved at the branch
  fee: number; // flat fee retained (deposits only)

  source: TxSource;
  ownerId: string | null; // the clerk / account that logged it
  note: string | null;
  verified: boolean;
  verifyMethod: VerifyMethod | null;
  createdAt: number;
}

/** A ledger entry after balances + flag rules have run. Carries resolved
 *  display names and legacy-named aliases (runner / counterparty /
 *  runningBalance) so existing tables keep rendering during the migration. */
export interface ProcessedTransaction extends Transaction {
  branchName: string;
  toBranchName: string | null;
  customerName: string | null; // the depositor's name
  net: number; // amount credited to the customer (deposit: amount - fee)

  branchFloatAfter: number; // branchId's float after this row
  customerBalanceAfter: number | null; // depositor's balance after this row

  flagged: boolean;
  flagReason: string | null;
  status: TxStatus;

  // ---- legacy display aliases (kept until pages are migrated) ----
  runner: string; // = branchName
  counterparty: string | null; // = customerName ?? collectorName
  runningBalance: number; // = branchFloatAfter
}

/** One branch's current standing, derived by the engine. */
export interface BranchSummary {
  branch: Branch;
  float: number;
  cap: number; // effective cap (override or global)
  overCap: boolean;
  negative: boolean;
  utilisation: number; // float / cap, clamped to [0, ∞)
  cashIn: number; // deposits received here
  cashOut: number; // collections paid here
  transfersIn: number;
  transfersOut: number;
  txnCount: number;
}

/** One customer's current standing, derived by the engine. */
export interface CustomerSummary {
  customer: Customer;
  balance: number;
  deposited: number; // gross deposited
  collected: number; // gross collected
  overdrawn: boolean;
  lastActivityISO: string | null;
  txnCount: number;
}

export interface Metrics {
  // ---- the bank's balancing picture ----
  totalFloat: number; // Σ branch floats (all physical cash)
  totalOwed: number; // Σ customer balances (liabilities)
  retainedFees: number; // fees kept by the bank
  bankCapital: number; // totalFloat - totalOwed - retainedFees (Σ starting cash)
  balanced: boolean; // invariant holds and no branch is negative

  // ---- money movement ----
  totalCashIn: number; // Σ deposits
  totalCashOut: number; // Σ collections
  totalTransfers: number; // Σ inter-branch transfers
  depositCount: number;
  collectionCount: number;
  transferCount: number;

  // ---- health / counts ----
  branchCount: number;
  customerCount: number;
  overCapBranches: number;
  negativeBranches: number;
  flaggedCount: number;
  pendingCount: number;
  verifiedCount: number;
  entryCount: number;
  txnCount: number; // deposits + collections
  days: number;
  velocity: number;
  flagRate: number;

  // ---- legacy aliases (kept until pages are migrated) ----
  liveFloat: number; // = totalFloat
  reconciled: boolean; // = balanced
  totalHandoff: number; // = totalTransfers
  aggregateVolume: number; // totalCashIn + totalCashOut
  negativeEvents: number; // negative-float flag events
  activeNodes: number; // active branches
  cashInCount: number; // = depositCount
  cashOutCount: number; // = collectionCount
}

export interface LedgerResult {
  rows: ProcessedTransaction[];
  branches: BranchSummary[];
  customers: CustomerSummary[];
  metrics: Metrics;
}

export interface WhatsAppParseResult {
  ok: boolean;
  error?: string;
  type?: TxType;
  amount?: number;
  counterparty?: string; // the customer named in the line, if any
}

export const ROLE_LABELS: Record<Role, string> = {
  USER: "Branch Clerk",
  MANAGER: "Manager",
  EXECUTIVE: "Owner",
};

/** Landing route per role after login. */
export const ROLE_HOME: Record<Role, string> = {
  USER: "/agent",
  MANAGER: "/overview",
  EXECUTIVE: "/overview",
};
