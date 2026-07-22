import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBranchById, getSettings, recordCollectionChecked } from "@/lib/store";
import { sendWhatsApp } from "@/lib/whatsapp";
import { usd } from "@/lib/format";

// A branch pays out cash to a customer (or the person they sent). The record
// starts unverified so the clerk confirms the collector's identity from the
// verification queue before the payout is final.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.branchId) {
    return NextResponse.json({ error: "Only a branch account can pay out." }, { status: 403 });
  }

  const { customerName, collectorName, amount } = await req.json().catch(() => ({}));
  const name = String(customerName ?? "").trim();
  const collector = String(collectorName ?? "").trim() || name;
  const amt = Number(amount);
  if (!name) return NextResponse.json({ error: "Whose account is this from? Enter the customer's name." }, { status: 400 });
  if (!Number.isFinite(amt) || amt <= 0) {
    return NextResponse.json({ error: "Enter an amount greater than zero." }, { status: 400 });
  }

  // The balance check and the payout happen in one atomic step, so two clerks
  // paying the same customer at once cannot both be allowed through.
  const result = await recordCollectionChecked({
    branchId: user.branchId,
    customerName: name,
    collectorName: collector,
    amount: amt,
    ownerId: user.id,
  });

  if (!result.ok) {
    const error =
      result.reason === "no-account"
        ? `No account for ${name}. Take a deposit first before paying out.`
        : `${name} only has ${usd(result.available)} available.`;
    return NextResponse.json({ error }, { status: 400 });
  }

  const { tx, remaining } = result;
  const settings = await getSettings();
  const branch = await getBranchById(user.branchId);

  if (amt > settings.flagThreshold && settings.flagPhone) {
    void sendWhatsApp(
      settings.flagPhone,
      `OMNI FLAG: collection of ${usd(amt)} from ${name} by ${collector} at ${branch?.name ?? "a branch"} (${tx.id}). Please review.`
    );
  }

  return NextResponse.json({ ok: true, tx, remaining });
}
