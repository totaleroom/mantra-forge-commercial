import crypto from "crypto";

const DEV_FALLBACK_SECRET = "dev-only-insecure-fallback-key-32chars";

/**
 * Resolve the Better-Auth cookie signing secret. Fails closed in production
 * when unset/placeholder; dev fallback only outside production.
 */
export function resolveBetterAuthSecret(): string {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s || s.includes("CHANGE_ME")) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BETTER_AUTH_SECRET must be configured in production");
    }
    return DEV_FALLBACK_SECRET;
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
