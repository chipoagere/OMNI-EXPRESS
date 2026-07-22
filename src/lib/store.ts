// ============================================================
// OMNI EXPRESS — shared server store: branches, customers, accounts,
// passkeys, settings and the ledger.
//
// Persistence lives in ./db (Postgres when DATABASE_URL is set, otherwise a
// local JSON file). Every function here is async because a serverless instance
// holds no state between requests — it reads the ledger, acts, and writes back.
//
// Reads go through snapshot(), which is memoised for the lifetime of a single
// request so a dashboard rendering six panels still costs one round trip.
//
// Writes go through mutate(), which re-reads the ledger, applies the change,
// and commits only if nobody else wrote in between — retrying if they did.
// Two clerks recording transactions on different instances at the same moment
// can therefore never overwrite each other.
// ============================================================

import { cache } from "react";
import { createBackend } from "./db";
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

const backend = createBackend<OmniStore>();

/** An empty store: no branches, no customers, no transactions. The first-run
 *  setup wizard (/setup) creates the Owner account and the real data. */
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

/** Bring a stored payload up to the current shape. Anything written by an
 *  older build gets its missing fields filled in rather than crashing. */
function migrate(parsed: Partial<OmniStore> | null): OmniStore | null {
  if (!parsed) return null;
  // Pre-bank schema (no branches / settings / customers) — start clean.
  if (!Array.isArray(parsed.branches) || !parsed.settings || !Array.isArray(parsed.customers)) {
    return null;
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

/** Read straight from the backend, seeding an empty ledger on first ever boot.
 *  Always fresh — mutate() depends on this skipping every cache. */
async function loadFresh(): Promise<{ state: OmniStore; version: number }> {
  const stored = await backend.read();
  const state = migrate(stored?.state ?? null);
  if (state) return { state, version: stored!.version };
  const fresh = cleanState();
  await backend.overwrite(fresh);
  // Re-read so we commit against the version the backend actually assigned.
  const seeded = await backend.read();
  return { state: fresh, version: seeded?.version ?? 0 };
}

/** Request-scoped read cache. React's cache() dedupes per request, so the
 *  panels of one page share a single load without ever leaking state between
 *  two users' requests the way a module-level global would. */
const snapshot = cache(async (): Promise<OmniStore> => (await loadFresh()).state);

const MAX_WRITE_ATTEMPTS = 6;

/**
 * Apply `change` to the ledger atomically.
 *
 * `change` must be safe to run more than once: on a version conflict the whole
 * function is replayed against freshly-loaded state, so it has to derive
 * everything from the state it is handed rather than from a captured snapshot.
 */
async function mutate<T>(change: (s: OmniStore) => T): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    const { state, version } = await loadFresh();
    const result = change(state);
    try {
      if (await backend.write(state, version)) return result;
    } catch (err) {
      lastError = err;
    }
    // Someone committed first. Back off briefly, then replay on their result.
    await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
  }
  throw new Error(
    "Could not save to the ledger after several attempts — the change was not applied.",
    { cause: lastError }
  );
}

const digits = (s: string) => (s || "").replace(/\D/g, "");
const slug = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// ============================================================
// Lookups against an already-loaded state. These stay synchronous so that a
// single mutate() can compose several of them inside one atomic write.
// ============================================================

function userById(s: OmniStore, id: string): User | undefined {
  return s.users.find((u) => u.id === id);
}

function branchById(s: OmniStore, id: string): Branch | undefined {
  return s.branches.find((b) => b.id === id);
}

function customerByName(s: OmniStore, name: string): Customer | undefined {
  const n = name.trim().toLowerCase();
  return s.customers.find((c) => c.name.toLowerCase() === n);
}

function findOrCreateCustomerIn(
  s: OmniStore,
  name: string,
  homeBranchId: string | null
): Customer {
  const existing = customerByName(s, name);
  if (existing) return existing;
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
  return customer;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pushTxIn(
  s: OmniStore,
  input: {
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
  }
): Transaction {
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
  return t;
}

// ============================================================
// Public API
// ============================================================

// ---- Users -------------------------------------------------------
export async function getUsers(): Promise<User[]> {
  return (await snapshot()).users;
}

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const e = email.trim().toLowerCase();
  return (await snapshot()).users.find((u) => u.email.toLowerCase() === e);
}

export async function getUserById(id: string): Promise<User | undefined> {
  return userById(await snapshot(), id);
}

export async function findUserByName(name: string): Promise<User | undefined> {
  const n = name.trim().toLowerCase();
  return (await snapshot()).users.find((u) => u.name.toLowerCase() === n);
}

/** Match an inbound WhatsApp sender number to a linked account. */
export async function findUserByPhone(phone: string): Promise<User | undefined> {
  const d = digits(phone);
  if (!d) return undefined;
  return (await snapshot()).users.find((u) => {
    const ud = digits(u.whatsapp);
    return ud && (ud === d || ud.endsWith(d) || d.endsWith(ud));
  });
}

export async function userCount(): Promise<number> {
  return (await snapshot()).users.length;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  whatsapp: string;
  nationalId: string;
  branchId?: string | null;
  role?: User["role"];
}): Promise<User> {
  return mutate((s) => {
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
    return user;
  });
}

export async function setIdVerified(userId: string, value: boolean): Promise<void> {
  await mutate((s) => {
    const u = userById(s, userId);
    if (u) u.idVerified = value;
  });
}

/** Link (or unlink) the branch a clerk account runs. */
export async function setUserBranch(userId: string, branchId: string | null): Promise<User | null> {
  return mutate((s) => {
    const u = userById(s, userId);
    if (!u) return null;
    u.branchId = branchId;
    return u;
  });
}

// ---- Branches ----------------------------------------------------
export async function getBranches(): Promise<Branch[]> {
  return (await snapshot()).branches;
}

export async function getBranchById(id: string): Promise<Branch | undefined> {
  return branchById(await snapshot(), id);
}

/** Match a branch by its name or code from free text (e.g. the branch named
 *  at the start of a WhatsApp message). Case- and punctuation-insensitive. */
export async function findBranchByName(name: string): Promise<Branch | undefined> {
  const q = slug(name);
  if (!q) return undefined;
  return (await snapshot()).branches.find((b) => {
    const n = slug(b.name);
    const c = slug(b.code);
    return n === q || c === q || (n.length >= 3 && (q.startsWith(n) || n.startsWith(q)));
  });
}

/** Match a branch by one of its registered agent WhatsApp numbers. */
export async function findBranchByAgentNumber(phone: string): Promise<Branch | undefined> {
  const d = digits(phone);
  if (!d) return undefined;
  return (await snapshot()).branches.find((b) =>
    (b.agentNumbers ?? []).some((n) => {
      const nd = digits(n);
      return nd && (nd === d || nd.endsWith(d) || d.endsWith(nd));
    })
  );
}

export async function createBranch(input: {
  name: string;
  code?: string;
  startingCash?: number;
  agentNumbers?: string[];
}): Promise<Branch> {
  return mutate((s) => {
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
    return branch;
  });
}

export async function updateBranch(
  id: string,
  patch: Partial<Pick<Branch, "name" | "code" | "startingCash" | "cap" | "agentNumbers">>
): Promise<Branch | null> {
  return mutate((s) => {
    const b = branchById(s, id);
    if (!b) return null;
    if (patch.name !== undefined) b.name = patch.name.trim();
    if (patch.code !== undefined) b.code = patch.code.trim().toUpperCase();
    if (patch.startingCash !== undefined) b.startingCash = Number(patch.startingCash) || 0;
    if (patch.cap !== undefined) b.cap = patch.cap;
    if (patch.agentNumbers !== undefined) {
      b.agentNumbers = patch.agentNumbers.map((n) => n.trim()).filter(Boolean);
    }
    return b;
  });
}

/** Delete a branch — only when nothing in the ledger references it. */
export async function deleteBranch(id: string): Promise<{ ok: boolean; error?: string }> {
  return mutate((s) => {
    const used = s.transactions.some((t) => t.branchId === id || t.toBranchId === id);
    if (used) return { ok: false, error: "This branch has transactions and cannot be deleted." };
    const before = s.branches.length;
    s.branches = s.branches.filter((b) => b.id !== id);
    if (s.branches.length === before) return { ok: false, error: "Branch not found." };
    for (const u of s.users) if (u.branchId === id) u.branchId = null;
    return { ok: true };
  });
}

// ---- Settings ----------------------------------------------------
export async function getSettings(): Promise<Settings> {
  return (await snapshot()).settings;
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return mutate((s) => {
    s.settings = { ...s.settings, ...patch };
    return s.settings;
  });
}

// ---- Customers ---------------------------------------------------
export async function getCustomers(): Promise<Customer[]> {
  return (await snapshot()).customers;
}

export async function getCustomerById(id: string): Promise<Customer | undefined> {
  return (await snapshot()).customers.find((c) => c.id === id);
}

export async function findCustomerByName(name: string): Promise<Customer | undefined> {
  return customerByName(await snapshot(), name);
}

export async function findOrCreateCustomer(
  name: string,
  homeBranchId: string | null
): Promise<Customer> {
  return mutate((s) => findOrCreateCustomerIn(s, name, homeBranchId));
}

// ---- Transactions ------------------------------------------------
export async function getTransactions(): Promise<Transaction[]> {
  return (await snapshot()).transactions;
}

/** The fully-processed bank state (branch floats, customer balances,
 *  flags, balancing) in one call — what every dashboard reads. */
export async function getLedger(): Promise<LedgerResult> {
  const s = await snapshot();
  return processLedger(s.transactions, s.branches, s.customers, s.settings);
}

export async function recordDeposit(input: {
  branchId: string;
  customerName: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
  when?: Date;
}): Promise<Transaction> {
  // Customer creation and the transaction commit together: a deposit can never
  // land without its customer, and a retry can never duplicate one.
  return mutate((s) => {
    const customer = findOrCreateCustomerIn(s, input.customerName, input.branchId);
    return pushTxIn(s, {
      kind: "deposit",
      branchId: input.branchId,
      customerId: customer.id,
      amount: input.amount,
      fee: s.settings.flatFee,
      ownerId: input.ownerId,
      source: input.source ?? "app",
      verified: input.verified ?? false,
      when: input.when,
    });
  });
}

export async function recordCollection(input: {
  branchId: string;
  customerName: string;
  collectorName: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
  when?: Date;
}): Promise<Transaction> {
  return mutate((s) => {
    const customer = findOrCreateCustomerIn(s, input.customerName, input.branchId);
    return pushTxIn(s, {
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
  });
}

export async function recordTransfer(input: {
  fromBranchId: string;
  toBranchId: string;
  amount: number;
  ownerId: string | null;
  source?: Transaction["source"];
  verified?: boolean;
}): Promise<Transaction> {
  return mutate((s) =>
    pushTxIn(s, {
      kind: "transfer",
      branchId: input.fromBranchId,
      toBranchId: input.toBranchId,
      amount: input.amount,
      ownerId: input.ownerId,
      source: input.source ?? "app",
      verified: input.verified ?? true,
    })
  );
}

// ---- Funds-checked payouts ---------------------------------------
//
// A payout must not be able to overdraw. Checking the balance in the route and
// then writing in a second step is a race: two clerks paying the same customer
// at the same moment would both read the old balance and both be allowed.
// These run the check and the write inside one atomic mutation instead, so the
// second one sees the first one's transaction and is refused.

export type PayoutRefusal =
  | { ok: false; reason: "no-account" }
  | { ok: false; reason: "insufficient"; available: number };

export async function recordCollectionChecked(input: {
  branchId: string;
  customerName: string;
  collectorName: string;
  amount: number;
  ownerId: string | null;
}): Promise<{ ok: true; tx: Transaction; remaining: number } | PayoutRefusal> {
  return mutate((s) => {
    const customer = customerByName(s, input.customerName);
    if (!customer) return { ok: false as const, reason: "no-account" as const };

    const ledger = processLedger(s.transactions, s.branches, s.customers, s.settings);
    const available = ledger.customers.find((c) => c.customer.id === customer.id)?.balance ?? 0;
    if (input.amount > available) {
      return { ok: false as const, reason: "insufficient" as const, available };
    }

    const tx = pushTxIn(s, {
      kind: "collection",
      branchId: input.branchId,
      customerId: customer.id,
      collectorName: input.collectorName,
      amount: input.amount,
      ownerId: input.ownerId,
      source: "app",
      verified: false, // the collector's identity is confirmed in the queue
    });
    return { ok: true as const, tx, remaining: available - input.amount };
  });
}

export async function recordTransferChecked(input: {
  fromBranchId: string;
  toBranchId: string;
  amount: number;
  ownerId: string | null;
}): Promise<
  { ok: true; tx: Transaction } | { ok: false; reason: "insufficient"; available: number }
> {
  return mutate((s) => {
    const ledger = processLedger(s.transactions, s.branches, s.customers, s.settings);
    const held = ledger.branches.find((b) => b.branch.id === input.fromBranchId)?.float ?? 0;
    if (input.amount > held) {
      return { ok: false as const, reason: "insufficient" as const, available: held };
    }
    const tx = pushTxIn(s, {
      kind: "transfer",
      branchId: input.fromBranchId,
      toBranchId: input.toBranchId,
      amount: input.amount,
      ownerId: input.ownerId,
      source: "app",
      verified: true,
    });
    return { ok: true as const, tx };
  });
}

/** Ingestion bridge: a parsed WhatsApp message becomes a deposit (cash-in)
 *  or a collection (cash-out) at the sender's branch. */
export async function addWhatsAppTransaction(input: {
  branchId: string;
  type: TxType;
  counterparty: string | null;
  amount: number;
  ownerId: string | null;
  collectorName?: string | null;
}): Promise<Transaction> {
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

/** Bulk history import. Every row is written in a single commit — a 2,000-line
 *  import is one round trip rather than 2,000, and it is all-or-nothing, so a
 *  failure part-way through cannot leave a half-imported ledger. */
export async function importTransactions(
  entries: Array<{
    kind: "deposit" | "collection";
    branchId: string;
    customerName: string;
    collectorName?: string | null;
    amount: number;
    when?: Date;
  }>,
  ownerId: string | null
): Promise<number> {
  if (!entries.length) return 0;
  return mutate((s) => {
    for (const e of entries) {
      const customer = findOrCreateCustomerIn(s, e.customerName, e.branchId);
      pushTxIn(s, {
        kind: e.kind,
        branchId: e.branchId,
        customerId: customer.id,
        collectorName:
          e.kind === "collection" ? e.collectorName || e.customerName : null,
        amount: e.amount,
        fee: e.kind === "deposit" ? s.settings.flatFee : 0,
        ownerId,
        source: "import",
        verified: true, // historical records already happened
        when: e.when,
      });
    }
    return entries.length;
  });
}

export async function getTransaction(id: string): Promise<Transaction | undefined> {
  return (await snapshot()).transactions.find((t) => t.id === id);
}

export async function verifyTransaction(
  id: string,
  method: VerifyMethod
): Promise<Transaction | null> {
  return mutate((s) => {
    const t = s.transactions.find((x) => x.id === id);
    if (!t) return null;
    t.verified = true;
    t.verifyMethod = method;
    return t;
  });
}

// ---- WebAuthn ----------------------------------------------------
export async function setChallenge(userId: string, challenge: string): Promise<void> {
  await mutate((s) => {
    s.challenges[userId] = challenge;
  });
}

export async function getChallenge(userId: string): Promise<string | undefined> {
  // Deliberately uncached: the challenge is written by the immediately
  // preceding request, which may have been served by another instance.
  const { state } = await loadFresh();
  return state.challenges[userId];
}

export async function clearChallenge(userId: string): Promise<void> {
  await mutate((s) => {
    delete s.challenges[userId];
  });
}

export async function addCredential(userId: string, cred: StoredCredential): Promise<void> {
  await mutate((s) => {
    const u = userById(s, userId);
    if (!u) return;
    u.credentials = u.credentials.filter((c) => c.id !== cred.id);
    u.credentials.push(cred);
  });
}

export async function updateCredentialCounter(
  userId: string,
  credId: string,
  counter: number
): Promise<void> {
  await mutate((s) => {
    const c = userById(s, userId)?.credentials.find((x) => x.id === credId);
    if (c) c.counter = counter;
  });
}

export async function resetStore(): Promise<void> {
  await backend.overwrite(cleanState());
}

/**
 * Start fresh for production: wipe every branch, customer and transaction
 * while keeping ONLY the account that asked, so the owner stays signed in and
 * can add the real branches next.
 */
export async function factoryReset(keepUserId: string): Promise<void> {
  await mutate((s) => {
    const keep = userById(s, keepUserId);
    const fresh = cleanState();
    if (keep) fresh.users.push(keep);
    // Replace the contents in place so the commit stays version-checked.
    Object.assign(s, fresh);
  });
}
