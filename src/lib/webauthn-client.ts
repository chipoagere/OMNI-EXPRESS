// Client-side WebAuthn ceremonies (browser only). Drives the real platform
// authenticator (Windows Hello, Touch ID, Android fingerprint) via the
// device's biometric prompt.

import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

export async function registerPasskey(): Promise<void> {
  const optRes = await fetch("/api/webauthn/register/options", { method: "POST" });
  const options = await optRes.json();
  if (!optRes.ok) throw new Error(options.error || "Could not start passkey registration.");

  const attestation = await startRegistration({ optionsJSON: options });

  const verRes = await fetch("/api/webauthn/register/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ response: attestation }),
  });
  const data = await verRes.json();
  if (!verRes.ok) throw new Error(data.error || "Passkey registration failed.");
}

export async function authenticatePasskey(txId?: string): Promise<void> {
  const optRes = await fetch("/api/webauthn/authenticate/options", { method: "POST" });
  const options = await optRes.json();
  if (!optRes.ok) throw new Error(options.error || "No passkey available on this account.");

  const assertion = await startAuthentication({ optionsJSON: options });

  const verRes = await fetch("/api/webauthn/authenticate/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ response: assertion, txId }),
  });
  const data = await verRes.json();
  if (!verRes.ok) throw new Error(data.error || "Biometric verification failed.");
}
