import { requireRole } from "@/lib/auth";
import { getLedger, getUsers } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import BranchesManager from "@/components/BranchesManager";
import TeamManager from "@/components/TeamManager";

export default async function BranchesPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { branches } = await getLedger();
  const clerks = (await getUsers()).filter((u) => u.role === "USER");

  return (
    <>
      <PageHeader
        title="Branches"
        subtitle="Each place that holds cash, who runs it, and the WhatsApp numbers allowed to text for it."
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
      <div className="mt-4">
        <TeamManager
          clerks={clerks.map((c) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            whatsapp: c.whatsapp,
            branchId: c.branchId,
            idVerified: c.idVerified,
          }))}
          branches={branches.map((b) => ({ id: b.branch.id, name: b.branch.name }))}
        />
      </div>
    </>
  );
}
