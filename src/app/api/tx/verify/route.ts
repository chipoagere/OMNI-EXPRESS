import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUser } from "@/lib/auth";
import { getTransaction, verifyTransaction } from "@/lib/store";

// Password verification path. Passkey (biometric) and document (AI ID scan)
// have their own dedicated endpoints under /api/webauthn and /api/verify.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, password } = await req.json().catch(() => ({}));
  const tx = await getTransaction(id);
  if (!tx) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }
  if (user.role === "USER" && tx.ownerId !== user.id) {
    return NextResponse.json(
      { error: "This collection belongs to another agent." },
      { status: 403 }
    );
  }

  // Prove the collecting individual: the authorizing account's real password.
  if (!password || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return NextResponse.json({ error: "Incorrect account password." }, { status: 401 });
  }

  await verifyTransaction(id, "password");
  return NextResponse.json({ ok: true });
}
