import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(roleHome(user.role));
  redirect("/login");
}
