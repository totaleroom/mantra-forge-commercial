import { Hono } from 'hono';
import { auth } from '../auth.js';
import {
  createTarGzForPreview,
  getActivePreviewBySlug,
  listHostedPreviews,
  PreviewsServiceError,
  publishHostedPreview,
  stopHostedPreview,
} from '../services/previewsService.js';

export const previewsRouter = new Hono();

const PREVIEW_CSP =
  "sandbox allow-scripts allow-forms; default-src 'self' 'unsafe-inline' data: https:; frame-ancestors 'self'";

/**
 * GET /p/:slug
 * Self-hosted 24h sandboxed HTML5 preview with CSP isolation.
 */
previewsRouter.get('/p/:slug', (c) => {
  const slug = c.req.param('slug');
  const record = getActivePreviewBySlug(slug);
  if (!record || !record.htmlContent) {
    return c.html(
      '<!doctype html><html><body style="font-family:sans-serif;padding:40px;background:#fcf9f8;color:#1c1b1b"><h1>404 — Preview Not Found</h1><p>This temporary preview does not exist.</p></body></html>',
      404
    );
  }
  if (record.isExpired) {
    return c.html(
      '<!doctype html><html><body style="font-family:sans-serif;padding:40px;background:#fcf9f8;color:#1c1b1b"><h1>410 — Preview Expired</h1><p>Hosted 24h preview has expired or was stopped.</p></body></html>',
      410
    );
  }

  return new Response(record.htmlContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': PREVIEW_CSP,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
});

previewsRouter.post('/api/previews/publish', async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      projectName?: string;
      htmlContent?: string;
      mockupHtml?: string;
      slug?: string;
      workspaceId?: string;
    };
    let sessionUserId: string | null = null;
    try {
      const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
      sessionUserId = session?.user?.id || null;
    } catch {
      // Guest demo preview publishing is supported
    }

    const originHeader = c.req.header('origin') || '';
    const urlOrigin = originHeader || new URL(c.req.url).origin;

    const preview = await publishHostedPreview({
      projectName: body.projectName,
      htmlContent: body.htmlContent || body.mockupHtml || '',
      slug: body.slug,
      workspaceId: body.workspaceId || null,
      sessionKey: sessionUserId || 'guest-demo',
      origin: urlOrigin,
    });

    return c.json({ ok: true, preview });
  } catch (err: unknown) {
    if (err instanceof PreviewsServiceError) {
      return c.json({ ok: false, error: err.message }, err.status as 400);
    }
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 400);
  }
});

previewsRouter.get('/api/previews', (c) => {
  const workspaceId = c.req.query('workspaceId') || null;
  const previews = listHostedPreviews(workspaceId);
  return c.json({ ok: true, previews });
});

previewsRouter.delete('/api/previews/:slug', async (c) => {
  try {
    const result = await stopHostedPreview(c.req.param('slug'));
    return c.json(result);
  } catch (err: unknown) {
    if (err instanceof PreviewsServiceError) {
      return c.json({ ok: false, error: err.message }, err.status as 404);
    }
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 400);
  }
});

previewsRouter.post('/api/previews/tarball', async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      htmlContent?: string;
      mockupHtml?: string;
      projectName?: string;
      slug?: string;
    };
    const tar = createTarGzForPreview({
      htmlContent: body.htmlContent || body.mockupHtml || '',
      projectName: body.projectName,
      slug: body.slug,
    });

    return new Response(new Uint8Array(tar.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${tar.slug}-preview.tar.gz"`,
        'X-Preview-Size-Bytes': String(tar.sizeBytes),
      },
    });
  } catch (err: unknown) {
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 400);
  }
});
