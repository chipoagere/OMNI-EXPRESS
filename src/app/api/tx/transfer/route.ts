import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBranchById, getLedger, recordTransfer } from "@/lib/store";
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
  const to = getBranchById(String(toBranchId ?? ""));
  if (!to) return NextResponse.json({ error: "Choose a branch to send the cash to." }, { status: 400 });
  if (to.id === user.branchId) {
    return NextResponse.json({ error: "Pick a different branch." }, { status: 400 });
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    return NextResponse.json({ error: "Enter an amount greater than zero." }, { status: 400 });
  }

  const ledger = getLedger();
  const mine = ledger.branches.find((b) => b.branch.id === user.branchId);
  const held = mine?.float ?? 0;
  if (amt > held) {
    return NextResponse.json(
      { error: `Your branch only holds ${usd(held)} in cash right now.` },
      { status: 400 }
    );
  }

  const tx = recordTransfer({
    fromBranchId: user.branchId,
    toBranchId: to.id,
    amount: amt,
    ownerId: user.id,
    verified: true,
  });

  return NextResponse.json({ ok: true, tx, toBranch: to.name });
}
