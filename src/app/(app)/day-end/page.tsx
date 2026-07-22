import { requireRole } from "@/lib/auth";
import { getBranches, getLedger } from "@/lib/store";
import { dayEndReport } from "@/lib/engine";
import { usd } from "@/lib/format";
import { Badge, Button, Card, PageHeader, Stat } from "@/components/ui";
import LedgerTable from "@/components/LedgerTable";
import PrintButton from "@/components/PrintButton";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function friendly(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// End-of-day balancing: for the chosen day, what each drawer opened with,
// what moved, and what should be in it at close — count the cash against
// the "Should hold at close" column and the day is balanced.
export default async function DayEndPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { date } = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const dateISO = date && ISO_DATE.test(date) ? date : today;

  const ledger = await getLedger();
  const report = dayEndReport(ledger.rows, await getBranches(), dateISO);
  const t = report.totals;
  const allConfirmed = t.unconfirmedCount === 0;

  return (
    <>
      <PageHeader
        title="Day end"
        subtitle={`Balancing for ${friendly(dateISO)}. Count each drawer against the last column.`}
      >
        <PrintButton label="Print day sheet" variant="secondary" />
      </PageHeader>

      <form method="get" className="no-print mb-6 flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">Day to balance</span>
          <input
            type="date"
            name="date"
            defaultValue={dateISO}
            max={today}
            className="rounded-none border border-border bg-surface px-3 py-2 text-sm text-fg focus:border-accent"
          />
        </label>
        <Button type="submit" variant="secondary">
          Show this day
        </Button>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Deposits taken"
          value={usd(t.deposits)}
          hint={`${t.entryCount} entr${t.entryCount === 1 ? "y" : "ies"} recorded this day`}
        />
        <Stat label="Collections paid" value={usd(t.collections)} />
        <Stat label="Fees kept" value={usd(t.fees)} />
        <Stat
          label="Cash at close, all branches"
          value={usd(t.closing)}
          tone={report.shortBranches ? "accent" : "fg"}
          hint={
            report.shortBranches
              ? `${report.shortBranches} branch${report.shortBranches === 1 ? "" : "es"} short of cash`
              : "No branch short of cash"
          }
        />
      </div>

      <Card
        title="Branch balancing sheet"
        action={
          <Badge tone={allConfirmed ? "muted" : "ink"}>
            {allConfirmed
              ? "All entries confirmed"
              : `${t.unconfirmedCount} to confirm`}
          </Badge>
        }
        className="mb-6 !p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="px-4 py-2.5 font-semibold">Branch</th>
                <th className="px-4 py-2.5 text-right font-semibold">Opened with</th>
                <th className="px-4 py-2.5 text-right font-semibold">Deposits</th>
                <th className="px-4 py-2.5 text-right font-semibold">Collections</th>
                <th className="px-4 py-2.5 text-right font-semibold">Moved in</th>
                <th className="px-4 py-2.5 text-right font-semibold">Moved out</th>
                <th className="px-4 py-2.5 text-right font-semibold">Should hold at close</th>
              </tr>
            </thead>
            <tbody>
              {report.branches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted">
                    No branches yet — add one on the Branches page.
                  </td>
                </tr>
              ) : (
                report.branches.map((b) => (
                  <tr key={b.branch.id} className="border-b border-border/70">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-fg">{b.branch.name}</div>
                      <div className="text-xs text-muted">
                        {b.txnCount === 0
                          ? "No activity this day"
                          : `${b.depositCount} in · ${b.collectionCount} out${
                              b.unconfirmedCount ? ` · ${b.unconfirmedCount} to confirm` : ""
                            }`}
                      </div>
                    </td>
                    <td className="tnum px-4 py-2.5 text-right">{usd(b.opening)}</td>
                    <td className="tnum px-4 py-2.5 text-right">
                      {b.deposits ? usd(b.deposits) : <span className="text-muted">—</span>}
                    </td>
                    <td className="tnum px-4 py-2.5 text-right">
                      {b.collections ? usd(b.collections) : <span className="text-muted">—</span>}
                    </td>
                    <td className="tnum px-4 py-2.5 text-right">
                      {b.transfersIn ? usd(b.transfersIn) : <span className="text-muted">—</span>}
                    </td>
                    <td className="tnum px-4 py-2.5 text-right">
                      {b.transfersOut ? usd(b.transfersOut) : <span className="text-muted">—</span>}
                    </td>
                    <td
                      className={`tnum px-4 py-2.5 text-right font-semibold ${
                        b.closing < 0 ? "text-accent" : "text-fg"
                      }`}
                    >
                      {usd(b.closing)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {report.branches.length > 0 && (
              <tfoot>
                <tr className="border-t border-border bg-surface-2 font-semibold">
                  <td className="px-4 py-2.5 text-xs uppercase tracking-wide text-muted">
                    All branches
                  </td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.opening)}</td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.deposits)}</td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.collections)}</td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.transfers)}</td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.transfers)}</td>
                  <td className="tnum px-4 py-2.5 text-right">{usd(t.closing)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <p className="border-t border-border px-4 py-3 text-xs text-muted">
          The fee on each deposit stays in the drawer, so &quot;Should hold at
          close&quot; already includes the {usd(t.fees)} kept in fees this day. If a
          counted drawer does not match, check that day&apos;s entries below before
          anything else.
        </p>
      </Card>

      {report.entries.length > 0 && (
        <LedgerTable
          rows={report.entries}
          title={`Everything recorded on ${report.dateISO}`}
          subtitle="Every entry across all branches for this day — export it or clear the unconfirmed ones."
        />
      )}
    </>
  );
}
