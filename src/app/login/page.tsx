import { redirect } from "next/navigation";
import { findUserByEmail, getSettings, userCount } from "@/lib/store";
import LoginClient from "./LoginClient";

export default function LoginPage() {
  // First run on a clean install: no accounts exist yet, so the first thing to
  // do is create the owner account.
  if (userCount() === 0) redirect("/register");

  // Demo shortcuts appear only when the demo data is actually loaded — a
  // production install never shows demo credentials on its login screen.
  const showDemo =
    process.env.SEED_DEMO === "true" && Boolean(findUserByEmail("manager@omni.express"));

  return (
    <LoginClient
      showDemo={showDemo}
      businessName={getSettings().businessName || "OMNI EXPRESS"}
    />
  );
}
