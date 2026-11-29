import { prisma } from "../auth.js";

const DEFAULT_SUPERADMIN_EMAILS = ["admin@mantra.com", "yuradhyan@gmail.com"];

const envList = (process.env.SUPERADMIN_EMAILS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const SUPERADMIN_EMAILS: readonly string[] = Object.freeze(
  envList.length ? envList : DEFAULT_SUPERADMIN_EMAILS.map((e) => e.toLowerCase())
);

export const CANONICAL_SUPERADMIN_EMAIL = "admin@mantra.com";

export const SUPERADMIN_DB_ROLE = "admin";
export const SUPERADMIN_DB_TIER = "team";

export function isWhitelistedSuperadminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return SUPERADMIN_EMAILS.includes(email.toLowerCase());
}

export function isSuperAdminUser(
  user: { role?: string | null; email?: string | null } | null | undefined
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return isWhitelistedSuperadminEmail(user.email);
}

/** Align DB role/tier with whitelist so admin UI matches runtime gates. */
export async function syncSuperadminUserRecord(email: string): Promise<void> {
  const normalized = email.toLowerCase();
  if (!SUPERADMIN_EMAILS.includes(normalized)) return;

  const existing = await prisma.user.findUnique({
    where: { email: normalized },
    select: { id: true, role: true, subscriptionTier: true },
  });
  if (!existing) return;

  if (
    existing.role === SUPERADMIN_DB_ROLE &&
    existing.subscriptionTier === SUPERADMIN_DB_TIER
  ) {
    return;
  }

  await prisma.user.update({
    where: { id: existing.id },
    data: {
      role: SUPERADMIN_DB_ROLE,
      emailVerified: true,
      subscriptionTier: SUPERADMIN_DB_TIER,
      memberType: SUPERADMIN_DB_TIER,
    },
  });
  console.log(`[Bootstrap] Synced superadmin ${normalized} → admin/team`);
}
