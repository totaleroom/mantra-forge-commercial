import { Hono } from 'hono';
import crypto from 'node:crypto';
import { and, count, eq, ne } from 'drizzle-orm';
import { auth, db, ensureSqliteSchemaReady } from '../auth.js';
import { session as sessionTable, user as userTable } from '../db/index.js';
import { devStore } from '../lib/dev-store.js';
import { verifyTOTP } from '../lib/totp.js';
import { timingSafeEqualString } from '../lib/crypto.js';
import {
  ADMIN_SESSION_MAX_AGE_SECONDS,
  isBetterAuthSecretConfigured,
  resolveBetterAuthSecret,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '../lib/session.js';
import {
  CANONICAL_SUPERADMIN_EMAIL,
  isWhitelistedSuperadminEmail,
  syncSuperadminUserRecord,
} from '../lib/superadmin.js';
import { loadDevFlags } from './admin/configStore.js';
import { setCookie } from 'hono/cookie';
import { adminBypassLimiter, hashKey } from '../lib/concurrency/rateLimiter.js';
import { enqueueWrite } from '../lib/concurrency/writeQueue.js';
import { logSystemEventSync } from '../lib/systemLogger.js';
import { isProductionEnv } from '../lib/runtimeEnv.js';

export const authRouter = new Hono();

authRouter.get('/api/dev/last-reset-link', (c) => {
  if (isProductionEnv()) {
    return c.json({ error: 'Not available in production' }, 403);
  }
  return c.json({ lastResetLink: devStore.lastResetLink });
});

authRouter.get('/api/auth/diagnostics', async (c) => {
  let adminCount = 0;
  let userCount = 0;
  try {
    const [aRow] = await db
      .select({ value: count() })
      .from(userTable)
      .where(eq(userTable.role, 'admin'));
    const [uRow] = await db.select({ value: count() }).from(userTable);
    adminCount = aRow?.value ?? 0;
    userCount = uRow?.value ?? 0;
  } catch {
    // DB unavailable
  }

  const forwardedProto = c.req.header('x-forwarded-proto') || '';
  const tlsActive =
    forwardedProto === 'https' || (process.env.BETTER_AUTH_URL || '').startsWith('https://');
  const smtpConfigured = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
  const githubOAuthEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
  );
  const adminBypassConfigured = Boolean(process.env.ADMIN_BYPASS_KEY?.trim());
  const canClaimFirstAdmin = adminCount === 0 && !adminBypassConfigured;

  return c.json({
    ok: true,
    emailPasswordEnabled: true,
    emailVerificationRequired: process.env.REQUIRE_EMAIL_VERIFICATION === 'true',
    githubOAuthEnabled,
    smtpConfigured,
    secretConfigured: isBetterAuthSecretConfigured(),
    tlsActive,
    hasAdminAccount: adminCount > 0,
    totalUsers: userCount,
    canClaimFirstAdmin,
  });
});

authRouter.post('/api/auth/claim-admin', async (c) => {
  if (process.env.ADMIN_BYPASS_KEY?.trim()) {
    return c.json(
      { error: 'First-run admin claim is disabled when ADMIN_BYPASS_KEY is set.' },
      403
    );
  }

  const session = await (auth as any).api
    .getSession({ headers: c.req.raw.headers })
    .catch(() => null);
  if (!session?.user?.id || !session.user.email) {
    return c.json({ error: 'Sign in first to claim the initial workspace admin role.' }, 401);
  }

  try {
    const promoted = await enqueueWrite(async () =>
      db.transaction((tx) => {
        const [existingRow] = tx
          .select({ value: count() })
          .from(userTable)
          .where(eq(userTable.role, 'admin'))
          .all();
        if ((existingRow?.value ?? 0) > 0) {
          return { ok: false as const, reason: 'An admin account already exists.' };
        }
        const [updated] = tx
          .update(userTable)
          .set({
            role: 'admin',
            subscriptionTier: 'team',
            subscriptionStatus: 'active',
            accountStatus: 'active',
            updatedAt: new Date(),
          })
          .where(eq(userTable.id, session.user.id))
          .returning({
            id: userTable.id,
            email: userTable.email,
            name: userTable.name,
            role: userTable.role,
          })
          .all();
        return updated
          ? { ok: true as const, user: updated }
          : { ok: false as const, reason: 'User not found.' };
      })
    );

    if (!promoted.ok) {
      return c.json({ error: promoted.reason }, 409);
    }

    await syncSuperadminUserRecord(promoted.user.email).catch(() => {});
    logSystemEventSync({
      level: 'info',
      source: 'auth',
      message: `First-run admin claimed by ${promoted.user.email}`,
      userId: promoted.user.id,
      path: '/api/auth/claim-admin',
    });

    return c.json({ success: true, user: promoted.user });
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to claim admin role' }, 500);
  }
});

authRouter.post('/api/admin/verify-totp', async (c) => {
  try {
    const xff = c.req.header('x-forwarded-for');
    const ip = xff?.split(',')[0]?.trim() || '127.0.0.1';
    const limit = adminBypassLimiter.consume(hashKey(`admin-bypass:${ip}`), 1);
    if (!limit.ok) {
      const retryAfterSec = Math.max(1, Math.ceil(limit.retryAfterMs / 1000));
      c.header('Retry-After', String(retryAfterSec));
      return c.json({ error: 'Too many attempts. Please try again later.' }, 429);
    }

    const { email, code } = await c.req.json<Record<string, any>>();
    if (!email || !code) {
      return c.json({ error: 'Email and verification code are required' }, 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (normalizedEmail !== CANONICAL_SUPERADMIN_EMAIL) {
      return c.json({ error: 'Forbidden' }, 403);
    }

    const bypassKey = process.env.ADMIN_BYPASS_KEY;
    if (!bypassKey) {
      console.error('[TOTP Verify] ADMIN_BYPASS_KEY is not configured');
      return c.json({ error: 'Admin bypass is not configured' }, 500);
    }

    const totpSecret = process.env.ADMIN_TOTP_SECRET;
    const codeTrim = String(code).trim();
    const bypassValid = timingSafeEqualString(codeTrim, bypassKey);
    const totpValid = totpSecret ? verifyTOTP(codeTrim, totpSecret.trim()) : false;
    if (!bypassValid && !totpValid) {
      logSystemEventSync({
        level: 'warn',
        source: 'auth',
        message: 'Failed superadmin recovery attempt',
        path: '/api/admin/verify-totp',
      });
      return c.json({ error: 'Invalid verification code' }, 401);
    }

    const foundUser = db.select().from(userTable).where(eq(userTable.email, normalizedEmail)).get();
    if (!foundUser) {
      return c.json({ error: 'Superadmin account not found' }, 404);
    }

    let cookieSecret: string;
    try {
      cookieSecret = resolveBetterAuthSecret();
    } catch {
      console.error('[TOTP Verify] BETTER_AUTH_SECRET is not configured');
      return c.json({ error: 'Server auth is not configured' }, 500);
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000);
    const signedToken = signSessionToken(token, cookieSecret);

    await enqueueWrite(async () =>
      db.transaction((tx) => {
        tx.insert(sessionTable)
          .values({
            token,
            userId: foundUser.id,
            expiresAt,
            ipAddress: c.req.header('x-forwarded-for') || null,
            userAgent: c.req.header('user-agent') || 'Emergency Override Gateway',
          })
          .run();
        if (foundUser.role !== 'admin') {
          tx.update(userTable)
            .set({ role: 'admin', accountStatus: 'active', updatedAt: new Date() })
            .where(eq(userTable.id, foundUser.id))
            .run();
        }
      })
    );

    const isHttps = isProductionEnv() || c.req.header('x-forwarded-proto') === 'https';

    setCookie(c, SESSION_COOKIE_NAME, signedToken, {
      path: '/',
      httpOnly: true,
      secure: isHttps,
      sameSite: 'Lax',
      maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    });

    logSystemEventSync({
      level: 'info',
      source: 'auth',
      message: `Superadmin recovery session issued for ${foundUser.email}`,
      userId: foundUser.id,
      path: '/api/admin/verify-totp',
    });

    return c.json({
      success: true,
      user: {
        id: foundUser.id,
        email: foundUser.email,
        name: foundUser.name,
        role: 'admin',
      },
    });
  } catch (err: any) {
    console.error('[TOTP Verify] Error:', err.message);
    return c.json({ error: 'Verification failed' }, 500);
  }
});

function rewriteSetCookieForHttpsIframe(cookieHeader: string): string {
  let out = cookieHeader;
  if (/;\s*SameSite=Lax/i.test(out)) {
    out = out.replace(/;\s*SameSite=Lax/i, '; SameSite=None');
  } else if (!/;\s*SameSite=/i.test(out)) {
    out += '; SameSite=None';
  }
  if (!/;\s*Secure\b/i.test(out)) {
    out += '; Secure';
  }
  if (!/;\s*Partitioned\b/i.test(out)) {
    out += '; Partitioned';
  }
  return out;
}

authRouter.on(['POST', 'GET'], '/api/auth/*', async (c) => {
  await ensureSqliteSchemaReady();

  const reqPath = c.req.path;
  const isSignUp = reqPath.endsWith('/sign-up/email');
  const isSignIn = reqPath.endsWith('/sign-in/email');
  const isGetSession = reqPath.endsWith('/get-session');

  let attemptedEmail = '';
  const forwardReq: Request = c.req.raw;
  if ((isSignUp || isSignIn) && c.req.method === 'POST') {
    try {
      const rawText = await c.req.raw.clone().text();
      const parsed = JSON.parse(rawText);
      if (typeof parsed?.email === 'string') {
        attemptedEmail = parsed.email.trim().toLowerCase();
      }
    } catch {
      // ignore non-json body
    }
  }

  const res = await auth.handler(forwardReq);

  let finalResponse: Response = res;
  if (res.ok && (isSignUp || isSignIn) && attemptedEmail) {
    try {
      let patchedFields: Record<string, any> | null = null;
      if (isWhitelistedSuperadminEmail(attemptedEmail)) {
        await syncSuperadminUserRecord(attemptedEmail);
        patchedFields = {
          role: 'admin',
          accountStatus: 'active',
          subscriptionTier: 'team',
          memberType: 'team',
          emailVerified: true,
        };
      } else if (isSignUp) {
        const flags = loadDevFlags();
        if (flags?.global?.requireAdminActivation === true) {
          await enqueueWrite(async () =>
            db.transaction((tx) => {
              tx.update(userTable)
                .set({ accountStatus: 'pending', updatedAt: new Date() })
                .where(and(eq(userTable.email, attemptedEmail), ne(userTable.role, 'admin')))
                .run();
            })
          );
          patchedFields = { accountStatus: 'pending' };
        }
      }

      if (patchedFields) {
        const cloned = res.clone();
        const payload: any = await cloned.json().catch(() => null);
        if (
          payload &&
          typeof payload === 'object' &&
          payload.user &&
          typeof payload.user === 'object'
        ) {
          Object.assign(payload.user, patchedFields);
          const headers = new Headers(res.headers);
          headers.delete('content-length');
          finalResponse = new Response(JSON.stringify(payload), {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        }
      }
    } catch (syncErr) {
      console.warn('[Auth] Post-auth status sync warning:', syncErr);
    }
  }

  if (res.ok && isGetSession) {
    try {
      const cloned = res.clone();
      const payload: any = await cloned.json().catch(() => null);
      const email = String(payload?.user?.email || '')
        .trim()
        .toLowerCase();
      if (email && isWhitelistedSuperadminEmail(email)) {
        if (payload.user.role !== 'admin' || payload.user.accountStatus !== 'active') {
          await syncSuperadminUserRecord(email);
          payload.user.role = 'admin';
          payload.user.accountStatus = 'active';
          payload.user.subscriptionTier = 'team';
          payload.user.memberType = 'team';
          payload.user.emailVerified = true;
          const headers = new Headers(res.headers);
          headers.delete('content-length');
          finalResponse = new Response(JSON.stringify(payload), {
            status: res.status,
            statusText: res.statusText,
            headers,
          });
        }
      }
    } catch {
      // keep original response
    }
  }

  const origin = c.req.header('origin') || '';
  const forwardedProto = (c.req.header('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isHttpsRequest =
    forwardedProto === 'https' ||
    origin.startsWith('https://') ||
    Boolean(process.env.K_SERVICE && (process.env.APP_URL || '').startsWith('https://'));

  const getSetCookie = (finalResponse.headers as Headers & { getSetCookie?: () => string[] })
    .getSetCookie;
  const rawSetCookies =
    typeof getSetCookie === 'function' ? getSetCookie.call(finalResponse.headers) : [];

  if (!isHttpsRequest || rawSetCookies.length === 0) {
    return finalResponse;
  }

  const nextHeaders = new Headers(finalResponse.headers);
  nextHeaders.delete('set-cookie');
  for (const cookie of rawSetCookies) {
    nextHeaders.append('set-cookie', rewriteSetCookieForHttpsIframe(cookie));
  }

  return new Response(finalResponse.body, {
    status: finalResponse.status,
    statusText: finalResponse.statusText,
    headers: nextHeaders,
  });
});
