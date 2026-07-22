import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getCurrentUser } from "@/lib/auth";
import { setChallenge } from "@/lib/store";
import { rpID } from "@/lib/webauthn";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.credentials.length === 0) {
    return NextResponse.json(
      { error: "No passkey registered on this account yet." },
      { status: 400 }
    );
  }

  const options = await generateAuthenticationOptions({
    rpID: rpID(),
    userVerification: "preferred",
    allowCredentials: user.credentials.map((c) => ({
      id: c.id,
      transports: c.transports as AuthenticatorTransport[] | undefined,
    })),
  });

  await setChallenge(user.id, options.challenge);
  return NextResponse.json(options);
}
