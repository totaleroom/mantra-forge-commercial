import { and, desc, eq, inArray, lt } from 'drizzle-orm';
import { contextPack, db, generatedFile, member, workspace } from '../db/index.js';
import { saveActivePackForUser } from '../lib/activePackStore.js';
import { enqueueWrite } from '../lib/concurrency/writeQueue.js';
import { isSuperAdminUser } from '../lib/superadmin.js';
import { loadRuntimeTierFeatures } from '../lib/tierConfig.js';
import { resolveBillingTier } from '../lib/tierResolver.js';

export class PacksServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'PacksServiceError';
    this.status = status;
  }
}

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanupAt = 0;

function runExpiredPackCleanup(workspaceIds: string[]): void {
  if (workspaceIds.length === 0) return;
  const now = new Date();
  try {
    db.delete(contextPack)
      .where(and(inArray(contextPack.workspaceId, workspaceIds), lt(contextPack.expiresAt, now)))
      .run();
  } catch (err: unknown) {
    console.error(
      '[PacksService] Expired pack cleanup error:',
      err instanceof Error ? err.message : err
    );
  }
}

export function resolveUserWorkspaceIds(userId: string): string[] {
  if (!userId) return [];
  const memberships = db
    .select({ workspaceId: member.workspaceId })
    .from(member)
    .where(eq(member.userId, userId))
    .all();
  return memberships.map((m) => m.workspaceId);
}

export function listPacksForUser(userId: string, requestedWorkspaceId = '') {
  const workspaceIds = resolveUserWorkspaceIds(userId);
  if (workspaceIds.length === 0) return [];

  if (Date.now() - lastCleanupAt > CLEANUP_INTERVAL_MS) {
    lastCleanupAt = Date.now();
    runExpiredPackCleanup(workspaceIds);
  }

  const targetWorkspaceIds =
    requestedWorkspaceId && workspaceIds.includes(requestedWorkspaceId)
      ? [requestedWorkspaceId]
      : workspaceIds;

  return db
    .select({
      id: contextPack.id,
      workspaceId: contextPack.workspaceId,
      projectName: contextPack.projectName,
      oneLiner: contextPack.oneLiner,
      mode: contextPack.mode,
      idea: contextPack.idea,
      preferences: contextPack.preferences,
      createdAt: contextPack.createdAt,
      updatedAt: contextPack.updatedAt,
      expiresAt: contextPack.expiresAt,
    })
    .from(contextPack)
    .where(inArray(contextPack.workspaceId, targetWorkspaceIds))
    .orderBy(desc(contextPack.createdAt))
    .all();
}

export function getPackForUser(userId: string, packId: string) {
  const workspaceIds = resolveUserWorkspaceIds(userId);
  const packRow = db.select().from(contextPack).where(eq(contextPack.id, packId)).get();
  if (!packRow || !workspaceIds.includes(packRow.workspaceId)) {
    throw new PacksServiceError('Forbidden or Not Found', 403);
  }
  const files = db.select().from(generatedFile).where(eq(generatedFile.packId, packRow.id)).all();
  return { ...packRow, files };
}

export async function savePackForUser(
  currentUser: {
    id: string;
    name?: string | null;
    email?: string | null;
    role?: string | null;
    subscriptionTier?: string | null;
    memberType?: string | null;
  },
  body: {
    workspaceId?: string;
    projectName?: string;
    oneLiner?: string;
    mode?: string;
    idea?: string;
    preferences?: string;
    branch?: string;
    files?: Record<string, unknown>;
  }
) {
  if (!isSuperAdminUser(currentUser)) {
    const tier = resolveBillingTier(currentUser);
    const features = loadRuntimeTierFeatures() as Record<string, { packHistory?: boolean }>;
    const tierFeatures = features[tier];
    if (!tierFeatures || tierFeatures.packHistory === false) {
      throw new PacksServiceError(
        'Pack history persistence requires a Pro or Team subscription.',
        403
      );
    }
  }

  const memberships = db.select().from(member).where(eq(member.userId, currentUser.id)).all();
  const ownedWorkspaceIds = memberships.filter((m) => m.role === 'owner').map((m) => m.workspaceId);

  let workspaceId: string | undefined;
  if (body.workspaceId && memberships.some((m) => m.workspaceId === body.workspaceId)) {
    workspaceId = body.workspaceId;
  } else if (ownedWorkspaceIds.length > 0) {
    workspaceId = ownedWorkspaceIds[0];
  } else if (memberships.length > 0) {
    workspaceId = memberships[0].workspaceId;
  }

  if (!workspaceId) {
    const ws = await enqueueWrite(async () =>
      db.transaction((tx) => {
        const created = tx
          .insert(workspace)
          .values({
            name: `${currentUser.name || 'My'}'s Workspace`,
            ownerId: currentUser.id,
          })
          .returning()
          .get();
        tx.insert(member)
          .values({
            userId: currentUser.id,
            workspaceId: created.id,
            role: 'owner',
          })
          .run();
        return created;
      })
    );
    workspaceId = ws.id;
  }

  const resolvedWsId = workspaceId;
  const projectName = body.projectName || 'Unnamed Project';
  const branchName = body.branch || 'main';

  const existing = db
    .select()
    .from(contextPack)
    .where(and(eq(contextPack.workspaceId, resolvedWsId), eq(contextPack.projectName, projectName)))
    .get();

  const expiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const filesInput = Object.entries(body.files || {}).map(([key, content]) => ({
    branch: branchName,
    key,
    filename: key.endsWith('.md') || key.endsWith('.ts') || key.startsWith('.') ? key : `${key}.ts`,
    content: typeof content === 'string' ? content : JSON.stringify(content),
  }));

  return await enqueueWrite(async () =>
    db.transaction((tx) => {
      let row;
      if (existing) {
        tx.delete(generatedFile)
          .where(and(eq(generatedFile.packId, existing.id), eq(generatedFile.branch, branchName)))
          .run();
        row = tx
          .update(contextPack)
          .set({
            oneLiner: body.oneLiner || existing.oneLiner,
            mode: body.mode || existing.mode,
            idea: body.idea || existing.idea,
            preferences: body.preferences || existing.preferences,
            expiresAt,
          })
          .where(eq(contextPack.id, existing.id))
          .returning()
          .get();
      } else {
        row = tx
          .insert(contextPack)
          .values({
            workspaceId: resolvedWsId,
            projectName,
            oneLiner: body.oneLiner || '',
            mode: body.mode || 'app',
            idea: body.idea || '',
            preferences: body.preferences || '',
            expiresAt,
          })
          .returning()
          .get();
      }

      if (filesInput.length > 0) {
        tx.insert(generatedFile)
          .values(filesInput.map((f) => ({ ...f, packId: row.id })))
          .run();
      }

      const files = tx.select().from(generatedFile).where(eq(generatedFile.packId, row.id)).all();
      return { ...row, files };
    })
  );
}

export async function deletePackForUser(userId: string, packId: string): Promise<void> {
  const workspaceIds = resolveUserWorkspaceIds(userId);
  const pack = db.select().from(contextPack).where(eq(contextPack.id, packId)).get();
  if (!pack || !workspaceIds.includes(pack.workspaceId)) {
    throw new PacksServiceError('Forbidden or Not Found', 403);
  }

  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(contextPack).where(eq(contextPack.id, packId)).run();
    })
  );
}

export function syncPackToMcpStore(
  userId: string,
  input: {
    packId?: string;
    projectName?: string;
    files?: Record<string, string>;
    meta?: Record<string, unknown>;
  }
) {
  let payload: Record<string, unknown> = {
    projectName: input.projectName || 'Mantra Project',
    files: input.files || {},
    meta: input.meta || {},
    syncedAt: new Date().toISOString(),
  };

  if (input.packId) {
    const pack = getPackForUser(userId, input.packId);
    const fileMap = Object.fromEntries(pack.files.map((f) => [f.key || f.filename, f.content]));
    payload = {
      id: pack.id,
      projectName: pack.projectName,
      oneLiner: pack.oneLiner,
      mode: pack.mode,
      idea: pack.idea,
      files: fileMap,
      syncedAt: new Date().toISOString(),
    };
  }

  saveActivePackForUser(userId, payload);
  return { ok: true, projectName: String(payload.projectName), syncedAt: String(payload.syncedAt) };
}
