// ============================================================
// OMNI EXPRESS — "THE MATIMBE BATCH" + seeded role accounts.
// Multi-day liquidity flow (Jun 01 -> Jun 05). Each day ends with an
// automated GODWN hand-off that transfers the remaining float to $0.
// ============================================================

import bcrypt from "bcryptjs";
import { Transaction, User } from "./types";
import { HANDOFF_LABEL } from "./constants";

export { HANDOFF_LABEL, RUNNERS } from "./constants";
export const DEMO_PASSWORD = "omni1234";

const JETHRO_ID = "usr_jethro";

export function seedUsers(): User[] {
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  const base = { credentials: [], idVerified: false, createdAt: Date.parse("2026-06-01T06:00:00Z") };
  return [
    {
      id: JETHRO_ID,
      email: "agent@omni.express",
      passwordHash: hash,
      name: "Jethro",
      role: "USER",
      whatsapp: "+263 77 214 5789",
      nationalId: "63-214578K47",
      ...base,
    },
    {
      id: "usr_manager",
      email: "manager@omni.express",
      passwordHash: hash,
      name: "Rutendo Chikowore",
      role: "MANAGER",
      whatsapp: "+263 71 883 4410",
      nationalId: "08-556201Q22",
      ...base,
    },
    {
      id: "usr_exec",
      email: "exec@omni.express",
      passwordHash: hash,
      name: "Nyasha Dube",
      role: "EXECUTIVE",
      whatsapp: "+263 78 009 1176",
      nationalId: "63-119004T05",
      ...base,
    },
  ];
}

let seq = 0;
let clock = Date.parse("2026-06-01T06:00:00Z");

function tx(
  dateISO: string,
  dateLabel: string,
  time: string,
  runner: string,
  type: "cash-in" | "cash-out",
  amount: number,
  verified: boolean
): Transaction {
  seq += 1;
  clock += 60_000;
  return {
    id: `OMX-${1000 + seq}`,
    dateISO,
    dateLabel,
    time,
    runner,
    ownerId: runner === "Jethro" ? JETHRO_ID : null,
    type,
    amount,
    source: "seed",
    kind: "txn",
    verified,
    verifyMethod: verified ? "password" : null,
    createdAt: clock,
  };
}

function handoff(dateISO: string, dateLabel: string): Transaction {
  seq += 1;
  clock += 60_000;
  return {
    id: `OMX-${1000 + seq}`,
    dateISO,
    dateLabel,
    time: "23:59",
    runner: HANDOFF_LABEL,
    ownerId: null,
    type: "cash-out",
    amount: 0, // recomputed by the engine to the exact remaining balance
    source: "seed",
    kind: "handoff",
    verified: true,
    verifyMethod: null,
    createdAt: clock,
  };
}

export function seedTransactions(): Transaction[] {
  seq = 0;
  clock = Date.parse("2026-06-01T06:00:00Z");
  return [
    // ---- Jun 01 ----
    tx("2026-06-01", "Jun 01", "08:12", "Jethro", "cash-in", 8000, true),
    tx("2026-06-01", "Jun 01", "09:40", "Longchen", "cash-out", 2700, true),
    tx("2026-06-01", "Jun 01", "11:05", "JM", "cash-in", 1500, true),
    tx("2026-06-01", "Jun 01", "13:22", "Pomona", "cash-out", 1200, true),
    tx("2026-06-01", "Jun 01", "15:48", "Arlene Bews", "cash-in", 900, true),
    handoff("2026-06-01", "Jun 01"),

    // ---- Jun 02 ----
    tx("2026-06-02", "Jun 02", "08:05", "Jethro", "cash-in", 5000, true),
    tx("2026-06-02", "Jun 02", "10:18", "Winnet Chisare", "cash-out", 1800, true),
    tx("2026-06-02", "Jun 02", "12:30", "JM", "cash-out", 950, true),
    tx("2026-06-02", "Jun 02", "14:10", "Pomona", "cash-in", 2100, true),
    tx("2026-06-02", "Jun 02", "16:55", "Longchen", "cash-out", 1500, true),
    handoff("2026-06-02", "Jun 02"),

    // ---- Jun 03 ----
    tx("2026-06-03", "Jun 03", "08:30", "Arlene Bews", "cash-in", 3400, true),
    tx("2026-06-03", "Jun 03", "10:44", "JM", "cash-in", 2600, true),
    tx("2026-06-03", "Jun 03", "12:15", "Pomona", "cash-out", 1750, true),
    tx("2026-06-03", "Jun 03", "15:02", "Winnet Chisare", "cash-out", 2000, true),
    tx("2026-06-03", "Jun 03", "17:20", "Longchen", "cash-in", 1300, true),
    handoff("2026-06-03", "Jun 03"),

    // ---- Jun 04 — the critical negative-float sequence ----
    tx("2026-06-04", "Jun 04", "08:20", "Jethro", "cash-in", 2000, true),
    tx("2026-06-04", "Jun 04", "09:55", "Pomona", "cash-in", 1596, true),
    tx("2026-06-04", "Jun 04", "11:40", "Tatenda Ndlovhu", "cash-out", 3321, true),
    // Plunges the float to -$1,101 -> engine auto-flags Negative Float Risk.
    tx("2026-06-04", "Jun 04", "12:05", "Eria Makondo", "cash-out", 1376, false),
    // Jethro injects $1,700 to rescue the float.
    tx("2026-06-04", "Jun 04", "12:35", "Jethro", "cash-in", 1700, true),
    handoff("2026-06-04", "Jun 04"),

    // ---- Jun 05 ----
    // Jethro's opening float is still awaiting his verification (pending).
    tx("2026-06-05", "Jun 05", "08:10", "Jethro", "cash-in", 4200, false),
    tx("2026-06-05", "Jun 05", "10:25", "Longchen", "cash-out", 1900, true),
    tx("2026-06-05", "Jun 05", "12:48", "JM", "cash-in", 1750, true),
    tx("2026-06-05", "Jun 05", "14:33", "Arlene Bews", "cash-out", 2200, true),
    tx("2026-06-05", "Jun 05", "16:12", "Winnet Chisare", "cash-in", 1100, false),
    handoff("2026-06-05", "Jun 05"),
  ];
}
