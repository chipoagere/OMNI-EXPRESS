import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { findCustomerByName, getBranchById, getLedger, getSettings, recordCollection } from "@/lib/store";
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

  const customer = findCustomerByName(name);
  if (!customer) {
    return NextResponse.json(
      { error: `No account for ${name}. Take a deposit first before paying out.` },
      { status: 400 }
    );
  }
  const ledger = getLedger();
  const summary = ledger.customers.find((c) => c.customer.id === customer.id);
  const available = summary?.balance ?? 0;
  if (amt > available) {
    return NextResponse.json(
      { error: `${name} only has ${usd(available)} available.` },
      { status: 400 }
    );
  }

  const settings = getSettings();
  const branch = getBranchById(user.branchId);
  const tx = recordCollection({
    branchId: user.branchId,
    customerName: name,
    collectorName: collector,
    amount: amt,
    ownerId: user.id,
    verified: false, // confirm the collector's identity in the queue
  });

  if (amt > settings.flagThreshold && settings.flagPhone) {
    void sendWhatsApp(
      settings.flagPhone,
      `OMNI FLAG: collection of ${usd(amt)} from ${name} by ${collector} at ${branch?.name ?? "a branch"} (${tx.id}). Please review.`
    );
  }

  return NextResponse.json({ ok: true, tx, remaining: available - amt });
}
