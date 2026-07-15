"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CustomerSummary } from "@/lib/types";
import { usd } from "@/lib/format";
import { toCsv } from "@/lib/csv";
import { Badge, Button, Card, Input } from "./ui";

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

export default function CustomersPanel({ customers }: { customers: CustomerSummary[] }) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? customers.filter((c) => c.customer.name.toLowerCase().includes(s)) : customers;
  }, [customers, q]);

  function exportCsv() {
    const rows = filtered.map((c) => [
      c.customer.name,
      c.customer.phone || "—",
      c.balance,
      c.deposited,
      c.collected,
      c.lastActivityISO ?? "—",
    ]);
    download(
      toCsv(["Customer", "Phone", "Available balance", "Deposited", "Collected", "Last activity"], rows),
      `omni-customers-${new Date().toISOString().slice(0, 10)}.csv`
    );
    toast.success(`Exported ${filtered.length} customers`);
  }

  return (
    <Card
      title="Customer accounts"
      action={
        <Button variant="secondary" onClick={exportCsv}>
          Export CSV
        </Button>
      }
    >
      <Input
        placeholder="Search a customer…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="mb-3 max-w-[260px]"
      />
      <div className="ledger-scroll">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="px-3 py-2 font-semibold">Customer</th>
              <th className="px-3 py-2 text-right font-semibold">Available</th>
              <th className="px-3 py-2 text-right font-semibold">Deposited</th>
              <th className="px-3 py-2 text-right font-semibold">Collected</th>
              <th className="px-3 py-2 font-semibold">Last seen</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-muted">
                  No customers match.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.customer.id} className="border-b border-border/70">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-fg">{c.customer.name}</span>
                      {c.overdrawn && <Badge tone="danger-solid">Overdrawn</Badge>}
                    </div>
                  </td>
                  <td className="tnum px-3 py-2 text-right font-semibold">{usd(c.balance)}</td>
                  <td className="tnum px-3 py-2 text-right text-muted">{usd(c.deposited)}</td>
                  <td className="tnum px-3 py-2 text-right text-muted">{usd(c.collected)}</td>
                  <td className="px-3 py-2 text-muted">{c.lastActivityISO ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
