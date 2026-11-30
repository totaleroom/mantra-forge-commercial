import { createAuthClient } from "better-auth/react";

// Uses same-origin dynamically so auth works seamlessly on localhost:3000,
// Vite dev proxy (:5173), AI Studio preview URLs, and Dokploy/Debian VPS domains.
const API_BASE =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" ? window.location.origin : "");

/** Must match server `SESSION_COOKIE_NAME` (Better Auth __Secure- prefix in production HTTPS). */
export const SESSION_COOKIE_NAME = import.meta.env.PROD
  ? "__Secure-better-auth.session_token"
  : "better-auth.session_token";

export const authClient = createAuthClient({
  baseURL: API_BASE,
  fetchOptions: {
    credentials: "include",
  },
});
