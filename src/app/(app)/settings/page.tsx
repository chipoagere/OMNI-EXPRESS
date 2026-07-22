import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import SettingsForm from "@/components/SettingsForm";
import DangerZone from "@/components/DangerZone";

export default async function SettingsPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const settings = await getSettings();

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="The business rules. Change them here any time — they apply immediately."
      />
      <div className="space-y-4">
        <SettingsForm initial={settings} />
        <DangerZone />
      </div>
    </>
  );
}
