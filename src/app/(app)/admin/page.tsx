import { requireRole } from "@/lib/auth";
import { getTransactions } from "@/lib/store";
import { processLedger } from "@/lib/engine";
import { deterministic } from "@/lib/ai";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { pct, usd } from "@/lib/format";
import LedgerTable from "@/components/LedgerTable";
import AiBriefing from "@/components/AiBriefing";
import { Metrics } from "@/lib/types";

function ReconciliationCard({ metrics }: { metrics: Metrics }) {
  const ok = metrics.reconciled;
  return (
    <Card
      title="AI Sheet Balancer"
      action={
        <Badge tone={ok ? "success" : "danger-solid"}>
          {ok ? "100% Reconciled" : "Out of balance"}
        </Badge>
      }
    >
      <div
        className={`border p-4 ${ok ? "border-success/40 tint-success" : "border-danger/50 tint-danger"}`}
        style={{
          boxShadow: ok
            ? "0 0 26px -8px color-mix(in oklch, var(--success) 60%, transparent)"
            : "0 0 26px -8px color-mix(in oklch, var(--danger) 65%, transparent)",
        }}
      >
        <div className="text-lg font-semibold">
          {ok ? "AI Balance: 100% Reconciled" : "Negative float detected"}
        </div>
        <p className="mt-1 text-sm">
          {ok
            ? "Total cash-in minus cash-out matches every midnight GODWN hand-off."
            : "A transaction pushed the live float below zero. Inject liquidity before the next hand-off."}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {[
          ["Total cash-in", usd(metrics.totalCashIn)],
          ["Total cash-out", usd(metrics.totalCashOut)],
          ["Transferred to GODWN", usd(metrics.totalHandoff)],
          ["Live active float", usd(metrics.liveFloat)],
          ["Flag rate", pct(metrics.flagRate)],
          ["Float breach events", String(metrics.negativeEvents)],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between border-b border-border/60 py-1">
            <dt className="text-muted">{k}</dt>
            <dd className="tnum font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default async function AdminPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { rows, metrics } = processLedger(getTransactions());

  return (
    <>
      <PageHeader
        title="Operations"
        subtitle="The all-seeing ledger across every field node, with AI oversight."
      >
        <Badge tone={metrics.reconciled ? "success" : "danger-solid"}>
          {metrics.reconciled ? "AI Balance · Reconciled" : "Reconciliation at risk"}
        </Badge>
      </PageHeader>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Live active float"
          value={usd(metrics.liveFloat)}
          tone={metrics.liveFloat < 0 ? "danger" : "fg"}
          hint="Current branch balance"
        />
        <Stat
          label="Total cash-in"
          value={usd(metrics.totalCashIn)}
          tone="success"
          hint={`${metrics.cashInCount} inbound`}
        />
        <Stat
          label="Total cash-out"
          value={usd(metrics.totalCashOut)}
          tone="danger"
          hint={`${metrics.cashOutCount} outbound`}
        />
        <Stat
          label="Flagged"
          value={metrics.flaggedCount}
          tone={metrics.flaggedCount ? "warning" : "fg"}
          hint={`${metrics.pendingCount} pending · ${metrics.verifiedCount} verified`}
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <AiBriefing
          kind="manager"
          title="AI Real-Time Analysis"
          initial={deterministic("manager", metrics)}
        />
        <ReconciliationCard metrics={metrics} />
      </div>

      <LedgerTable
        rows={rows}
        subtitle="Filter by runner, date or status. Export the reconciled ledger to CSV."
      />
    </>
  );
}
