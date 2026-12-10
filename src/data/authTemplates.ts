/**
 * Authentication scaffolding templates (Drizzle + Better Auth default, plus Clerk and No-Auth variants).
 */

export const authTsTemplate = `import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, schema } from "./db/index";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema,
    usePlural: false,
  }),
  emailAndPassword: {
    enabled: true,
  },
  advanced: {
    cookiePrefix: "mantra-auth",
    useSecureCookies: true,
  },
});
`;

export const authClientTemplate = `import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : "",
});

export async function signIn(email: string, password: string) {
  return authClient.signIn.email({
    email,
    password,
    callbackURL: "/studio",
  });
}

export async function signUp(name: string, email: string, password: string) {
  return authClient.signUp.email({
    email,
    password,
    name,
    callbackURL: "/studio",
  });
}

export async function signOut() {
  return authClient.signOut();
}
`;

export const authHandlerTemplate = `import { Hono } from "hono";
import { auth } from "./auth";

const authRouter = new Hono();

authRouter.on(["POST", "GET"], "/*", (c) => {
  return auth.handler(c.req.raw);
});

export default authRouter;
`;

export const clerkAuthTsTemplate = `import { clerkMiddleware } from "@clerk/backend/hono";

export { clerkMiddleware };
`;

export const clerkAuthClientTemplate = `import { ClerkProvider, useAuth, useUser, useClerk } from "@clerk/clerk-react";

export const clerkPublishableKey =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_CLERK_PUBLISHABLE_KEY) || "";

export { ClerkProvider, useAuth, useUser, useClerk };
`;

export const clerkAuthHandlerTemplate = `import { Hono } from "hono";
import { clerkMiddleware, getAuth } from "@clerk/backend/hono";

const authRouter = new Hono();
authRouter.use("*", clerkMiddleware());

authRouter.get("/me", (c) => {
  const auth = getAuth(c);
  if (!auth?.userId) return c.json({ error: "Unauthorized" }, 401);
  return c.json({ userId: auth.userId });
});

export default authRouter;
`;

export const noAuthHandlerTemplate = `import { Hono } from "hono";

const authRouter = new Hono();

authRouter.get("/me", (c) => c.json({ user: null }));

export default authRouter;
`;
