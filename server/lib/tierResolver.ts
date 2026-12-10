import { isSuperAdminUser } from './superadmin.js';

export type Tier = 'free' | 'pro' | 'team' | 'admin';

type TieredUser = {
  role?: string | null;
  email?: string | null;
  subscriptionTier?: string | null;
  memberType?: string | null;
};

/** UI/feature-gating resolution — prefers subscriptionTier. */
export function resolveUserTier(user: TieredUser): Tier {
  if (isSuperAdminUser(user)) return 'admin';
  const tier = user.subscriptionTier || user.memberType || 'free';
  if (tier === 'team') return 'team';
  if (tier === 'pro') return 'pro';
  return 'free';
}

/** Billing/entitlement resolution — prefers memberType. */
export function resolveBillingTier(user: TieredUser): Tier {
  if (isSuperAdminUser(user)) return 'admin';
  const tier = user.memberType || user.subscriptionTier || 'free';
  if (tier === 'team') return 'team';
  if (tier === 'pro') return 'pro';
  return 'free';
}

export function isMcpEligible(user: TieredUser): boolean {
  if (isSuperAdminUser(user)) return true;
  const tier = resolveBillingTier(user);
  return tier === 'team' || tier === 'pro';
}
