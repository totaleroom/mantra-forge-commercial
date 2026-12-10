import { eq } from 'drizzle-orm';
import { db, user as userTable } from '../db/index.js';

const DEFAULT_SUPERADMIN_EMAILS = ['admin@mantra.com', 'yuradhyan@gmail.com'];

const envList = (process.env.SUPERADMIN_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const SUPERADMIN_EMAILS: readonly string[] = Object.freeze(
  Array.from(new Set([...DEFAULT_SUPERADMIN_EMAILS.map((e) => e.toLowerCase()), ...envList]))
);

export const CANONICAL_SUPERADMIN_EMAIL = 'admin@mantra.com';
export const SUPERADMIN_DB_ROLE = 'admin';
export const SUPERADMIN_DB_TIER = 'team';

export function isWhitelistedSuperadminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return SUPERADMIN_EMAILS.includes(email.toLowerCase());
}

export function isSuperAdminUser(
  user: { role?: string | null; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return isWhitelistedSuperadminEmail(user.email);
}

/** Align DB role/tier/status with whitelist so admin UI matches runtime gates. */
export async function syncSuperadminUserRecord(email: string): Promise<void> {
  const normalized = email.toLowerCase();
  if (!SUPERADMIN_EMAILS.includes(normalized)) return;

  const existing = db
    .select({
      id: userTable.id,
      role: userTable.role,
      subscriptionTier: userTable.subscriptionTier,
      accountStatus: userTable.accountStatus,
      emailVerified: userTable.emailVerified,
    })
    .from(userTable)
    .where(eq(userTable.email, normalized))
    .get();

  if (!existing) return;

  if (
    existing.role === SUPERADMIN_DB_ROLE &&
    existing.subscriptionTier === SUPERADMIN_DB_TIER &&
    existing.accountStatus === 'active' &&
    existing.emailVerified === true
  ) {
    return;
  }

  db.update(userTable)
    .set({
      role: SUPERADMIN_DB_ROLE,
      accountStatus: 'active',
      emailVerified: true,
      subscriptionTier: SUPERADMIN_DB_TIER,
      memberType: SUPERADMIN_DB_TIER,
      updatedAt: new Date(),
    })
    .where(eq(userTable.id, existing.id))
    .run();

  console.log(`[Bootstrap] Synced superadmin ${normalized} -> admin/team/active`);
}
