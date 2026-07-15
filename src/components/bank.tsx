// Presentational (server) building blocks for the bank dashboards.
import Link from "next/link";
import { BranchSummary, Metrics } from "@/lib/types";
import { usd } from "@/lib/format";
import { Badge, Card } from "./ui";

/** Cash cap meter for one branch. */
function CapBar({ b }: { b: BranchSummary }) {
  const pctFull = Math.max(0, Math.min(100, Math.round(b.utilisation * 100)));
  const tone = b.negative
    ? "var(--danger)"
    : b.overCap
      ? "var(--danger)"
      : pctFull >= 80
        ? "var(--warning)"
        : "var(--success)";
  return (
    <div className="mt-3">
      <div className="mb-1 flex items-center justify-between text-xs text-muted">
        <span>Cash held</span>
        <span className="tnum">{pctFull}% of cap</span>
      </div>
      <div className="h-2 w-full overflow-hidden border border-border bg-surface-2">
        <div className="h-full" style={{ width: `${Math.min(100, pctFull)}%`, background: tone }} />
      </div>
    </div>
  );
}

export function BranchCards({ branches }: { branches: BranchSummary[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {branches.map((b) => (
        <div key={b.branch.id} className="rounded-none border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-fg">{b.branch.name}</div>
              <div className="text-xs text-muted">{b.branch.code}</div>
            </div>
            {b.negative ? (
              <Badge tone="danger-solid">Out of cash</Badge>
            ) : b.overCap ? (
              <Badge tone="danger-solid">Over cap</Badge>
            ) : (
              <Badge tone="success">Healthy</Badge>
            )}
          </div>
          <div className={`tnum mt-3 text-3xl font-semibold ${b.negative ? "text-danger" : "text-fg"}`}>
            {usd(b.float)}
          </div>
          <div className="text-xs text-muted">cash in the branch · cap {usd(b.cap)}</div>
          <CapBar b={b} />
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div className="flex justify-between">
              <dt className="text-muted">Taken in</dt>
              <dd className="tnum text-success">{usd(b.cashIn)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Paid out</dt>
              <dd className="tnum text-danger">{usd(b.cashOut)}</dd>
            </div>
          </dl>
          <Link
            href={`/print/branch/${b.branch.id}`}
            target="_blank"
            className="mt-3 inline-block text-xs text-accent hover:underline"
          >
            Print sheet / PDF →
          </Link>
        </div>
      ))}
    </div>
  );
}

export function BalancingPanel({ metrics: m }: { metrics: Metrics }) {
  const ok = m.balanced;
  return (
    <Card
      title="Balancing"
      action={<Badge tone={ok ? "success" : "danger-solid"}>{ok ? "Balanced" : "Check the books"}</Badge>}
    >
      <div
        className={`border p-4 ${ok ? "border-success/40 tint-success" : "border-danger/50 tint-danger"}`}
      >
        <div className="text-lg font-semibold">
          {ok ? "The books balance" : "A branch has paid out cash it does not hold"}
        </div>
        <p className="mt-1 text-sm">
          {ok
            ? "Cash in all branches equals what OMNI owes customers, plus the fees it has kept."
            : "Move cash from a branch that has extra into the one that ran short."}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-2 text-center text-sm">
        <div>
          <div className="tnum text-xl font-semibold">{usd(m.totalFloat)}</div>
          <div className="text-xs text-muted">cash in branches</div>
        </div>
        <div className="text-muted">=</div>
        <div>
          <div className="tnum text-xl font-semibold text-accent">{usd(m.totalOwed)}</div>
          <div className="text-xs text-muted">owed to customers</div>
        </div>
        <div className="text-muted">+</div>
        <div>
          <div className="tnum text-xl font-semibold">{usd(m.retainedFees)}</div>
          <div className="text-xs text-muted">fees kept</div>
        </div>
        <div className="text-muted">+</div>
        <div>
          <div className="tnum text-xl font-semibold">{usd(m.bankCapital)}</div>
          <div className="text-xs text-muted">own float</div>
        </div>
      </div>
    </Card>
  );
}
