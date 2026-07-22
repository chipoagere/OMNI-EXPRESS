import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { getBranches, getSettings, userCount } from "@/lib/store";
import SetupWizard from "./SetupWizard";

// First-run setup. On a clean install (no accounts) anyone landing here starts
// at step 1 and creates the owner account. Once accounts exist, only the owner
// can be here, and only until setup is finished.
export default async function SetupPage() {
  const settings = await getSettings();
  const user = await getCurrentUser();

  if (settings.setupComplete) {
    redirect(user ? roleHome(user.role) : "/login");
  }
  if ((await userCount()) > 0) {
    if (!user) redirect("/login");
    if (user.role !== "EXECUTIVE") redirect(roleHome(user.role));
  }

  return (
    <SetupWizard
      hasAccount={Boolean(user)}
      settings={{
        businessName: settings.businessName,
        omniNumber: settings.omniNumber,
        flatFee: settings.flatFee,
        branchCap: settings.branchCap,
        flagThreshold: settings.flagThreshold,
        flagPhone: settings.flagPhone,
      }}
      branches={(await getBranches()).map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        startingCash: b.startingCash,
        agentNumbers: b.agentNumbers,
      }))}
    />
  );
}
