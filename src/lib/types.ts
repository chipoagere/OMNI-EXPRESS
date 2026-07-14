// ============================================================
// OMNI EXPRESS — core domain types
// ============================================================

export type Role = "USER" | "MANAGER" | "EXECUTIVE";

export type TxType = "cash-in" | "cash-out";
export type TxKind = "txn" | "handoff";
export type TxSource = "seed" | "whatsapp";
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

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  whatsapp: string;
  nationalId: string;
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
  runner: string; // who physically handled the cash
  ownerId: string | null; // the agent account it belongs to (null = external / hand-off)
  type: TxType;
  amount: number; // hand-off amount is recomputed by the engine
  source: TxSource;
  kind: TxKind;
  verified: boolean;
  verifyMethod: VerifyMethod | null;
  createdAt: number;
}

/** A ledger entry after balances + fraud rules have run. */
export interface ProcessedTransaction extends Transaction {
  runningBalance: number;
  flagged: boolean;
  flagReason: string | null;
  status: TxStatus;
}

export interface Metrics {
  totalCashIn: number;
  totalCashOut: number;
  totalHandoff: number;
  liveFloat: number;
  reconciled: boolean;

  aggregateVolume: number;
  entryCount: number;
  txnCount: number;
  pendingCount: number;
  verifiedCount: number;
  flaggedCount: number;

  days: number;
  velocity: number;
  flagRate: number;
  negativeEvents: number;
  activeNodes: number;

  cashInCount: number;
  cashOutCount: number;
}

export interface WhatsAppParseResult {
  ok: boolean;
  error?: string;
  type?: TxType;
  amount?: number;
  runner?: string;
}

export const ROLE_LABELS: Record<Role, string> = {
  USER: "Field Agent",
  MANAGER: "Super Admin",
  EXECUTIVE: "Super Super Admin",
};

/** Landing route per role after login. */
export const ROLE_HOME: Record<Role, string> = {
  USER: "/agent",
  MANAGER: "/admin",
  EXECUTIVE: "/executive",
};
