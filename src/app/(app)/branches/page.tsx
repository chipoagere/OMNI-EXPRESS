import { requireRole } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import BranchesManager from "@/components/BranchesManager";

export default async function BranchesPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { branches } = getLedger();

  return (
    <>
      <PageHeader
        title="Branches"
        subtitle="Each place that holds cash, and the WhatsApp numbers allowed to text for it."
      />
      <BranchesManager
        branches={branches.map((b) => ({
          id: b.branch.id,
          name: b.branch.name,
          code: b.branch.code,
          startingCash: b.branch.startingCash,
          agentNumbers: b.branch.agentNumbers ?? [],
          float: b.float,
          txnCount: b.txnCount,
        }))}
      />
    </>
  );
}
