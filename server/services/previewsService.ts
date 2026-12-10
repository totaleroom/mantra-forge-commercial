import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db, previewDeployment } from '../db/index.js';
import { enqueueWrite } from '../lib/concurrency/writeQueue.js';
import {
  buildPreviewBundleFiles,
  createPreviewTarGzBuffer,
  MAX_PREVIEW_GZIP_BYTES,
  PREVIEW_TTL_MS,
  toSafePreviewSlug,
} from '../lib/instaboxBridge.js';

export class PreviewsServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'PreviewsServiceError';
    this.status = status;
  }
}

export async function publishHostedPreview(input: {
  projectName?: string;
  htmlContent: string;
  slug?: string;
  workspaceId?: string | null;
  sessionKey?: string | null;
  origin?: string;
}) {
  const html = String(input.htmlContent || '').trim();
  if (!html || html.length < 30) {
    throw new PreviewsServiceError('HTML preview content is required.', 400);
  }

  const projectName = String(input.projectName || 'Mantra Preview').trim() || 'Mantra Preview';
  const suffix = crypto.randomBytes(3).toString('hex');
  const slug = input.slug ? toSafePreviewSlug(input.slug) : toSafePreviewSlug(projectName, suffix);

  const tarResult = createPreviewTarGzBuffer(
    buildPreviewBundleFiles({ mockupHtml: html, projectName, slug }),
    MAX_PREVIEW_GZIP_BYTES
  );

  if (tarResult.sizeBytes > MAX_PREVIEW_GZIP_BYTES) {
    throw new PreviewsServiceError(
      `Preview tarball (${Math.ceil(tarResult.sizeBytes / 1024)} KB) exceeds 900 KB limit.`,
      413
    );
  }

  const now = new Date();
  const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS);
  const previewUrl = input.origin ? `${input.origin.replace(/\/+$/, '')}/p/${slug}` : `/p/${slug}`;

  const row = await enqueueWrite(async () =>
    db.transaction((tx) => {
      const existing = tx
        .select()
        .from(previewDeployment)
        .where(eq(previewDeployment.slug, slug))
        .get();
      if (existing) {
        return tx
          .update(previewDeployment)
          .set({
            projectName,
            workspaceId: input.workspaceId ?? existing.workspaceId,
            sessionKey: input.sessionKey ?? existing.sessionKey,
            previewUrl,
            transport: 'hosted-sandbox',
            sizeBytes: tarResult.sizeBytes,
            htmlContent: html,
            status: 'active',
            errorMessage: null,
            expiresAt,
            stoppedAt: null,
          })
          .where(eq(previewDeployment.id, existing.id))
          .returning()
          .get();
      }
      return tx
        .insert(previewDeployment)
        .values({
          workspaceId: input.workspaceId ?? null,
          sessionKey: input.sessionKey ?? null,
          projectName,
          slug,
          port: 0,
          previewUrl,
          transport: 'hosted-sandbox',
          sizeBytes: tarResult.sizeBytes,
          htmlContent: html,
          status: 'active',
          createdAt: now,
          expiresAt,
        })
        .returning()
        .get();
    })
  );

  return {
    id: row.id,
    slug: row.slug,
    projectName: row.projectName,
    previewPath: `/p/${row.slug}`,
    previewUrl: row.previewUrl,
    sizeBytes: row.sizeBytes,
    status: row.status,
    expiresAt: row.expiresAt.toISOString(),
  };
}

export function listHostedPreviews(workspaceId?: string | null) {
  const rows = workspaceId
    ? db
        .select({
          id: previewDeployment.id,
          slug: previewDeployment.slug,
          projectName: previewDeployment.projectName,
          previewUrl: previewDeployment.previewUrl,
          transport: previewDeployment.transport,
          sizeBytes: previewDeployment.sizeBytes,
          status: previewDeployment.status,
          createdAt: previewDeployment.createdAt,
          expiresAt: previewDeployment.expiresAt,
        })
        .from(previewDeployment)
        .where(eq(previewDeployment.workspaceId, workspaceId))
        .orderBy(desc(previewDeployment.createdAt))
        .limit(50)
        .all()
    : db
        .select({
          id: previewDeployment.id,
          slug: previewDeployment.slug,
          projectName: previewDeployment.projectName,
          previewUrl: previewDeployment.previewUrl,
          transport: previewDeployment.transport,
          sizeBytes: previewDeployment.sizeBytes,
          status: previewDeployment.status,
          createdAt: previewDeployment.createdAt,
          expiresAt: previewDeployment.expiresAt,
        })
        .from(previewDeployment)
        .orderBy(desc(previewDeployment.createdAt))
        .limit(25)
        .all();

  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    expired: r.expiresAt.getTime() < now || r.status !== 'active',
  }));
}

export function getActivePreviewBySlug(slug: string) {
  const row = db.select().from(previewDeployment).where(eq(previewDeployment.slug, slug)).get();
  if (!row) return null;
  if (row.status !== 'active' || row.expiresAt.getTime() < Date.now()) {
    return { ...row, isExpired: true };
  }
  return { ...row, isExpired: false };
}

export async function stopHostedPreview(slug: string) {
  const updated = await enqueueWrite(async () =>
    db.transaction((tx) =>
      tx
        .update(previewDeployment)
        .set({ status: 'stopped', stoppedAt: new Date() })
        .where(eq(previewDeployment.slug, slug))
        .returning()
        .get()
    )
  );
  if (!updated) {
    throw new PreviewsServiceError('Preview not found', 404);
  }
  return { ok: true, slug: updated.slug, status: updated.status };
}

export function createTarGzForPreview(input: {
  htmlContent: string;
  projectName?: string;
  slug?: string;
}) {
  const html = String(input.htmlContent || '').trim();
  if (!html) {
    throw new PreviewsServiceError('HTML content is required.', 400);
  }
  const projectName = String(input.projectName || 'Mantra Preview');
  const slug = toSafePreviewSlug(input.slug || projectName);
  const files = buildPreviewBundleFiles({ mockupHtml: html, projectName, slug });
  const packed = createPreviewTarGzBuffer(files, MAX_PREVIEW_GZIP_BYTES);
  return { ...packed, slug };
}
