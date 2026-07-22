import { redirect } from "next/navigation";
import { getSettings, userCount } from "@/lib/store";
import LoginClient from "./LoginClient";

// Reads live store state (first-run redirect, business name) on every request.
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  // First run on a clean install: no accounts exist yet, so the setup wizard
  // runs before anything else.
  if ((await userCount()) === 0) redirect("/setup");

  return <LoginClient businessName={(await getSettings()).businessName || "OMNI EXPRESS"} />;
}
