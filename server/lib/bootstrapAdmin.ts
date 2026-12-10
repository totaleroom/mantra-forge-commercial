import { eq } from 'drizzle-orm';
import { db, user } from '../db/index.js';
import { isProductionEnv } from './runtimeEnv.js';
import {
  CANONICAL_SUPERADMIN_EMAIL,
  SUPERADMIN_EMAILS,
  syncSuperadminUserRecord,
} from './superadmin.js';

/**
 * Ensures the canonical superadmin exists after DB initialization.
 * Idempotent — safe on every server boot.
 */
export async function ensureSuperadminBootstrapped(): Promise<void> {
  if (process.env.AUTO_BOOTSTRAP_ADMIN !== 'true') {
    await syncAllWhitelistedSuperadmins();
    return;
  }

  const existing = db
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, CANONICAL_SUPERADMIN_EMAIL))
    .get();

  if (existing) {
    await syncSuperadminUserRecord(CANONICAL_SUPERADMIN_EMAIL);
    await syncAllWhitelistedSuperadmins();
    return;
  }

  const bootstrapPassword = process.env.ADMIN_BYPASS_KEY?.trim();
  if (!bootstrapPassword) {
    if (isProductionEnv()) {
      console.error(
        '[Bootstrap] ADMIN_BYPASS_KEY is required to create the superadmin in production'
      );
      return;
    }
    console.warn(
      '[Bootstrap] ADMIN_BYPASS_KEY unset — skipping superadmin auto sign-up (set in dev to bootstrap)'
    );
    return;
  }

  const port = Number(process.env.PORT) || 3000;
  const loopbackBase = `http://127.0.0.1:${port}`;
  const originHeader = (process.env.BETTER_AUTH_URL || loopbackBase).replace(/\/$/, '');

  try {
    const res = await fetch(`${loopbackBase}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: originHeader,
      },
      body: JSON.stringify({
        email: CANONICAL_SUPERADMIN_EMAIL,
        password: bootstrapPassword,
        name: 'Mantra Admin',
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.warn(`[Bootstrap] Superadmin sign-up failed (${res.status}): ${body.slice(0, 200)}`);
      return;
    }

    await syncSuperadminUserRecord(CANONICAL_SUPERADMIN_EMAIL);
    console.log(`[Bootstrap] Created superadmin ${CANONICAL_SUPERADMIN_EMAIL}`);
    await syncAllWhitelistedSuperadmins();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Bootstrap] Superadmin bootstrap skipped: ${msg}`);
  }
}

async function syncAllWhitelistedSuperadmins(): Promise<void> {
  for (const email of SUPERADMIN_EMAILS) {
    await syncSuperadminUserRecord(email);
  }
}
