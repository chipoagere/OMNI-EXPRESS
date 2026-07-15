"use client";

import { useMemo } from "react";
import { toast } from "sonner";
import { ProcessedTransaction } from "@/lib/types";
import { usd } from "@/lib/format";
import { ledgerToCsv } from "@/lib/csv";
import { Badge, Button, Card } from "./ui";

function download(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function FlaggedPanel({
  rows,
  flagPhone,
}: {
  rows: ProcessedTransaction[];
  flagPhone: string;
}) {
  const flagged = useMemo(() => rows.filter((r) => r.flagged).reverse(), [rows]);

  function exportCsv() {
    download(ledgerToCsv(flagged), `omni-flagged-${new Date().toISOString().slice(0, 10)}.csv`);
    toast.success(`Exported ${flagged.length} flagged transactions`);
  }

  return (
    <Card
      title="Flagged transactions"
      action={
        <div className="flex items-center gap-2">
          <Badge tone={flagged.length ? "danger-solid" : "success"}>{flagged.length}</Badge>
          {flagged.length > 0 && (
            <Button variant="secondary" onClick={exportCsv}>
              Export CSV
            </Button>
          )}
        </div>
      }
    >
      <p className="mb-3 text-xs text-muted">
        Big or unusual transactions. Alerts are sent to{" "}
        <span className="font-medium text-fg">{flagPhone}</span>.
      </p>
      {flagged.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Nothing flagged. All clear.</p>
      ) : (
        <ul className="space-y-2">
          {flagged.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 border border-border p-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-fg">
                  {r.customerName ?? r.branchName} · {r.branchName}
                </div>
                <div className="text-xs text-danger">⚠ {r.flagReason}</div>
                <div className="tnum font-mono text-[11px] text-muted">
                  {r.id} · {r.dateLabel} {r.time}
                </div>
              </div>
              <div className="tnum shrink-0 text-sm font-semibold">{usd(r.amount)}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
