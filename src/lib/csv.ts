// ============================================================
// OMNI EXPRESS — CSV export (RFC 4180).
// ============================================================

import { ProcessedTransaction } from "./types";
import { HANDOFF_LABEL } from "./constants";

export function csvCell(value: unknown): string {
  const str =
    value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  return lines.join("\r\n");
}

const LEDGER_HEADERS = [
  "Entry ID",
  "Date",
  "Time",
  "Runner / Node",
  "Owner Account",
  "Type",
  "Amount",
  "Running Float",
  "Status",
  "Source",
  "Verified By",
  "AI Flag Reason",
];

function ledgerRow(r: ProcessedTransaction): (string | number)[] {
  const typeLabel =
    r.kind === "handoff"
      ? "HAND-OFF"
      : r.type === "cash-in"
        ? "CASH-IN"
        : "CASH-OUT";
  return [
    r.id,
    r.dateLabel,
    r.time,
    r.kind === "handoff" ? HANDOFF_LABEL : r.runner,
    r.ownerId ?? "—",
    typeLabel,
    r.amount,
    r.runningBalance,
    r.status,
    r.source.toUpperCase(),
    r.verifyMethod ?? "",
    r.flagReason ?? "",
  ];
}

export function ledgerToCsv(rows: ProcessedTransaction[]): string {
  return toCsv(LEDGER_HEADERS, rows.map(ledgerRow));
}

/** Excel-compatible HTML workbook (.xls) — opens directly in Excel / Sheets. */
export function ledgerToXlsHtml(rows: ProcessedTransaction[]): string {
  const esc = (s: unknown) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const head = LEDGER_HEADERS.map((h) => `<th>${esc(h)}</th>`).join("");
  const body = rows
    .map((r) => `<tr>${ledgerRow(r).map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
    .join("");
  return (
    `<html xmlns:o="urn:schemas-microsoft-com:office:office" ` +
    `xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/>` +
    `<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>` +
    `<x:Name>OMNI Ledger</x:Name><x:WorksheetOptions><x:DisplayGridlines/>` +
    `</x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->` +
    `</head><body><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
  );
}
