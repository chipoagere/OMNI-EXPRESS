import { getSettings, userCount } from "@/lib/store";
import RegisterClient from "./RegisterClient";

export default function RegisterPage() {
  return (
    <RegisterClient
      firstRun={userCount() === 0}
      businessName={getSettings().businessName || "OMNI EXPRESS"}
    />
  );
}
