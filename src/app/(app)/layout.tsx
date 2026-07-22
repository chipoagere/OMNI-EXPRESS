import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/store";
import { ROLE_LABELS, Role } from "@/lib/types";
import Sidebar, { NavItem } from "./Sidebar";
import AutoRefresh from "@/components/AutoRefresh";

// One page per job, in plain words. Nothing is more than one click away and no
// screen tries to do everything at once.
function navFor(role: Role): NavItem[] {
  if (role === "USER") {
    return [{ href: "/agent", label: "My Branch", icon: "console" }];
  }
  const items: NavItem[] = [
    { href: "/overview", label: "Overview", icon: "overview" },
    { href: "/day-end", label: "Day end", icon: "verify" },
    { href: "/transactions", label: "Transactions", icon: "list" },
    { href: "/customers", label: "Customers", icon: "customers" },
    { href: "/flagged", label: "Flagged", icon: "flag" },
    { href: "/branches", label: "Branches", icon: "branches" },
    { href: "/import", label: "Import records", icon: "import" },
    { href: "/settings", label: "Settings", icon: "settings" },
  ];
  if (role === "EXECUTIVE") {
    items.splice(1, 0, { href: "/reports", label: "Reports", icon: "reports" });
  }
  return items;
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const settings = await getSettings();
  // The owner finishes the first-run wizard before using the dashboards.
  if (!settings.setupComplete && user.role === "EXECUTIVE") redirect("/setup");

  return (
    <div className="min-h-screen bg-bg">
      <AutoRefresh />
      <Sidebar
        items={navFor(user.role)}
        userName={user.name}
        roleLabel={ROLE_LABELS[user.role]}
        businessName={settings.businessName || "OMNI EXPRESS"}
      />
      <div className="app-main">
        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
