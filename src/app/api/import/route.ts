import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { guessParties, heuristicInterpret, interpretMessage } from "@/lib/ai";
import { llmConfigured } from "@/lib/llm";
import {
  findBranchByName,
  getBranches,
  recordCollection,
  recordDeposit,
} from "@/lib/store";
import type { Branch } from "@/lib/types";

// ============================================================
// Bulk import of previous records. Paste old WhatsApp exports, notebook
// lines or a spreadsheet CSV; each line becomes a deposit/collection.
// Deterministic parsing runs first (free, instant); the AI reads only the
// lines the deterministic pass could not. Preview first, then commit.
// ============================================================

interface ImportRow {
  line: string;
  ok: boolean;
  error?: string;
  kind?: "deposit" | "collection";
  branchId?: string;
  branchName?: string;
  customer?: string;
  collector?: string | null;
  amount?: number;
  dateISO?: string | null;
  source: "csv" | "text" | "ai";
}

// ---- dates: pull "2026-06-01" or "01/06/2026" out of a line first, so the
// date's digits are never mistaken for the amount.
const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
const DMY_DATE = /\b(\d{1,2})[/](\d{1,2})[/](\d{2,4})\b/;

function extractDate(line: string): { rest: string; dateISO: string | null } {
  let m = line.match(ISO_DATE);
  if (m) {
    return { rest: line.replace(m[0], " "), dateISO: m[0] };
  }
  m = line.match(DMY_DATE);
  if (m) {
    const [, d, mo, yRaw] = m;
    const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
    const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    if (!Number.isNaN(Date.parse(iso))) {
      return { rest: line.replace(m[0], " "), dateISO: iso };
    }
  }
  return { rest: line, dateISO: null };
}

// ---- minimal RFC-4180-ish CSV line splitter (handles quoted commas).
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

/** Detects a header row and returns a column map, or null if not a CSV table. */
function csvHeaderMap(firstLine: string): Record<string, number> | null {
  const cols = splitCsvLine(firstLine).map((c) => c.toLowerCase());
  if (cols.length < 3) return null;
  const find = (...names: string[]) => cols.findIndex((c) => names.some((n) => c.includes(n)));
  const amount = find("amount", "amt", "value");
  const type = find("type", "kind", "direction");
  const customer = find("customer", "name", "depositor", "client");
  if (amount === -1 || customer === -1) return null;
  return {
    amount,
    type,
    customer,
    branch: find("branch", "location"),
    collector: find("collect", "picked", "runner"),
    date: find("date", "day"),
  };
}

function branchFromCell(cell: string | undefined, fallback: Branch | undefined): Branch | undefined {
  if (cell) {
    const b = findBranchByName(cell);
    if (b) return b;
  }
  return fallback;
}

function parseCsvRow(
  line: string,
  map: Record<string, number>,
  fallbackBranch: Branch | undefined
): ImportRow {
  const cells = splitCsvLine(line);
  const cell = (i: number) => (i >= 0 && i < cells.length ? cells[i] : "");
  const amount = Number(String(cell(map.amount)).replace(/[$,\s]/g, ""));
  const customer = cell(map.customer);
  if (!Number.isFinite(amount) || amount <= 0 || !customer) {
    return { line, ok: false, error: "Missing a valid amount or customer name.", source: "csv" };
  }
  const typeRaw = cell(map.type).toLowerCase();
  const kind: "deposit" | "collection" =
    /collect|out|withdraw|payout|paid/.test(typeRaw) ? "collection" : "deposit";
  const branch = branchFromCell(cell(map.branch), fallbackBranch);
  if (!branch) {
    return { line, ok: false, error: "No branch named and no default branch chosen.", source: "csv" };
  }
  const dateCell = cell(map.date);
  const { dateISO } = dateCell ? extractDate(dateCell) : { dateISO: null };
  return {
    line,
    ok: true,
    kind,
    branchId: branch.id,
    branchName: branch.name,
    customer,
    collector: cell(map.collector) || null,
    amount,
    dateISO,
    source: "csv",
  };
}

async function parseFreeLine(
  line: string,
  fallbackBranch: Branch | undefined,
  allowAi: boolean
): Promise<ImportRow> {
  const { rest, dateISO } = extractDate(line);

  // Deterministic first: branch word + ledger grammar/keywords.
  const lead = rest.trim().split(/\s+/)[0];
  let branch = lead ? findBranchByName(lead) : undefined;
  let parsed = heuristicInterpret(rest);
  let via: ImportRow["source"] = "text";

  // AI only for lines the deterministic pass could not read.
  if (!parsed.ok && allowAi) {
    parsed = await interpretMessage(rest);
    if (parsed.ok && parsed.branch) branch = findBranchByName(parsed.branch) ?? branch;
    via = "ai";
  }
  if (!parsed.ok) {
    return { line, ok: false, error: parsed.error ?? "Could not read this line.", source: via };
  }

  branch = branch ?? fallbackBranch;
  if (!branch) {
    return { line, ok: false, error: "No branch named and no default branch chosen.", source: via };
  }

  const guessed = guessParties(rest, branch.name, parsed.type);
  const useAi = parsed.source === "openrouter";
  const customer =
    (useAi ? parsed.counterparty?.trim() : "") || guessed.customer || "Walk-in customer";
  const collector =
    parsed.type === "cash-out"
      ? (useAi ? parsed.collector?.trim() : "") || guessed.collector || null
      : null;

  return {
    line,
    ok: true,
    kind: parsed.type === "cash-in" ? "deposit" : "collection",
    branchId: branch.id,
    branchName: branch.name,
    customer,
    collector,
    amount: parsed.amount!,
    dateISO,
    source: via,
  };
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") {
    return NextResponse.json({ error: "Only a manager or the owner can import records." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const text = String(body.text ?? "");
  const commit = body.commit === true;
  const chosen = String(body.defaultBranchId ?? "");
  const fallbackBranch = getBranches().find((b) => b.id === chosen);

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) {
    return NextResponse.json({ error: "Nothing to import — paste some lines first." }, { status: 400 });
  }
  if (lines.length > 2000) {
    return NextResponse.json({ error: "Too many lines at once — import in batches of 2,000." }, { status: 400 });
  }

  // CSV with headers, or free text line by line.
  const map = csvHeaderMap(lines[0]);
  const rows: ImportRow[] = [];
  if (map) {
    for (const line of lines.slice(1)) rows.push(parseCsvRow(line, map, fallbackBranch));
  } else {
    const allowAi = llmConfigured();
    for (const line of lines) rows.push(await parseFreeLine(line, fallbackBranch, allowAi));
  }

  const good = rows.filter((r) => r.ok);

  if (!commit) {
    return NextResponse.json({
      ok: true,
      preview: rows,
      readable: good.length,
      unreadable: rows.length - good.length,
    });
  }

  // Commit: historical records arrive already-verified (they happened).
  let imported = 0;
  for (const r of good) {
    const when = r.dateISO ? new Date(`${r.dateISO}T12:00:00`) : undefined;
    if (r.kind === "deposit") {
      recordDeposit({
        branchId: r.branchId!,
        customerName: r.customer!,
        amount: r.amount!,
        ownerId: user.id,
        source: "import",
        verified: true,
        when,
      });
    } else {
      recordCollection({
        branchId: r.branchId!,
        customerName: r.customer!,
        collectorName: r.collector || r.customer!,
        amount: r.amount!,
        ownerId: user.id,
        source: "import",
        verified: true,
        when,
      });
    }
    imported += 1;
  }

  return NextResponse.json({ ok: true, imported, skipped: rows.length - imported });
}
