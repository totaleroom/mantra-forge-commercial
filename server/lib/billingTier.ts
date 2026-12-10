import { and, eq } from 'drizzle-orm';
import { db, member, user, workspace } from '../db/index.js';

export type SubscriptionTier = 'free' | 'pro' | 'team';

/** Apply subscription tier to user + owner workspace (SQLite-safe synchronous transaction). */
export async function applySubscriptionToUser(
  email: string,
  tier: SubscriptionTier,
  status = 'active'
): Promise<{ ok: true; userId: string } | { ok: false; reason: string }> {
  const foundUser = db.select().from(user).where(eq(user.email, email.trim())).get();

  if (!foundUser) {
    return { ok: false, reason: `User not found for email: ${email}` };
  }

  db.transaction((tx) => {
    tx.update(user)
      .set({
        subscriptionTier: tier,
        subscriptionStatus: status,
        memberType: tier,
      })
      .where(eq(user.id, foundUser.id))
      .run();

    const membership = tx
      .select()
      .from(member)
      .where(and(eq(member.userId, foundUser.id), eq(member.role, 'owner')))
      .get();

    if (membership) {
      tx.update(workspace)
        .set({
          subscriptionTier: tier,
          subscriptionStatus: status,
          memberType: tier,
        })
        .where(eq(workspace.id, membership.workspaceId))
        .run();
    }
  });

  return { ok: true, userId: foundUser.id };
}
