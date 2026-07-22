import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { usd } from "@/lib/format";
import { Logo } from "@/components/Logo";
import PrintButton from "@/components/PrintButton";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const { rows } = await getLedger();
  const tx = rows.find((r) => r.id === id && r.kind === "deposit");

  if (!tx) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16 text-center">
        <p className="text-sm text-muted">No deposit receipt found for {id}.</p>
        <Link href="/agent" className="mt-3 inline-block text-sm text-accent underline">
          Back to my branch
        </Link>
      </div>
    );
  }

  const lines: [string, string][] = [
    ["Receipt number", tx.id],
    ["Date", `${tx.dateLabel} ${tx.time}`],
    ["Branch", tx.branchName],
    ["Customer", tx.customerName ?? "—"],
    ["Amount received", usd(tx.amount)],
    ["Service fee", usd(tx.fee)],
    ["Credited to account", usd(tx.net)],
  ];

  return (
    <div className="mx-auto max-w-xl px-6 py-10">
      <div className="mb-4 flex items-center justify-between no-print">
        <Link href="/agent" className="text-sm text-muted hover:text-fg">
          ← Back
        </Link>
        <PrintButton label="Print / Save as PDF" />
      </div>

      <div className="print-sheet border border-border bg-surface p-8 shadow-sm">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <Logo className="h-8 w-8 text-fg" />
            <div>
              <div className="text-sm font-bold tracking-[0.12em] text-fg">OMNI EXPRESS</div>
              <div className="text-xs text-muted">Deposit receipt</div>
            </div>
          </div>
          <div className="text-right text-xs text-muted">
            <div className="font-mono">{tx.id}</div>
            <div>{tx.dateLabel}</div>
          </div>
        </div>

        <dl className="mt-6 space-y-2 text-sm">
          {lines.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border-b border-border/60 py-2">
              <dt className="text-muted">{k}</dt>
              <dd className="tnum font-medium text-fg">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex items-center justify-between bg-surface-2 p-4">
          <span className="text-sm font-semibold">Balance now available</span>
          <span className="tnum text-xl font-semibold text-fg">
            {tx.customerBalanceAfter !== null ? usd(tx.customerBalanceAfter) : "—"}
          </span>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          This money is held by OMNI EXPRESS and can be collected at any branch by{" "}
          {tx.customerName ?? "the customer"} or someone they send. Keep this receipt.
        </p>
      </div>
    </div>
  );
}
