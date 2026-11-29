import { Hono } from "hono";
import { auth, prisma } from "../auth.js";
import crypto from "crypto";
import { devStore } from "../lib/dev-store.js";
import { verifyTOTP } from "../lib/totp.js";
import { timingSafeEqualString } from "../lib/crypto.js";
import { signSessionToken, resolveBetterAuthSecret, SESSION_COOKIE_NAME, ADMIN_SESSION_MAX_AGE_SECONDS } from "../lib/session.js";
import { CANONICAL_SUPERADMIN_EMAIL } from "../lib/superadmin.js";
import { setCookie } from "hono/cookie";
import { adminBypassLimiter, hashKey } from "../lib/concurrency/rateLimiter.js";

export const authRouter = new Hono();

authRouter.get("/api/dev/last-reset-link", (c) => {
  if (process.env.NODE_ENV === "production") {
    return c.json({ error: "Not available in production" }, 403);
  }
  return c.json({ lastResetLink: devStore.lastResetLink });
});

// POST /api/admin/verify-totp — emergency superadmin recovery gateway.
// Restricted to the canonical superadmin email. Never auto-creates or
// elevates arbitrary accounts. Bypass key + TOTP compared in constant time.
authRouter.post("/api/admin/verify-totp", async (c) => {
  try {
    const xff = c.req.header("x-forwarded-for");
    const ip = xff?.split(",")[0]?.trim() || "127.0.0.1";
    const limit = adminBypassLimiter.consume(hashKey(`admin-bypass:${ip}`), 1);
    if (!limit.ok) {
      const retryAfterSec = Math.max(1, Math.ceil(limit.retryAfterMs / 1000));
      c.header("Retry-After", String(retryAfterSec));
      return c.json({ error: "Too many attempts. Please try again later." }, 429);
    }

    const { email, code } = await c.req.json();
    if (!email || !code) {
      return c.json({ error: "Email and verification code are required" }, 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== CANONICAL_SUPERADMIN_EMAIL) {
      return c.json({ error: "Forbidden" }, 403);
    }

    const bypassKey = process.env.ADMIN_BYPASS_KEY;
    if (!bypassKey) {
      console.error("[TOTP Verify] ADMIN_BYPASS_KEY is not configured");
      return c.json({ error: "Admin bypass is not configured" }, 500);
    }

    const totpSecret = process.env.ADMIN_TOTP_SECRET;
    const codeTrim = String(code).trim();
    const bypassValid = timingSafeEqualString(codeTrim, bypassKey);
    const totpValid = totpSecret ? verifyTOTP(codeTrim, totpSecret.trim()) : false;
    if (!bypassValid && !totpValid) {
      return c.json({ error: "Invalid verification code" }, 401);
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (!user) {
      return c.json({ error: "Superadmin account not found" }, 404);
    }

    let cookieSecret: string;
    try {
      cookieSecret = resolveBetterAuthSecret();
    } catch {
      console.error("[TOTP Verify] BETTER_AUTH_SECRET is not configured");
      return c.json({ error: "Server auth is not configured" }, 500);
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000);
    const signedToken = signSessionToken(token, cookieSecret);

    await prisma.$transaction(async (tx) => {
      await tx.session.create({
        data: {
          token,
          userId: user.id,
          expiresAt,
          ipAddress: c.req.header("x-forwarded-for") || null,
          userAgent: c.req.header("user-agent") || "Emergency Override Gateway",
        },
      });
      if (user.role !== "admin") {
        await tx.user.update({
          where: { id: user.id },
          data: { role: "admin" },
        });
      }
    });

    setCookie(c, SESSION_COOKIE_NAME, signedToken, {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Lax",
      maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    });

    return c.json({
      success: true,
      user: { id: user.id, email: user.email, name: user.name, role: "admin" },
    });
  } catch (err: any) {
    console.error("[TOTP Verify] Error:", err.message);
    return c.json({ error: "Verification failed" }, 500);
  }
});

// better-auth handler mount (registered after the explicit admin route above).
authRouter.on(["POST", "GET"], "/api/auth/*", (c) => {
  return auth.handler(c.req.raw);
});
