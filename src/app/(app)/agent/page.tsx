import { requireRole } from "@/lib/auth";
import { getTransactions } from "@/lib/store";
import { processLedger } from "@/lib/engine";
import AgentConsole from "./AgentConsole";

export default async function AgentPage() {
  const user = await requireRole(["USER"]);
  const { rows } = processLedger(getTransactions());
  const mine = rows.filter((r) => r.ownerId === user.id);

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
      mine={mine}
    />
  );
}
