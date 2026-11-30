import crypto from "crypto";

// Ephemeral per-process fallback used ONLY outside production when BETTER_AUTH_SECRET is unset.
// Never hardcoded so credentials are never leaked in source control.
let ephemeralDevSecret: string | null = null;

function getEphemeralDevSecret(): string {
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

/** Returns true when a non-placeholder BETTER_AUTH_SECRET is configured via env. */
export function isBetterAuthSecretConfigured(): boolean {
  const s = (process.env.BETTER_AUTH_SECRET || "").trim();
  return s.length >= 16 && !s.includes("CHANGE_ME") && !s.includes("replace-with");
}

/**
 * Resolve the Better-Auth cookie signing secret. Fails closed in production
 * when unset/placeholder; generates a random in-memory fallback in dev/test.
 */
export function resolveBetterAuthSecret(): string {
  const s = (process.env.BETTER_AUTH_SECRET || "").trim();
  if (!s || s.includes("CHANGE_ME") || s.includes("replace-with")) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BETTER_AUTH_SECRET must be configured in production");
    }
    return getEphemeralDevSecret();
  }
  return s;
}

/** Produce a Better-Auth compatible signed session token: `<token>.<signature>`. */
export function signSessionToken(token: string, secret: string): string {
  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(token);
  const signature = hmac.digest("base64");
  return `${token}.${signature}`;
}

/** Better Auth uses the __Secure- prefix for session cookies over HTTPS in production. */
export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === "production"
    ? "__Secure-better-auth.session_token"
    : "better-auth.session_token";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
