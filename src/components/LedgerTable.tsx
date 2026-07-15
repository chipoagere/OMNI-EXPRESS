"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProcessedTransaction } from "@/lib/types";
import { signedUsd, usd } from "@/lib/format";
import { ledgerToCsv, ledgerToXlsHtml } from "@/lib/csv";
import { Button, Input, Select, StatusBadge, TypeBadge } from "./ui";

interface Filters {
  search: string;
  runner: string;
  date: string;
  status: string;
}

const EMPTY: Filters = { search: "", runner: "all", date: "all", status: "all" };

export default function LedgerTable({
  rows,
  title = "OMNI EXPRESS Ledger",
  subtitle,
}: {
  rows: ProcessedTransaction[];
  title?: string;
  subtitle?: string;
}) {
  const [f, setF] = useState<Filters>(EMPTY);

  const runners = useMemo(() => {
    const s: string[] = [];
    for (const r of rows) if (!s.includes(r.runner)) s.push(r.runner);
    return s.sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const dates = useMemo(() => {
    const s: string[] = [];
    for (const r of rows) if (!s.includes(r.dateLabel)) s.push(r.dateLabel);
    return s;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = f.search.trim().toLowerCase();
    return rows.filter((r) => {
      if (f.runner !== "all" && r.runner !== f.runner) return false;
      if (f.date !== "all" && r.dateLabel !== f.date) return false;
      if (f.status !== "all" && r.status !== f.status) return false;
      if (
        q &&
        !r.runner.toLowerCase().includes(q) &&
        !(r.counterparty ?? "").toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [rows, f]);

  const dirty =
    f.search.trim() !== "" || f.runner !== "all" || f.date !== "all" || f.status !== "all";

  function download(content: string, mime: string, ext: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `omni-express-ledger-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} entries to ${ext.toUpperCase()}`);
  }

  function exportCsv() {
    download(ledgerToCsv(filtered), "text/csv;charset=utf-8;", "csv");
  }

  function exportExcel() {
    download(ledgerToXlsHtml(filtered), "application/vnd.ms-excel;charset=utf-8;", "xls");
  }

  return (
    <section className="rounded-none border border-border bg-surface shadow-sm">
      {/* Header + filter bar */}
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            <span className="tnum text-xs text-muted">
              {filtered.length} / {rows.length} entries
            </span>
            <Button variant="secondary" onClick={exportExcel}>
              Excel
            </Button>
            <Button variant="primary" onClick={exportCsv}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
              Export CSV
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Search branch, customer or ID…"
            value={f.search}
            onChange={(e) => setF({ ...f, search: e.target.value })}
            className="max-w-[210px]"
          />
          <Select
            value={f.runner}
            onChange={(e) => setF({ ...f, runner: e.target.value })}
            className="max-w-[170px]"
            aria-label="Filter by branch"
          >
            <option value="all">All branches</option>
            {runners.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
          <Select
            value={f.date}
            onChange={(e) => setF({ ...f, date: e.target.value })}
            className="max-w-[150px]"
            aria-label="Filter by date"
          >
            <option value="all">All dates</option>
            {dates.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select
            value={f.status}
            onChange={(e) => setF({ ...f, status: e.target.value })}
            className="max-w-[150px]"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Verified">Verified</option>
            <option value="Flagged">Flagged</option>
          </Select>
          {dirty && (
            <Button variant="ghost" onClick={() => setF(EMPTY)}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Ledger */}
      <div className="ledger-scroll">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="px-4 py-2.5 font-semibold">Date</th>
              <th className="px-4 py-2.5 font-semibold">Branch</th>
              <th className="px-4 py-2.5 font-semibold">Customer</th>
              <th className="px-4 py-2.5 font-semibold">Type</th>
              <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
              <th className="px-4 py-2.5 text-right font-semibold">Running Float</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">AI Signal</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                  No entries match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const isTransfer = r.kind === "transfer";
                const isIn = r.kind === "deposit";
                const rowClass = isTransfer
                  ? "row-handoff"
                  : r.status === "Flagged"
                    ? "row-flagged"
                    : r.status === "Pending"
                      ? "row-pending"
                      : "";
                return (
                  <tr
                    key={r.id}
                    className={`border-b border-border/70 align-middle ${rowClass}`}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <div className="font-medium">{r.dateLabel}</div>
                      <div className="tnum text-xs text-muted">{r.time}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      {isTransfer ? (
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                          {r.runner}
                        </span>
                      ) : (
                        <div>
                          <div className="font-medium text-fg">{r.runner}</div>
                          <div className="tnum font-mono text-xs text-muted">{r.id}</div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {isTransfer ? (
                        <span className="text-muted">—</span>
                      ) : r.counterparty ? (
                        <span className="text-fg">{r.counterparty}</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <TypeBadge type={r.type} kind={r.kind} />
                    </td>
                    <td className="tnum whitespace-nowrap px-4 py-2.5 text-right font-semibold">
                      {isTransfer ? (
                        <span className="text-muted">{usd(r.amount)}</span>
                      ) : (
                        <span className={isIn ? "text-success" : "text-danger"}>
                          {signedUsd(r.amount, r.type)}
                        </span>
                      )}
                    </td>
                    <td
                      className={`tnum whitespace-nowrap px-4 py-2.5 text-right ${
                        r.runningBalance < 0 ? "font-semibold text-danger" : "text-fg"
                      }`}
                    >
                      {usd(r.runningBalance)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-2.5">
                      {r.flagReason ? (
                        <span className="text-xs font-medium text-danger">⚠ {r.flagReason}</span>
                      ) : isTransfer ? (
                        <span className="text-xs text-muted">Cash moved between branches</span>
                      ) : (
                        <span className="text-xs text-muted">Nominal</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
