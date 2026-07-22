import { requireRole } from "@/lib/auth";
import { getLedger, getSettings } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import FlaggedPanel from "@/components/FlaggedPanel";

export default async function FlaggedPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { rows } = await getLedger();
  const settings = await getSettings();

  return (
    <>
      <PageHeader
        title="Flagged"
        subtitle="Transactions the rules stopped for a second look."
      />
      <FlaggedPanel rows={rows} flagPhone={settings.flagPhone} />
    </>
  );
}
