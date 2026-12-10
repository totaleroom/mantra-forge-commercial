import { and, eq } from 'drizzle-orm';
import { db, member } from '../db/index.js';

/** Returns true when the user belongs to the workspace (multi-tenant boundary). */
export async function userHasWorkspaceAccess(
  userId: string,
  workspaceId: string
): Promise<boolean> {
  if (!userId || !workspaceId) return false;
  const row = db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.workspaceId, workspaceId)))
    .get();
  return !!row;
}
