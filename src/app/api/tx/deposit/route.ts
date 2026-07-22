import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBranchById, getSettings, recordDeposit } from "@/lib/store";
import { sendWhatsApp } from "@/lib/whatsapp";
import { usd } from "@/lib/format";

// A branch clerk takes in cash and credits a customer's account.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.branchId) {
    return NextResponse.json({ error: "Only a branch account can take deposits." }, { status: 403 });
  }

  const { customerName, amount } = await req.json().catch(() => ({}));
  const name = String(customerName ?? "").trim();
  const amt = Number(amount);
  if (!name) return NextResponse.json({ error: "Whose money is this? Enter the customer's name." }, { status: 400 });
  if (!Number.isFinite(amt) || amt <= 0) {
    return NextResponse.json({ error: "Enter an amount greater than zero." }, { status: 400 });
  }

  const settings = await getSettings();
  const branch = await getBranchById(user.branchId);
  const tx = await recordDeposit({
    branchId: user.branchId,
    customerName: name,
    amount: amt,
    ownerId: user.id,
    verified: true, // cash in hand; the clerk witnessed it
  });

  if (amt > settings.flagThreshold && settings.flagPhone) {
    void sendWhatsApp(
      settings.flagPhone,
      `OMNI FLAG: deposit of ${usd(amt)} for ${name} at ${branch?.name ?? "a branch"} (${tx.id}). Please review.`
    );
  }

  return NextResponse.json({
    ok: true,
    tx,
    credited: amt - tx.fee,
    fee: tx.fee,
    invoiceUrl: `/invoice/${tx.id}`,
  });
}
