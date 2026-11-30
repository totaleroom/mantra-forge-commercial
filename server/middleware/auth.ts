import { auth } from "../auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { isMcpEligible } from "../lib/tierResolver.js";
import { getCookie } from "hono/cookie";
import { SESSION_COOKIE_NAME } from "../lib/session.js";
import {
  getSession,
  setSession,
  invalidate,
} from "../lib/concurrency/sessionCache.js";
import type { CachedSession } from "../lib/concurrency/sessionCache.js";

async function loadSession(c: any) {
  return await auth.api.getSession({ headers: c.req.raw.headers });
}

type ResolvedSession = { user: any; session: any } | null;

/**
 * Resolve the request session, consulting the short-TTL SessionCache first.
 * On a hit the Better-Auth -> Prisma lookup is skipped entirely (breaks the
 * per-call DB serialization on the BYOK proxy). On a miss the existing
 * validation runs and the result is cached for ~30s.
 */
async function resolveSession(c: any): Promise<ResolvedSession> {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (token) {
    const cached = getSession(token);
    if (cached) {
      return { user: cached.user, session: cached.session };
    }
  }

  const session = await loadSession(c);
  if (session && token) {
    const expiresAtMs = session.session?.expiresAt
      ? new Date(session.session.expiresAt).getTime()
      : Date.now() + 30_000;
    const cachedValue: CachedSession = {
      userId: session.user?.id ?? "",
      // Best-effort: workspaceId is not on the session row. Routes re-resolve
      // the caller's memberships per query so multi-tenant isolation is never
      // bypassed by this cache. An optional x-workspace-id header is honored
      // when the client selects a workspace explicitly.
      workspaceId: c.req.header("x-workspace-id") || null,
      role: session.user?.role || "member",
      expiresAt: expiresAtMs,
      user: session.user,
      session: session.session,
    };
    setSession(token, cachedValue);
  }
  return session;
}

export const authMiddleware = async (c: any, next: any) => {
  const session = await resolveSession(c);
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const status = String(session.user?.accountStatus || "active").toLowerCase();
  if (!isSuperAdminUser(session.user) && status !== "active") {
    return c.json(
      {
        error:
          status === "pending"
            ? "Akun Anda sedang menunggu aktivasi oleh Admin."
            : "Akun Anda sedang ditangguhkan. Hubungi Admin untuk aktivasi kembali.",
        code: "ACCOUNT_NOT_ACTIVE",
        accountStatus: status,
      },
      403,
    );
  }
  c.set("user", session.user);
  c.set("session", session.session);
  return await next();
};

export const requireSuperAdmin = async (c: any, next: any) => {
  const session = await resolveSession(c);
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", session.user);
  c.set("session", session.session);
  if (!isSuperAdminUser(session.user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  return await next();
};

/**
 * Best-effort session cache invalidation on logout. Mounted on the Better-Auth
 * sign-out path; lets the upstream handler run first (so the server session
 * row is actually revoked by Better-Auth) and then drops the cache entry keyed
 * by the request's signed cookie. If a logout ever bypasses this hook, the
 * ~30s SessionCache TTL is the revocation safety net.
 */
export const sessionLogoutInvalidator = async (c: any, next: any) => {
  await next();
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (token) invalidate(token);
};

export { isSuperAdminUser, isMcpEligible };
