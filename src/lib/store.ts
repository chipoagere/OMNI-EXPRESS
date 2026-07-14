// ============================================================
// OMNI EXPRESS — shared server store, persisted to a JSON file so
// registered accounts, passkeys, and transactions survive restarts.
// No database server required.
// ============================================================

import fs from "fs";
import path from "path";
import { seedTransactions, seedUsers } from "./seed";
import { StoredCredential, Transaction, TxType, User, VerifyMethod } from "./types";

interface OmniStore {
  users: User[];
  transactions: Transaction[];
  txSeq: number;
  userSeq: number;
  challenges: Record<string, string>; // userId -> current WebAuthn challenge
}

const DATA_FILE = path.join(process.cwd(), "omni-data.json");
const g = globalThis as unknown as { __omni?: OmniStore };

function seedState(): OmniStore {
  return {
    users: seedUsers(),
    transactions: seedTransactions(),
    txSeq: 5000,
    userSeq: 100,
    challenges: {},
  };
}

function load(): OmniStore {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as OmniStore;
      // Ensure new fields exist on older files.
      parsed.challenges ??= {};
      for (const u of parsed.users) {
        u.credentials ??= [];
        u.idVerified ??= false;
      }
      return parsed;
    }
  } catch {
    // fall through to a fresh seed
  }
  const fresh = seedState();
  persistNow(fresh);
  return fresh;
}

function persistNow(s: OmniStore): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(s, null, 2), "utf8");
  } catch {
    // best-effort; in-memory state remains authoritative for the session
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

export function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  whatsapp: string;
  nationalId: string;
}): User {
  const s = store();
  s.userSeq += 1;
  const user: User = {
    id: `usr_${s.userSeq}`,
    email: input.email.trim().toLowerCase(),
    passwordHash: input.passwordHash,
    name: input.name.trim(),
    role: "USER",
    whatsapp: input.whatsapp.trim(),
    nationalId: input.nationalId.trim(),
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

export function updateCredentialCounter(
  userId: string,
  credId: string,
  counter: number
): void {
  const u = getUserById(userId);
  const c = u?.credentials.find((x) => x.id === credId);
  if (c) {
    c.counter = counter;
    persist();
  }
}

// ---- Transactions ------------------------------------------------
export function getTransactions(): Transaction[] {
  return store().transactions;
}

export function addWhatsAppTransaction(input: {
  runner: string;
  type: TxType;
  amount: number;
  ownerId: string | null;
}): Transaction {
  const s = store();
  s.txSeq += 1;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const t: Transaction = {
    id: `LIVE-${s.txSeq}`,
    dateISO: now.toISOString().slice(0, 10),
    dateLabel: "LIVE",
    time: `${hh}:${mm}`,
    runner: input.runner,
    ownerId: input.ownerId,
    type: input.type,
    amount: input.amount,
    source: "whatsapp",
    kind: "txn",
    verified: false,
    verifyMethod: null,
    createdAt: Date.now(),
  };
  s.transactions.push(t);
  persist();
  return t;
}

export function getTransaction(id: string): Transaction | undefined {
  return store().transactions.find((t) => t.id === id);
}

export function verifyTransaction(
  id: string,
  method: VerifyMethod
): Transaction | null {
  const t = getTransaction(id);
  if (!t) return null;
  t.verified = true;
  t.verifyMethod = method;
  persist();
  return t;
}

export function resetStore(): void {
  g.__omni = seedState();
  persistNow(g.__omni);
}
