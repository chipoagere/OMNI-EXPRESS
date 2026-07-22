import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/store";
import { Settings } from "@/lib/types";

// Managers and the owner set the flat fee, branch cash cap, flag threshold,
// and the central number that large transactions report to.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "USER") {
    return NextResponse.json({ error: "Only a manager can change settings." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const patch: Partial<Settings> = {};

  for (const key of ["flatFee", "branchCap", "flagThreshold"] as const) {
    if (body[key] !== undefined) {
      const n = Number(body[key]);
      if (!Number.isFinite(n) || n < 0) {
        return NextResponse.json({ error: `${key} must be zero or more.` }, { status: 400 });
      }
      patch[key] = n;
    }
  }
  if (body.flagPhone !== undefined) {
    patch.flagPhone = String(body.flagPhone).trim();
  }
  if (body.businessName !== undefined) {
    const name = String(body.businessName).trim();
    if (name.length < 2) {
      return NextResponse.json({ error: "Business name is too short." }, { status: 400 });
    }
    patch.businessName = name;
  }
  if (body.omniNumber !== undefined) {
    patch.omniNumber = String(body.omniNumber).trim();
  }
  if (body.setupComplete !== undefined) {
    if (user.role !== "EXECUTIVE") {
      return NextResponse.json({ error: "Only the owner can finish setup." }, { status: 403 });
    }
    patch.setupComplete = body.setupComplete === true;
  }

  const settings = await updateSettings(patch);
  return NextResponse.json({ ok: true, settings: settings ?? (await getSettings()) });
}
