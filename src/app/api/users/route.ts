import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBranchById, getUserById, setUserBranch } from "@/lib/store";

// Team management: link a clerk account to the branch it runs, so the clerk's
// console shows that branch's drawer. Manager/owner only.

async function requireManager() {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") return null;
  return user;
}

export async function PATCH(req: Request) {
  const user = await requireManager();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const target = await getUserById(String(body.id ?? ""));
  if (!target) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  if (target.role !== "USER") {
    return NextResponse.json(
      { error: "Only clerk accounts are linked to a branch." },
      { status: 400 }
    );
  }

  const branchId =
    body.branchId === null || body.branchId === "" ? null : String(body.branchId);
  if (branchId && !(await getBranchById(branchId))) {
    return NextResponse.json({ error: "Branch not found." }, { status: 400 });
  }

  await setUserBranch(target.id, branchId);
  return NextResponse.json({ ok: true, user: { id: target.id, branchId } });
}
