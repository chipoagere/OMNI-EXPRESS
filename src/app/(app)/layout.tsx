import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABELS, Role } from "@/lib/types";
import Sidebar, { NavItem } from "./Sidebar";

function navFor(role: Role): NavItem[] {
  if (role === "USER") {
    return [{ href: "/agent", label: "Agent Console", icon: "console" }];
  }
  if (role === "MANAGER") {
    return [{ href: "/admin", label: "Operations", icon: "overview" }];
  }
  return [
    { href: "/executive", label: "Executive", icon: "reports" },
    { href: "/admin", label: "Operations", icon: "overview" },
  ];
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar
        items={navFor(user.role)}
        userName={user.name}
        roleLabel={ROLE_LABELS[user.role]}
      />
      <div className="app-main">
        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
