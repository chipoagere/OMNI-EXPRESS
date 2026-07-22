import { NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { getCurrentUser } from "@/lib/auth";
import {
  clearChallenge,
  getChallenge,
  getTransaction,
  updateCredentialCounter,
  verifyTransaction,
} from "@/lib/store";
import { rpID, rpOrigin } from "@/lib/webauthn";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { response, txId } = await req.json().catch(() => ({}));
  const expectedChallenge = await getChallenge(user.id);
  if (!expectedChallenge) {
    return NextResponse.json({ error: "No challenge in progress." }, { status: 400 });
  }

  const cred = user.credentials.find((c) => c.id === response?.id);
  if (!cred) {
    return NextResponse.json({ error: "Unknown passkey." }, { status: 400 });
  }

  try {
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: rpOrigin(),
      expectedRPID: rpID(),
      requireUserVerification: false,
      credential: {
        id: cred.id,
        publicKey: isoBase64URL.toBuffer(cred.publicKey),
        counter: cred.counter,
        transports: cred.transports as AuthenticatorTransport[] | undefined,
      },
    });

    if (!verification.verified) {
      return NextResponse.json({ error: "Biometric check failed." }, { status: 401 });
    }

    await updateCredentialCounter(user.id, cred.id, verification.authenticationInfo.newCounter);
    await clearChallenge(user.id);

    // Optionally release a transaction on a successful biometric assertion.
    if (txId) {
      const tx = await getTransaction(String(txId));
      if (!tx) return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
      if (user.role === "USER" && tx.ownerId !== user.id) {
        return NextResponse.json(
          { error: "This collection belongs to another agent." },
          { status: 403 }
        );
      }
      await verifyTransaction(tx.id, "passkey");
    }

    return NextResponse.json({ ok: true, verified: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Verification error" },
      { status: 400 }
    );
  }
}
