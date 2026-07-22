import { requireRole } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { branchLedger } from "@/lib/engine";
import { PageHeader, Card } from "@/components/ui";
import AgentConsole from "./AgentConsole";

export default async function AgentPage() {
  const user = await requireRole(["USER"]);
  const ledger = await getLedger();
  const summary = ledger.branches.find((b) => b.branch.id === user.branchId);

  if (!user.branchId || !summary) {
    return (
      <>
        <PageHeader title="No branch yet" subtitle={`Signed in as ${user.name}.`} />
        <Card title="Waiting for a branch">
          <p className="text-sm text-muted">
            Your account is not linked to a branch yet. Ask a manager to assign you to
            one under Clerks on their Branches page — the moment they do, your
            branch&apos;s drawer appears here.
          </p>
        </Card>
      </>
    );
  }

  const mine = branchLedger(ledger.rows, user.branchId, summary.branch.startingCash);

  return (
    <AgentConsole
      user={{
        name: user.name,
        email: user.email,
        whatsapp: user.whatsapp,
        nationalId: user.nationalId,
        hasPasskey: user.credentials.length > 0,
        passkeyCount: user.credentials.length,
        idVerified: user.idVerified,
      }}
      branch={{
        id: summary.branch.id,
        name: summary.branch.name,
        float: summary.float,
        cap: summary.cap,
        overCap: summary.overCap,
        negative: summary.negative,
        cashIn: summary.cashIn,
        cashOut: summary.cashOut,
      }}
      customers={ledger.customers.map((c) => ({ id: c.customer.id, name: c.customer.name, balance: c.balance }))}
      branches={ledger.branches
        .filter((b) => b.branch.id !== user.branchId)
        .map((b) => ({ id: b.branch.id, name: b.branch.name }))}
      mine={mine}
    />
  );
}
