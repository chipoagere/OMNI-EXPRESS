import { requireRole } from "@/lib/auth";
import { getLedger } from "@/lib/store";
import { PageHeader } from "@/components/ui";
import CustomersPanel from "@/components/CustomersPanel";

export default async function CustomersPage() {
  await requireRole(["MANAGER", "EXECUTIVE"]);
  const { customers } = await getLedger();

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Every customer's balance: what they deposited, what they collected."
      />
      <CustomersPanel customers={customers} />
    </>
  );
}
