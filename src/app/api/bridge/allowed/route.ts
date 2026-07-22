import { NextResponse } from "next/server";
import { getBranches, getSettings } from "@/lib/store";

// ============================================================
// Bridge sync: the WhatsApp bridge polls this to learn which numbers are
// registered BRANCH PHONES (managed on the Branches screen), so adding a
// branch phone in the app immediately lets that phone text transactions in —
// no restart, no env edit. Guarded by a shared secret; without BRIDGE_SECRET
// set, the endpoint does not exist.
// ============================================================

export async function GET(req: Request) {
  const secret = process.env.BRIDGE_SECRET;
  if (!secret) return new Response("Not found", { status: 404 });
  const given = req.headers.get("x-bridge-secret") ?? "";
  if (given !== secret) return new Response("Forbidden", { status: 403 });

  const numbers = (await getBranches()).flatMap((b) => b.agentNumbers ?? []);
  return NextResponse.json({
    ok: true,
    numbers,
    omniNumber: (await getSettings()).omniNumber || null,
  });
}
