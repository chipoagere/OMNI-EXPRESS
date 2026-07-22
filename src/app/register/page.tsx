import { redirect } from "next/navigation";
import { getSettings, userCount } from "@/lib/store";
import RegisterClient from "./RegisterClient";

// Reads live store state (first-run redirect, business name) on every request.
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  // A clean install is set up through the wizard, not self-registration.
  if ((await userCount()) === 0) redirect("/setup");

  return <RegisterClient businessName={(await getSettings()).businessName || "OMNI EXPRESS"} />;
}
