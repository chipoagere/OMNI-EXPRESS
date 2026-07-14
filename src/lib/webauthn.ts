// WebAuthn relying-party config. Defaults are correct for localhost; behind a
// tunnel/domain set WEBAUTHN_RP_ID + WEBAUTHN_ORIGIN to match.

export const rpID = () => process.env.WEBAUTHN_RP_ID || "localhost";
export const rpName = () => process.env.WEBAUTHN_RP_NAME || "OMNI EXPRESS";
export const rpOrigin = () => process.env.WEBAUTHN_ORIGIN || "http://localhost:3000";
