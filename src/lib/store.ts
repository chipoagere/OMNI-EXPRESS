// ============================================================
// OMNI EXPRESS — shared server store, persisted to a JSON file so
// branches, customers, accounts, passkeys, settings and the ledger
// survive restarts. No database server required.
// ============================================================

import fs from "fs";
import path from "path";
import { seedBranches, seedCustomers, seedTransactions, seedUsers } from "./seed";
import { DEFAULT_SETTINGS } from "./constants";
import { processLedger } from "./engine";
import {
  Branch,
  Customer,
  LedgerResult,
  Settings,
  StoredCredential,
  Transaction,
  TxKind,
  TxType,
  User,
  VerifyMethod,
} from "./types";

interface OmniStore {
  users: User[];
  branches: Branch[];
  customers: Customer[];
  transactions: Transaction[];
  settings: Settings;
  txSeq: number;
  userSeq: number;
  custSeq: number;
  branchSeq: number;
  challenges: Record<string, string>; // userId -> current WebAuthn challenge
}

const DATA_FILE = path.join(process.cwd(), "omni-data.json");
const g = globalThis as unknown as { __omni?: OmniStore };

/** An empty production store: no branches, no customers, no transactions.
 *  The first account to register becomes the Owner (see /api/auth/register). */
function cleanState(): OmniStore {
  return {
    users: [],
    branches: [],
    customers: [],
    transactions: [],
    settings: { ...DEFAULT_SETTINGS },
    txSeq: 1000,
    userSeq: 100,
    custSeq: 100,
    branchSeq: 100,
    challenges: {},
  };
}

/** Demo store, used only when SEED_DEMO="true" (development / demos). */
function demoState(): OmniStore {
  return {
    users: seedUsers(),
    branches: seedBranches(),
    customers: seedCustomers(),
    transactions: seedTransactions(),
    settings: { ...DEFAULT_SETTINGS },
    txSeq: 5000,
    userSeq: 100,
    custSeq: 100,
    branchSeq: 100,
    challenges: {},
  };
}

function seedState(): OmniStore {
  return process.env.SEED_DEMO === "true" ? demoState() : cleanState();
}

function load(): OmniStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as Partial<OmniStore>;
      // Pre-bank schema (no branches / settings / customers) — reseed cleanly.
      if (!Array.isArray(parsed.branches) || !parsed.settings || !Array.isArray(parsed.customers)) {
        const fresh = seedState();
        persistNow(fresh);
        return fresh;
      }
      parsed.challenges ??= {};
      parsed.custSeq ??= 100;
      parsed.branchSeq ??= 100;
      parsed.settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
      for (const u of parsed.users ?? []) {
        u.credentials ??= [];
        u.idVerified ??= false;
        u.branchId ??= null;
      }
      for (const b of parsed.branches ?? []) {
        b.agentNumbers ??= [];
      }
      return parsed as OmniStore;
    }
  } catch {
    // fall through to a fresh seed
  }
  const fresh = seedState();
  persistNow(fresh);
  return fresh;
}

function persistNow(s: OmniStore): void {
  const data = JSON.stringify(s, null, 2);
  // Write to a temp file then atomically rename, so a crash or power cut
  // mid-write can never leave a half-written, corrupt ledger on disk.
  try {
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, data, "utf8");
    fs.renameSync(tmp, DATA_FILE);
  } catch {
    // rename can fail on some filesystems (e.g. Windows if the target is
    // locked); fall back to a direct write rather than losing the update.
    try {
      fs.writeFileSync(DATA_FILE, data, "utf8");
    } catch {
      // best-effort; in-memory state remains authoritative for the session
    }
  }
}

function store(): OmniStore {
  if (!g.__omni) g.__omni = load();
  return g.__omni;
}

function persist(): void {
  persistNow(store());
}

const digits = (s: string) => (s || "").replace(/\D/g, "");

// ---- Users -------------------------------------------------------
export function getUsers(): User[] {
  return store().users;
}

export function findUserByEmail(email: string): User | undefined {
  const e = email.trim().toLowerCase();
  return store().users.find((u) => u.email.toLowerCase() === e);
}

export function getUserById(id: string): User | undefined {
  return store().users.find((u) => u.id === id);
}

export function findUserByName(name: string): User | undefined {
  const n = name.trim().toLowerCase();
  return store().users.find((u) => u.name.toLowerCase() === n);
}

/** Match an inbound WhatsApp sender number to a linked account. */
export function findUserByPhone(phone: string): User | undefined {
  const d = digits(phone);
  if (!d) return undefined;
  return store().users.find((u) => {
    const ud = digits(u.whatsapp);
    return ud && (ud === d || ud.endsWith(d) || d.endsWith(ud));
  });
}

export function userCount(): number {
  return store().users.length;
}

export function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  whatsapp: string;
  nationalId: string;
  branchId?: string | null;
  role?: User["role"];
}): User {
  const s = store();
  s.userSeq += 1;
  const user: User = {
    id: `usr_${s.userSeq}`,
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    name: input.name.trim(),
    role: input.role ?? "USER",
    whatsapp: input.whatsapp.trim(),
    nationalId: input.nationalId.trim(),
    branchId: input.branchId ?? null,
    credentials: [],
    idVerified: false,
    createdAt: Date.now(),
  };
  s.users.push(user);
  persist();
  return user;
}

export function setIdVerified(userId: string, value: boolean): void {
  const u = getUserById(userId);
  if (u) {
    u.idVerified = value;
    persist();
  }
}

// ---- Branches ----------------------------------------------------
export function getBranches(): Branch[] {
  return store().branches;
}

export function getBranchById(id: string): Branch | undefined {
  return store().branches.find((b) => b.id === id);
}

/** Match a branch by its name or code from free text (e.g. the branch named
 *  at the start of a WhatsApp message). Case- and punctuation-insensitive. */
const slug = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function findBranchByName(name: string): Branch | undefined {
  const q = slug(name);
  if (!q) return undefined;
  return store().branches.find((b) => {
    const n = slug(b.name);
    const c = slug(b.code);
    return n === q || c === q || (n.length >= 3 && (q.startsWith(n) || n.startsWith(q)));
  });
}

/** Match a branch by one of its registered agent WhatsApp numbers. */
export function findBranchByAgentNumber(phone: string): Branch | undefined {
  const d = digits(phone);
  if (!d) return undefined;
  return store().branches.find((b) =>
    (b.agentNumbers ?? []).some((n) => {
      const nd = digits(n);
      return nd && (nd === d || nd.endsWith(d) || d.endsWith(nd));
    })
  );
}

export function createBranch(input: {
  name: string;
  code?: string;
  startingCash?: number;
  agentNumbers?: string[];
}): Branch {
  const s = store();
  s.branchSeq += 1;
  const name = input.name.trim();
  const branch: Branch = {
    id: `brn_${s.branchSeq}`,
    name,
    code: (input.code?.trim() || name.slice(0, 3)).toUpperCase(),
    startingCash: Number.isFinite(input.startingCash) ? Number(input.startingCash) : 0,
    cap: null,
    agentNumbers: (input.agentNumbers ?? []).map((n) => n.trim()).filter(Boolean),
    createdAt: Date.now(),
  };
  s.branches.push(branch);
  persist();
  return branch;
}

export function updateBranch(
  id: string,
  patch: Partial<Pick<Branch, "name" | "code" | "startingCash" | "cap" | "agentNumbers">>
): Branch | null {
  const b = getBranchById(id);
  if (!b) return null;
  if (patch.name !== undefined) b.name = patch.name.trim();
  if (patch.code !== undefined) b.code = patch.code.trim().toUpperCase();
  if (patch.startingCash !== undefined) b.startingCash = Number(patch.startingCash) || 0;
  if (patch.cap !== undefined) b.cap = patch.cap;
  if (patch.agentNumbers !== undefined) {
    b.agentNumbers = patch.agentNumbers.map((n) => n.trim()).filter(Boolean);
  }
  persist();
  return b;
}

/** Delete a branch — only when nothing in the ledger references it. */
export function deleteBranch(id: string): { ok: boolean; error?: string } {
  const s = store();
  const used = s.transactions.some((t) => t.branchId === id || t.toBranchId === id);
  if (used) return { ok: false, error: "This branch has transactions and cannot be deleted." };
  const before = s.branches.length;
  s.branches = s.branches.filter((b) => b.id !== id);
  if (s.branches.length === before) return { ok: false, error: "Branch not found." };
  for (const u of s.users) if (u.branchId === id) u.branchId = null;
  persist();
  return { ok: true };
}

// ---- Settings ----------------------------------------------------
export function getSettings(): Settings {
  return store().settings;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const s = store();
  s.settings = { ...s.settings, ...patch };
  persist();
  return s.settings;
}

// ---- Customers ---------------------------------------------------
export function getCustomers(): Customer[] {
  return store().customers;
}

export function getCustomerById(id: string): Customer | undefined {
  return store().customers.find((c) => c.id === id);
}

export function findCustomerByName(name: string): Customer | undefined {
  const n = name.trim().toLowerCase();
  return store().customers.find((c) => c.name.toLowerCase() === n);
}

export function findOrCreateCustomer(name: string, homeBranchId: string | null): Customer {
  const existing = findCustomerByName(name);
  if (existing) return existing;
  const s = store();
  s.custSeq += 1;
  const customer: Customer = {
    id: `cust_${s.custSeq}`,
    name: name.trim(),
    phone: "",
    nationalId: "",
    homeBranchId,
    createdAt: Date.now(),
  };
  s.customers.push(customer);
  persist();
  return customer;
}

// ---- Transactions ------------------------------------------------
export function getTransactions(): Transaction[] {
  return store().transactions;
}

/** The fully-processed bank state (branch floats, customer balances,
 *  flags, balancing) in one call — what every dashboard reads. */
export function getLedger(): LedgerResult {
  return processLedger(getTransactions(), getBranches(), getCustomers(), getSettings());
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pushTx(input: {
  kind: TxKind;
  branchId: string;
  toBranchId?: string | null;
  customerId?: string | null;
  collectorName?: string | null;
  amount: number;
  fee?: number;
  ownerId: string | null;
  source: Transaction["source"];
  verified?: boolean;
  note?: string | null;
  when?: Date; // historical imports carry their original date
}): Transaction {
  const s = store();
  s.txSeq += 1;
  const now = input.when ?? new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const type: TxType = input.kind === "deposit" ? "cash-in" : "cash-out";
  const t: Transaction = {
    id: `${input.when ? "HIST" : "LIVE"}-${s.txSeq}`,
    dateISO: now.toISOString().slice(0, 10),
    dateLabel: input.when ? `${MONTHS[now.getMonth()]} ${String(now.getDate()).padStart(2, "0")}` : "LIVE",
    time: `${hh}:${mm}`,
    kind: input.kind,
    type,
    branchId: input.branchId,
    toBranchId: input.toBranchId ?? null,
    customerId: input.customerId ?? null,
    collectorName: input.collectorName ?? null,
    amount: input.amount,
    fee: input.fee ?? 0,
    source: input.source,
    ownerId: input.ownerId,
    note: input.note ?? null,
    verified: input.verified ?? false,
    verifyMethod: input.verified ? "password" : null,
    createdAt: input.when ? input.when.getTime() : Date.now(),
  };
  s.transactions.push(t);
  persist();
  return t;
}

export function recordDeposit(input: {
  branchId: string;
  customerName: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
  when?: Date;
}): Transaction {
  const customer = findOrCreateCustomer(input.customerName, input.branchId);
  return pushTx({
    kind: "deposit",
    branchId: input.branchId,
    customerId: customer.id,
    amount: input.amount,
    fee: getSettings().flatFee,
    ownerId: input.ownerId,
    source: input.source ?? "app",
    verified: input.verified ?? false,
    when: input.when,
  });
}

export function recordCollection(input: {
  branchId: string;
  customerName: string;
  collectorName: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
  when?: Date;
}): Transaction {
  const customer = findOrCreateCustomer(input.customerName, input.branchId);
  return pushTx({
    kind: "collection",
    branchId: input.branchId,
    customerId: customer.id,
    collectorName: input.collectorName,
    amount: input.amount,
    ownerId: input.ownerId,
    source: input.source ?? "app",
    verified: input.verified ?? false,
    when: input.when,
  });
}

export function recordTransfer(input: {
  fromBranchId: string;
  toBranchId: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
}): Transaction {
  return pushTx({
    kind: "transfer",
    branchId: input.fromBranchId,
    toBranchId: input.toBranchId,
    amount: input.amount,
    ownerId: input.ownerId,
    source: input.source ?? "app",
    verified: input.verified ?? true,
  });
}

/** Ingestion bridge: a parsed WhatsApp message becomes a deposit (cash-in)
 *  or a collection (cash-out) at the sender's branch. */
export function addWhatsAppTransaction(input: {
  branchId: string;
  type: TxType;
  counterparty: string | null;
  amount: number;
  ownerId: string | null;
  collectorName?: string | null;
}): Transaction {
  const name = input.counterparty?.trim() || "Walk-in customer";
  if (input.type === "cash-in") {
    return recordDeposit({
      branchId: input.branchId,
      customerName: name,
      amount: input.amount,
      ownerId: input.ownerId,
      source: "whatsapp",
    });
  }
  return recordCollection({
    branchId: input.branchId,
    customerName: name,
    collectorName: input.collectorName?.trim() || name,
    amount: input.amount,
    ownerId: input.ownerId,
    source: "whatsapp",
  });
}

export function getTransaction(id: string): Transaction | undefined {
  return store().transactions.find((t) => t.id === id);
}

export function verifyTransaction(id: string, method: VerifyMethod): Transaction | null {
  const t = getTransaction(id);
  if (!t) return null;
  t.verified = true;
  t.verifyMethod = method;
  persist();
  return t;
}

// ---- WebAuthn ----------------------------------------------------
export function setChallenge(userId: string, challenge: string): void {
  store().challenges[userId] = challenge;
  persist();
}

export function getChallenge(userId: string): string | undefined {
  return store().challenges[userId];
}

export function clearChallenge(userId: string): void {
  delete store().challenges[userId];
  persist();
}

export function addCredential(userId: string, cred: StoredCredential): void {
  const u = getUserById(userId);
  if (!u) return;
  u.credentials = u.credentials.filter((c) => c.id !== cred.id);
  u.credentials.push(cred);
  persist();
}

export function updateCredentialCounter(userId: string, credId: string, counter: number): void {
  const u = getUserById(userId);
  const c = u?.credentials.find((x) => x.id === credId);
  if (c) {
    c.counter = counter;
    persist();
  }
}

export function resetStore(): void {
  g.__omni = seedState();
  persistNow(g.__omni);
}

/**
 * Start fresh for production: wipe every branch, customer and transaction
 * (all the demo/mock data) while keeping ONLY the account that asked, so the
 * owner stays signed in and can add the real branches next.
 */
export function factoryReset(keepUserId: string): void {
  const keep = getUserById(keepUserId);
  const fresh = cleanState();
  if (keep) fresh.users.push(keep);
  g.__omni = fresh;
  persistNow(fresh);
}
