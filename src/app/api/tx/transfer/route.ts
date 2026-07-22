import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBranchById, recordTransferChecked } from "@/lib/store";
import { usd } from "@/lib/format";

// Move physical cash from this branch to another branch.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.branchId) {
    return NextResponse.json({ error: "Only a branch account can send cash." }, { status: 403 });
  }

  const { toBranchId, amount } = await req.json().catch(() => ({}));
  const amt = Number(amount);
  const to = await getBranchById(String(toBranchId ?? ""));
  if (!to) return NextResponse.json({ error: "Choose a branch to send the cash to." }, { status: 400 });
  if (to.id === user.branchId) {
    return NextResponse.json({ error: "Pick a different branch." }, { status: 400 });
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    return NextResponse.json({ error: "Enter an amount greater than zero." }, { status: 400 });
  }

  // Float check and the transfer commit together — a branch cannot send cash
  // it no longer holds because a concurrent payout drained it.
  const result = await recordTransferChecked({
    fromBranchId: user.branchId,
    toBranchId: to.id,
    amount: amt,
    ownerId: user.id,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: `Your branch only holds ${usd(result.available)} in cash right now.` },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, tx: result.tx, toBranch: to.name });
}
