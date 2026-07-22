import { NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { getCurrentUser } from "@/lib/auth";
import { addCredential, clearChallenge, getChallenge } from "@/lib/store";
import { rpID, rpOrigin } from "@/lib/webauthn";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { response } = await req.json().catch(() => ({}));
  const expectedChallenge = await getChallenge(user.id);
  if (!expectedChallenge) {
    return NextResponse.json({ error: "No challenge in progress." }, { status: 400 });
  }

  try {
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rpOrigin(),
      expectedRPID: rpID(),
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: "Passkey registration failed." }, { status: 400 });
    }

    const cred = verification.registrationInfo.credential;
    await addCredential(user.id, {
      id: cred.id,
      publicKey: isoBase64URL.fromBuffer(cred.publicKey),
      counter: cred.counter,
      transports: cred.transports,
      label: "Passkey",
      createdAt: Date.now(),
    });
    await clearChallenge(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Verification error" },
      { status: 400 }
    );
  }
}
