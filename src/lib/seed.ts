// ============================================================
// OMNI EXPRESS — seeded bank: 3 branches, their clerks, customers,
// and a multi-day flow (Jun 01 -> Jun 05) that exercises deposits,
// network collections (collected at a different branch, sometimes by
// a sendee), an inter-branch rescue transfer, and every flag rule.
// ============================================================

import bcrypt from "bcryptjs";
import { Branch, Customer, Transaction, TxKind, User } from "./types";
import { BRANCH_SEED, DEFAULT_SETTINGS } from "./constants";

export { HANDOFF_LABEL, RUNNERS } from "./constants";
export const DEMO_PASSWORD = "omni1234";

const FEE = DEFAULT_SETTINGS.flatFee;

// ---- Clerk accounts, one per branch ------------------------------
const CLERK: Record<string, { id: string; email: string; name: string; whatsapp: string; nationalId: string }> = {
  brn_matimbe: { id: "usr_matimbe", email: "agent@omni.express", name: "Jethro", whatsapp: "+263 77 214 5789", nationalId: "63-214578K47" },
  brn_godwin: { id: "usr_godwin", email: "godwin@omni.express", name: "Godwin Mutasa", whatsapp: "+263 77 550 1180", nationalId: "63-550118M31" },
  brn_pomona: { id: "usr_pomona", email: "pomona@omni.express", name: "Panashe Ncube", whatsapp: "+263 77 330 7742", nationalId: "63-330774N19" },
};

const clerkId = (branchId: string) => CLERK[branchId].id;

export function seedBranches(): Branch[] {
  return BRANCH_SEED.map((b) => ({
    id: b.id,
    name: b.name,
    code: b.code,
    startingCash: b.startingCash,
    cap: null, // use the global cap
    agentNumbers: [CLERK[b.id].whatsapp],
    createdAt: Date.parse("2026-06-01T06:00:00Z"),
  }));
}

export function seedUsers(): User[] {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const base = { passwordHash: hash, credentials: [], idVerified: false, createdAt: Date.parse("2026-06-01T06:00:00Z") };

  const clerks: User[] = BRANCH_SEED.map((b) => {
    const c = CLERK[b.id];
    return {
      id: c.id,
      email: c.email,
      name: c.name,
      role: "USER" as const,
      whatsapp: c.whatsapp,
      nationalId: c.nationalId,
      branchId: b.id,
      ...base,
    };
  });

  return [
    ...clerks,
    {
      id: "usr_manager",
      email: "manager@omni.express",
      name: "Rutendo Chikowore",
      role: "MANAGER",
      whatsapp: "+263 71 883 4410",
      nationalId: "08-556201Q22",
      branchId: null,
      ...base,
    },
    {
      id: "usr_exec",
      email: "exec@omni.express",
      name: "Nyasha Dube",
      role: "EXECUTIVE",
      whatsapp: "+263 78 009 1176",
      nationalId: "63-119004T05",
      branchId: null,
      ...base,
    },
  ];
}

const C = {
  tendai: "cust_tendai",
  rufaro: "cust_rufaro",
  arlene: "cust_arlene",
  winnet: "cust_winnet",
  dugmore: "cust_dugmore",
  nyarai: "cust_nyarai",
  bertha: "cust_bertha",
};

export function seedCustomers(): Customer[] {
  const at = Date.parse("2026-06-01T06:00:00Z");
  const mk = (id: string, name: string, phone: string, nationalId: string, homeBranchId: string): Customer => ({
    id,
    name,
    phone,
    nationalId,
    homeBranchId,
    createdAt: at,
  });
  return [
    mk(C.tendai, "Tendai Moyo", "+263 77 111 2200", "63-111220T88", "brn_matimbe"),
    mk(C.rufaro, "Rufaro Manyama", "+263 77 222 3311", "63-222331R14", "brn_godwin"),
    mk(C.arlene, "Arlene Bews", "+263 77 333 4422", "63-333442A26", "brn_matimbe"),
    mk(C.winnet, "Winnet Chisare", "+263 77 444 5533", "63-444553W37", "brn_pomona"),
    mk(C.dugmore, "Dugmore Katete", "+263 77 555 6644", "63-555664D48", "brn_matimbe"),
    mk(C.nyarai, "Nyarai Chitsaka", "+263 77 666 7755", "63-666775N59", "brn_godwin"),
    mk(C.bertha, "Bertha Mungazi", "+263 77 777 8866", "63-777886B60", "brn_matimbe"),
  ];
}

let seq = 0;
let clock = Date.parse("2026-06-01T06:00:00Z");

function entry(
  dateISO: string,
  dateLabel: string,
  time: string,
  kind: TxKind,
  branchId: string,
  fields: Partial<Transaction>
): Transaction {
  seq += 1;
  clock += 60_000;
  return {
    id: `OMX-${1000 + seq}`,
    dateISO,
    dateLabel,
    time,
    kind,
    type: kind === "deposit" ? "cash-in" : "cash-out",
    branchId,
    toBranchId: null,
    customerId: null,
    collectorName: null,
    amount: 0,
    fee: 0,
    source: "seed",
    ownerId: clerkId(branchId),
    note: null,
    verified: true,
    verifyMethod: "password",
    createdAt: clock,
    ...fields,
  };
}

function deposit(d: string, l: string, t: string, branchId: string, customerId: string, amount: number, verified = true): Transaction {
  return entry(d, l, t, "deposit", branchId, {
    customerId,
    amount,
    fee: FEE,
    verified,
    verifyMethod: verified ? "password" : null,
  });
}

function collection(d: string, l: string, t: string, branchId: string, customerId: string, collectorName: string, amount: number, verified = true): Transaction {
  return entry(d, l, t, "collection", branchId, {
    customerId,
    collectorName,
    amount,
    verified,
    verifyMethod: verified ? "password" : null,
  });
}

function transfer(d: string, l: string, t: string, fromBranchId: string, toBranchId: string, amount: number): Transaction {
  return entry(d, l, t, "transfer", fromBranchId, { toBranchId, amount });
}

export function seedTransactions(): Transaction[] {
  seq = 0;
  clock = Date.parse("2026-06-01T06:00:00Z");
  return [
    // ---- Jun 01 — money comes in across the branches ----
    deposit("2026-06-01", "Jun 01", "08:10", "brn_matimbe", C.tendai, 1500),
    deposit("2026-06-01", "Jun 01", "09:30", "brn_godwin", C.rufaro, 2500), // large-txn flag
    deposit("2026-06-01", "Jun 01", "11:00", "brn_matimbe", C.arlene, 900),
    deposit("2026-06-01", "Jun 01", "14:20", "brn_pomona", C.winnet, 1200),

    // ---- Jun 02 — collections, incl. a sendee at another branch ----
    collection("2026-06-02", "Jun 02", "08:40", "brn_godwin", C.tendai, "Yvonne Moyo", 1000), // deposited Matimbe, collected Godwin
    collection("2026-06-02", "Jun 02", "10:15", "brn_pomona", C.rufaro, "Rufaro Manyama", 1800),
    deposit("2026-06-02", "Jun 02", "12:50", "brn_matimbe", C.dugmore, 3000), // large-txn + over-cap flag (Matimbe -> 8,400)
    collection("2026-06-02", "Jun 02", "15:30", "brn_matimbe", C.arlene, "Arlene Bews", 800, false), // pending

    // ---- Jun 03 — a branch runs dry, rescued by a transfer ----
    collection("2026-06-03", "Jun 03", "09:00", "brn_pomona", C.dugmore, "Blessing Katete", 2200), // large + negative-float (Pomona -> -1,300)
    transfer("2026-06-03", "Jun 03", "09:45", "brn_matimbe", "brn_pomona", 2000), // rescue: Pomona -> 700
    deposit("2026-06-03", "Jun 03", "13:10", "brn_godwin", C.nyarai, 1600),
    collection("2026-06-03", "Jun 03", "16:00", "brn_godwin", C.rufaro, "Rufaro Manyama", 500),

    // ---- Jun 04 ----
    deposit("2026-06-04", "Jun 04", "08:30", "brn_matimbe", C.bertha, 2040), // large-txn flag
    deposit("2026-06-04", "Jun 04", "11:20", "brn_pomona", C.tendai, 700),
    collection("2026-06-04", "Jun 04", "14:00", "brn_matimbe", C.bertha, "Bertha Mungazi", 2000), // exactly at threshold -> NOT flagged

    // ---- Jun 05 — fresh activity still awaiting verification ----
    deposit("2026-06-05", "Jun 05", "08:15", "brn_godwin", C.winnet, 1100, false), // pending
    collection("2026-06-05", "Jun 05", "10:40", "brn_matimbe", C.tendai, "Yvonne Moyo", 1196, false), // pending
    deposit("2026-06-05", "Jun 05", "12:30", "brn_pomona", C.nyarai, 900),
  ];
}
