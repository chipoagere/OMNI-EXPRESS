import { requireRole } from "@/lib/auth";
import { getBranches } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import ImportPanel from "@/components/ImportPanel";

export default async function ImportPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const branches = await getBranches();

  return (
    <>
      <PageHeader
        title="Import records"
        subtitle="Bring in transactions from before OMNI — old chats, notebooks or spreadsheets."
      />
      <ImportPanel branches={branches.map((b) => ({ id: b.id, name: b.name }))} />
    </>
  );
}
