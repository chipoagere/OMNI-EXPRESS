import { requireRole } from "@/lib/auth";
import { getTransactions } from "@/lib/store";
import { processLedger } from "@/lib/engine";
import { deterministic } from "@/lib/ai";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { compactUsd, pct, usd } from "@/lib/format";
import LedgerTable from "@/components/LedgerTable";
import AiBriefing from "@/components/AiBriefing";
import { ProcessedTransaction } from "@/lib/types";

interface DayAgg {
  label: string;
  cashIn: number;
  cashOut: number;
}

function dailyAggregates(rows: ProcessedTransaction[]): DayAgg[] {
  const map = new Map<string, DayAgg>();
  for (const r of rows) {
    if (r.kind !== "txn") continue;
    const d = map.get(r.dateLabel) ?? { label: r.dateLabel, cashIn: 0, cashOut: 0 };
    if (r.type === "cash-in") d.cashIn += r.amount;
    else d.cashOut += r.amount;
    map.set(r.dateLabel, d);
  }
  return Array.from(map.values());
}

export default async function ExecutivePage() {
  await requireRole(["EXECUTIVE"]);
  const { rows, metrics } = processLedger(getTransactions());
  const days = dailyAggregates(rows);
  const maxVol = Math.max(1, ...days.map((d) => d.cashIn + d.cashOut));
  const mixTotal = metrics.cashInCount + metrics.cashOutCount || 1;
  const inShare = (metrics.cashInCount / mixTotal) * 100;

  return (
    <>
      <PageHeader
        title="Executive Analytics"
        subtitle="Organisation-wide reporting over every transaction ever recorded."
      >
        <Badge tone="accent">Super Super Admin</Badge>
      </PageHeader>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Aggregate system volume"
          value={compactUsd(metrics.aggregateVolume)}
          tone="accent"
          hint={`${metrics.entryCount} ledger entries`}
        />
        <Stat
          label="Transaction velocity"
          value={`${metrics.velocity.toFixed(1)}/batch`}
          hint={`${metrics.txnCount} txns · ${metrics.days} cycles`}
        />
        <Stat
          label="Active flag rate"
          value={pct(metrics.flagRate)}
          tone={metrics.flaggedCount ? "warning" : "fg"}
          hint={`${metrics.flaggedCount} of ${metrics.txnCount} txns`}
        />
        <Stat
          label="Active field nodes"
          value={metrics.activeNodes}
          hint={`${metrics.negativeEvents} float breach event(s)`}
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Daily throughput */}
        <Card title="Daily Throughput — Cash-in vs Cash-out">
          <div className="flex h-[200px] items-end justify-between gap-4 pt-2">
            {days.map((d) => {
              const inH = Math.max(3, Math.round((d.cashIn / maxVol) * 168));
              const outH = Math.max(3, Math.round((d.cashOut / maxVol) * 168));
              return (
                <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
                  <div className="tnum text-[11px] text-muted">
                    {compactUsd(d.cashIn + d.cashOut)}
                  </div>
                  <div className="flex items-end gap-1" style={{ height: 168 }}>
                    <div
                      title={`Cash-in ${usd(d.cashIn)}`}
                      className="w-3.5 bg-success"
                      style={{ height: inH }}
                    />
                    <div
                      title={`Cash-out ${usd(d.cashOut)}`}
                      className="w-3.5 bg-danger"
                      style={{ height: outH }}
                    />
                  </div>
                  <div className="text-xs font-medium">{d.label}</div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex gap-4 border-t border-border pt-3 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-success" /> Cash-in
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 bg-danger" /> Cash-out
            </span>
          </div>
        </Card>

        {/* Network vitals */}
        <Card title="Network Vitals">
          <div className="mb-4">
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span>Transaction mix</span>
              <span className="tnum">
                {metrics.cashInCount} in · {metrics.cashOutCount} out
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden border border-border">
              <div className="bg-success" style={{ width: `${inShare}%` }} />
              <div className="bg-danger" style={{ width: `${100 - inShare}%` }} />
            </div>
          </div>
          <dl className="space-y-2 text-sm">
            {[
              ["Inbound liquidity", usd(metrics.totalCashIn)],
              ["Outbound settlements", usd(metrics.totalCashOut)],
              ["Transferred to GODWN", usd(metrics.totalHandoff)],
              ["Net reconciled position", usd(metrics.liveFloat)],
              ["Verified collections", String(metrics.verifiedCount)],
              ["Awaiting verification", String(metrics.pendingCount)],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between border-b border-border/60 py-1"
              >
                <dt className="text-muted">{k}</dt>
                <dd className="tnum font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="mb-6">
        <AiBriefing
          kind="executive"
          title="AI-Generated Executive Performance Summary"
          initial={deterministic("executive", metrics)}
        />
      </div>

      <LedgerTable
        rows={rows}
        title="Full Transaction History"
        subtitle="Every entry ever recorded, across all field nodes and batches."
      />
    </>
  );
}
