import { prisma } from "../auth.js";

/** Returns true when the user belongs to the workspace (multi-tenant boundary). */
export async function userHasWorkspaceAccess(
  userId: string,
  workspaceId: string,
): Promise<boolean> {
  if (!userId || !workspaceId) return false;
  const row = await prisma.member.findFirst({
    where: { userId, workspaceId },
    select: { id: true },
  });
  return !!row;
}
