import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { branchLedger } from "@/lib/engine";
import { usd } from "@/lib/format";
import { Logo } from "@/components/Logo";
import PrintButton from "@/components/PrintButton";

export default async function BranchSheetPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const ledger = await getLedger();
  const summary = ledger.branches.find((b) => b.branch.id === id);

  if (!summary) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16 text-center">
        <p className="text-sm text-muted">No branch found for {id}.</p>
        <Link href="/admin" className="mt-3 inline-block text-sm text-accent underline">
          Back
        </Link>
      </div>
    );
  }

  const rows = branchLedger(ledger.rows, id, summary.branch.startingCash);
  const generated = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-4 flex items-center justify-between no-print">
        <Link href="/admin" className="text-sm text-muted hover:text-fg">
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
              <div className="text-xs text-muted">{summary.branch.name} — cash ledger</div>
            </div>
          </div>
          <div className="text-right text-xs text-muted">
            <div>Printed {generated}</div>
            <div className="tnum">Cash now: {usd(summary.float)}</div>
          </div>
        </div>

        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted">
              <th className="py-2 pr-2 font-semibold">Date</th>
              <th className="py-2 pr-2 font-semibold">Customer</th>
              <th className="py-2 pr-2 text-right font-semibold">In</th>
              <th className="py-2 pr-2 text-right font-semibold">Out</th>
              <th className="py-2 text-right font-semibold">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isDest = r.kind === "transfer" && r.toBranchId === id;
              const inAmt = r.kind === "deposit" || isDest ? r.amount : 0;
              const outAmt = r.kind === "collection" || (r.kind === "transfer" && !isDest) ? r.amount : 0;
              const who =
                r.kind === "transfer"
                  ? isDest
                    ? `From ${r.branchName}`
                    : `To ${r.toBranchName}`
                  : r.customerName ?? "—";
              return (
                <tr key={r.id} className="border-b border-border/60">
                  <td className="py-1.5 pr-2 whitespace-nowrap">
                    {r.dateLabel} <span className="text-muted">{r.time}</span>
                  </td>
                  <td className="py-1.5 pr-2">{who}</td>
                  <td className="tnum py-1.5 pr-2 text-right">{inAmt ? usd(inAmt) : ""}</td>
                  <td className="tnum py-1.5 pr-2 text-right">{outAmt ? usd(outAmt) : ""}</td>
                  <td className="tnum py-1.5 text-right font-medium">{usd(r.runningBalance)}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted">
                  No activity yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
