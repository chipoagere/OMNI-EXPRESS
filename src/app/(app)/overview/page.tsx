import { requireRole } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { deterministic } from "@/lib/ai";
import { Badge, PageHeader, Stat } from "@/components/ui";
import { usd } from "@/lib/format";
import AiBriefing from "@/components/AiBriefing";
import AiChat from "@/components/AiChat";
import { BranchCards, BalancingPanel } from "@/components/bank";

// The landing page: how the business stands right now, and nothing else.
// Recording, customers, flags and settings each have their own page.
export default async function OverviewPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { branches, metrics } = await getLedger();

  return (
    <>
      <PageHeader title="Overview" subtitle="How the business stands right now.">
        <Badge tone={metrics.balanced ? "muted" : "ink"}>
          {metrics.balanced ? "Books balanced" : "Check the books"}
        </Badge>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Cash in all branches"
          value={usd(metrics.totalFloat)}
          tone={metrics.negativeBranches ? "accent" : "fg"}
          hint={`${metrics.branchCount} branch${metrics.branchCount === 1 ? "" : "es"}`}
        />
        <Stat
          label="Owed to customers"
          value={usd(metrics.totalOwed)}
          hint={`${metrics.customerCount} customer${metrics.customerCount === 1 ? "" : "s"}`}
        />
        <Stat
          label="Deposits taken"
          value={usd(metrics.totalCashIn)}
          hint={`${metrics.depositCount} in · ${metrics.collectionCount} collected`}
        />
        <Stat
          label="Needs attention"
          value={metrics.flaggedCount + metrics.pendingCount}
          tone={metrics.flaggedCount ? "accent" : "fg"}
          hint={`${metrics.flaggedCount} flagged · ${metrics.pendingCount} to confirm`}
        />
      </div>

      <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        Branches
      </h2>
      <div className="mb-6">
        <BranchCards branches={branches} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <BalancingPanel metrics={metrics} />
        <AiBriefing
          kind="manager"
          title="AI real-time analysis"
          initial={deterministic("manager", metrics)}
        />
      </div>

      <AiChat />
    </>
  );
}
