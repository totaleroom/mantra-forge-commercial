import { createAuthClient } from "better-auth/react";

// In production, API is served from the same origin (no CORS).
// In development, VITE_API_URL points to the Hono backend (localhost:3000)
// OR use Vite's proxy (configured in vite.config.ts) with empty baseURL.
const API_BASE = import.meta.env.VITE_API_URL || "";

/** Must match server `SESSION_COOKIE_NAME` (Better Auth __Secure- prefix in production). */
export const SESSION_COOKIE_NAME = import.meta.env.PROD
  ? "__Secure-better-auth.session_token"
  : "better-auth.session_token";

export const authClient = createAuthClient({
  baseURL: API_BASE,
});
