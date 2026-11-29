/**
 * Better-Auth Scaffolding Templates
 * Contains templates for server, client, and mounting in Hono APIs.
 */

export const authTsTemplate = `import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql", // Or "sqlite", matches target configuration
  }),
  emailAndPassword: {
    enabled: true,
  },
  // In a production environment, configure cookie domains, redirect URLs, and secure protocols
  advanced: {
    cookiePrefix: "mantra-auth",
    useSecureCookies: process.env.NODE_ENV === "production",
  }
});
`;

export const authClientTemplate = `import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({
  // The base URL of your auth backend. Defaults to relative path in unified server layouts.
  baseURL: typeof window !== "undefined" 
    ? window.location.origin 
    : (process.env.BETTER_AUTH_URL || ""),
});

// Helper hooks or wrapper handlers can be exported below to streamline login / signup workflows.
export const signIn = async (email, password) => {
  return await authClient.signIn.email({
    email,
    password,
    callbackURL: "/dashboard"
  });
};

export const signUp = async (name, email, password) => {
  return await authClient.signUp.email({
    email,
    password,
    name,
    callbackURL: "/dashboard"
  });
};

export const signOut = async () => {
  return await authClient.signOut({
    callbackURL: "/login"
  });
};
`;

export const authHandlerTemplate = `import { Hono } from "hono";
import { auth } from "./auth";

const authRouter = new Hono();

// Mount Better-Auth handlers
authRouter.on(["POST", "GET"], "/*", (c) => {
  return auth.handler(c.req.raw);
});

export default authRouter;
`;

// ── Clerk Auth variant ───────────────────────────────────────────────
// Uses @clerk/backend (Hono middleware) + @clerk/clerk-react.
// Requires CLERK_SECRET_KEY (server) and VITE_CLERK_PUBLISHABLE_KEY (client) in .env.
export const clerkAuthTsTemplate = `import { clerkMiddleware } from "@clerk/backend/hono";

// Mount on your Hono app:  app.use("*", clerkMiddleware());
// Clerk session is then available in handlers via getAuth(c) from "@clerk/backend/hono".
export { clerkMiddleware };
`;

export const clerkAuthClientTemplate = `import { ClerkProvider, useAuth, useUser, useClerk } from "@clerk/clerk-react";

// Read publishable key from Vite env (set VITE_CLERK_PUBLISHABLE_KEY in .env).
export const clerkPublishableKey =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_CLERK_PUBLISHABLE_KEY) || "";

// Wrap your app with <ClerkProvider publishableKey={clerkPublishableKey}>.
export { ClerkProvider, useAuth, useUser, useClerk };
`;

export const clerkAuthHandlerTemplate = `import { Hono } from "hono";
import { clerkMiddleware, getAuth } from "@clerk/backend/hono";

const authRouter = new Hono();
authRouter.use("*", clerkMiddleware());

// Example protected endpoint — Clerk attaches auth to the context.
authRouter.get("/me", (c) => {
  const auth = getAuth(c);
  if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);
  return c.json({ userId: auth.userId });
});

export default authRouter;
`;

// ── No-Auth / API-Key-Only variant ───────────────────────────────────
export const noAuthHandlerTemplate = `import { Hono } from "hono";

// Auth is disabled (No Auth / API Key Only selected).
// For API-Key-Only: validate c.req.header("x-api-key") against a server secret here
// and reject with 401 on mismatch.
const authRouter = new Hono();

authRouter.get("/me", (c) => c.json({ user: null }));

export default authRouter;
`;
