import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { factoryReset } from "@/lib/store";

// Start fresh: wipe every branch, customer and transaction (the demo data),
// keeping only the account that asked. Owner/manager only, with an explicit
// confirm word so it can never be triggered by accident.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") {
    return NextResponse.json({ error: "Only a manager or the owner can do this." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  if (body.confirm !== "START FRESH") {
    return NextResponse.json(
      { error: 'Confirmation phrase missing — send confirm: "START FRESH".' },
      { status: 400 }
    );
  }

  await factoryReset(user.id);
  return NextResponse.json({ ok: true });
}
