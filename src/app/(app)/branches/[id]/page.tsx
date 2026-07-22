import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getLedger, getUsers } from "@/lib/store";
import { branchLedger } from "@/lib/engine";
import { pct, usd } from "@/lib/format";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import LedgerTable from "@/components/LedgerTable";

// One branch's own dashboard: its drawer, its people, its history —
// the same picture the clerk sees, opened from the manager's side.
export default async function BranchDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { id } = await params;
  const ledger = await getLedger();
  const summary = ledger.branches.find((b) => b.branch.id === id);
  if (!summary) notFound();

  const rows = branchLedger(ledger.rows, id, summary.branch.startingCash);
  const clerks = (await getUsers()).filter((u) => u.role === "USER" && u.branchId === id);
  const unconfirmed = rows.filter((r) => !r.verified).length;

  return (
    <>
      <PageHeader
        title={summary.branch.name}
        subtitle={`Branch ${summary.branch.code} — its cash, its people and everything it has recorded.`}
      >
        {summary.negative && <Badge tone="ink">Out of cash</Badge>}
        {summary.overCap && <Badge tone="ink">Over cash cap</Badge>}
        <Link
          href={`/print/branch/${id}`}
          className="inline-flex items-center justify-center gap-2 rounded-none border border-border bg-surface px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-fg transition hover:bg-surface-2"
        >
          Print sheet
        </Link>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Cash in the drawer"
          value={usd(summary.float)}
          tone={summary.negative ? "accent" : "fg"}
          hint={`Cap ${usd(summary.cap)} · ${pct(summary.utilisation)} used`}
        />
        <Stat
          label="Deposits taken"
          value={usd(summary.cashIn)}
          hint={`${summary.txnCount} entries in total`}
        />
        <Stat label="Collections paid" value={usd(summary.cashOut)} />
        <Stat
          label="Cash moved"
          value={usd(summary.transfersIn + summary.transfersOut)}
          hint={`${usd(summary.transfersIn)} in · ${usd(summary.transfersOut)} out`}
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card title="Who runs this branch">
          {clerks.length === 0 ? (
            <p className="text-sm text-muted">
              No clerk is assigned yet. Assign one under Clerks on the{" "}
              <Link href="/branches" className="text-accent underline">
                Branches page
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2">
              {clerks.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between border-b border-border/60 pb-2 last:border-b-0 last:pb-0"
                >
                  <div>
                    <div className="text-sm font-medium text-fg">{c.name}</div>
                    <div className="text-xs text-muted">
                      {c.email}
                      {c.whatsapp ? ` · ${c.whatsapp}` : ""}
                    </div>
                  </div>
                  <Badge tone={c.idVerified ? "muted" : "outline"}>
                    {c.idVerified ? "ID verified" : "ID unverified"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="WhatsApp numbers for this branch">
          {(summary.branch.agentNumbers ?? []).length ? (
            <div className="flex flex-wrap gap-1.5">
              {summary.branch.agentNumbers.map((n) => (
                <span
                  key={n}
                  className="tnum border border-border bg-surface-2 px-2 py-0.5 font-mono text-xs text-fg"
                >
                  {n}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              No agent numbers registered — texts for this branch must name it
              (e.g. &quot;{summary.branch.name} received 500 from …&quot;).
            </p>
          )}
          {unconfirmed > 0 && (
            <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
              {unconfirmed} entr{unconfirmed === 1 ? "y" : "ies"} at this branch still
              await confirmation.
            </p>
          )}
        </Card>
      </div>

      <LedgerTable
        rows={rows}
        title={`${summary.branch.name} — every entry`}
        subtitle="The running float is this branch's drawer after each entry."
      />
    </>
  );
}
