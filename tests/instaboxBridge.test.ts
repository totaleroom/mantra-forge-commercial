import { Hono } from 'hono';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { eq } from 'drizzle-orm';
import { db, ensureSqliteSchemaReady, previewDeployment } from '../server/db/index.js';
import {
  MAX_PREVIEW_GZIP_BYTES,
  buildManualBridgeCommand,
  buildPreviewBundleFiles,
  createPreviewTarGzBuffer,
  isValidPreviewSlug,
  pickAvailablePreviewPort,
  sanitizeTarEntryPath,
  toSafePreviewSlug,
} from '../server/lib/instaboxBridge.js';
import { previewsRouter } from '../server/routes/previews.js';

describe('Hosted Preview Sandbox & Tar+Gzip Bridge', () => {
  const app = new Hono();
  app.route('/', previewsRouter);
  const createdSlugs: string[] = [];

  beforeAll(() => {
    ensureSqliteSchemaReady();
  });

  afterAll(() => {
    for (const slug of createdSlugs) {
      db.delete(previewDeployment).where(eq(previewDeployment.slug, slug)).run();
    }
    fs.rmSync(path.resolve(process.cwd(), 'config', 'previews'), { recursive: true, force: true });
  });

  it('packs valid USTAR tar+gzip archive under 900 KB ceiling', () => {
    const files = buildPreviewBundleFiles({
      projectName: 'Totale Tracker',
      slug: 'totale-tracker',
      mockupHtml: '<!DOCTYPE html><html><body><h1>Totale Tracker</h1></body></html>',
      stack: { frontend: 'TanStack Start + React 19', backend: 'Bun + Hono + oRPC' },
      fileCount: 24,
    });
    const packed = createPreviewTarGzBuffer(files);
    expect(packed.sizeBytes).toBeGreaterThan(100);
    expect(packed.sizeBytes).toBeLessThanOrEqual(MAX_PREVIEW_GZIP_BYTES);
    expect(packed.buffer[0]).toBe(0x1f);
    expect(packed.buffer[1]).toBe(0x8b);

    const gunzipped = zlib.gunzipSync(packed.buffer).toString('utf8');
    expect(gunzipped).toContain('index.html');
    expect(gunzipped).toContain('manifest.json');
    expect(gunzipped).toContain('Totale Tracker');
  });

  it('rejects preview bundle exceeding cap', () => {
    const randomLike = crypto.randomBytes(4096).toString('base64');
    expect(() =>
      createPreviewTarGzBuffer([{ path: 'index.html', content: randomLike }], 1024)
    ).toThrow(/melebihi batas maksimum/i);
  });

  it('blocks path traversal and absolute paths in tar entries', () => {
    expect(() => sanitizeTarEntryPath('../etc/passwd')).toThrow(/Path traversal/i);
    expect(() => sanitizeTarEntryPath('/etc/passwd')).toThrow(/Path absolut/i);
    expect(() => sanitizeTarEntryPath('a/../../b.html')).toThrow(/Path traversal/i);
    expect(sanitizeTarEntryPath('preview/index.html')).toBe('preview/index.html');
  });

  it('validates slugs and avoids reserved ports', () => {
    const slug = toSafePreviewSlug('Totale Tracker — V3!!', 'ab12');
    expect(isValidPreviewSlug(slug)).toBe(true);
    expect(isValidPreviewSlug('../bad')).toBe(false);
    expect(buildManualBridgeCommand(slug)).toContain('bridge.py new');
    const port = pickAvailablePreviewPort([3000, 3001, 8088, 4100]);
    expect(port).toBe(4101);
  });

  it('publishes self-hosted 24h preview with sandbox CSP headers and streams tar.gz', async () => {
    const tarRes = await app.request('/api/previews/tarball', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: 'Totale Tracker',
        mockupHtml: '<!DOCTYPE html><html><body><h1>Totale Tracker Multi-View</h1></body></html>',
      }),
    });
    expect(tarRes.status).toBe(200);
    expect(tarRes.headers.get('Content-Type')).toContain('application/gzip');

    const pubRes = await app.request('/api/previews/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: 'Preview Test App',
        htmlContent: '<!DOCTYPE html><html><body><h1>Hosted Preview Ready</h1></body></html>',
      }),
    });
    expect(pubRes.status).toBe(200);
    const pubJson = (await pubRes.json()) as {
      ok: boolean;
      preview: { slug: string; previewPath: string };
    };
    expect(pubJson.ok).toBe(true);
    createdSlugs.push(pubJson.preview.slug);

    const viewRes = await app.request(pubJson.preview.previewPath);
    expect(viewRes.status).toBe(200);
    expect(viewRes.headers.get('Content-Security-Policy')).toContain(
      'sandbox allow-scripts allow-forms'
    );
    const html = await viewRes.text();
    expect(html).toContain('Hosted Preview Ready');
  });
});
