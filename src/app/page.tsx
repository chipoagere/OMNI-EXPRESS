import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";
import { userCount } from "@/lib/store";

// Routing depends on live store state — never prerender the first-run check.
export const dynamic = "force-dynamic";

export default async function Home() {
  if ((await userCount()) === 0) redirect("/setup");
  const user = await getCurrentUser();
  if (user) redirect(roleHome(user.role));
  redirect("/login");
}
