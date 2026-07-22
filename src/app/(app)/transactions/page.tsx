import { requireRole } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import LedgerTable from "@/components/LedgerTable";
import MessageIngest from "@/components/MessageIngest";

// Everything recorded, plus the one place to record a new message by hand.
export default async function TransactionsPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { rows, branches } = await getLedger();

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Every deposit, collection and transfer — newest last."
      />
      <div className="mb-6">
        <MessageIngest
          branches={branches.map((b) => ({ id: b.branch.id, name: b.branch.name }))}
        />
      </div>
      <LedgerTable
        rows={rows}
        subtitle="Filter by branch, customer, date or status. Export to CSV or Excel."
      />
    </>
  );
}
