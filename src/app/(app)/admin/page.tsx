import { redirect } from "next/navigation";

// The old everything-dashboard is now split into focused pages.
export default function AdminPage() {
  redirect("/overview");
}
