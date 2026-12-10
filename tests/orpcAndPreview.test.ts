import { eq } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { apiApp } from '../server/app.js';
import { db, ensureSqliteSchemaReady, previewDeployment } from '../server/db/index.js';

describe('Mantra Forge v3.0 oRPC, OpenAPI, Demo Mode & Preview Sandbox', () => {
  const createdSlugs: string[] = [];

  afterAll(() => {
    for (const slug of createdSlugs) {
      db.delete(previewDeployment).where(eq(previewDeployment.slug, slug)).run();
    }
  });

  it('serves v3.0.0 health, typed oRPC /rpc/health/get, and OpenAPI 3.1 JSON spec', async () => {
    ensureSqliteSchemaReady();

    const healthRes = await apiApp.request('/api/health');
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as { version: string; status: string };
    expect(healthJson.status).toBe('ok');
    expect(healthJson.version).toBe('3.0.0');

    const rpcRes = await apiApp.request('/rpc/health/get');
    expect(rpcRes.status).toBe(200);
    const rpcJson = (await rpcRes.json()) as { json?: { version?: string } };
    expect(rpcJson.json?.version).toBe('3.0.0');

    const openapiRes = await apiApp.request('/api/openapi.json');
    expect(openapiRes.status).toBe(200);
    const openapiJson = (await openapiRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(openapiJson.openapi).toBeTruthy();
    expect(Object.keys(openapiJson.paths || {}).length).toBeGreaterThanOrEqual(10);
  });

  it('runs zero-key Demo Mode synthesize-stream and enforces 400 BYOK_REQUIRED in live mode', async () => {
    const demoRes = await apiApp.request('/api/studio/synthesize-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        demoMode: true,
        scenarioId: 'saas-crm',
        prompt: 'Multi-tenant CRM for B2B sales teams',
      }),
    });
    expect(demoRes.status).toBe(200);
    expect(demoRes.headers.get('content-type')).toContain('text/event-stream');
    const demoSse = await demoRes.text();
    expect(demoSse).toContain('event: done');
    expect(demoSse).toContain('SPEC.md');

    const blockedRes = await apiApp.request('/api/studio/synthesize-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        demoMode: false,
        prompt: 'CRM without BYOK key',
      }),
    });
    expect(blockedRes.status).toBe(400);
    const blockedJson = (await blockedRes.json()) as { code?: string };
    expect(blockedJson.code).toBe('BYOK_REQUIRED');
  });

  it('publishes 24h preview with CSP sandbox isolation and returns empty packs list for guests', async () => {
    const guestPacks = await apiApp.request('/api/packs');
    expect(guestPacks.status).toBe(200);
    expect(await guestPacks.json()).toEqual({ packs: [] });

    const pubRes = await apiApp.request('/api/previews/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: 'Demo Sandbox V3',
        htmlContent: '<!doctype html><html><body><h1>Sandbox Active</h1></body></html>',
      }),
    });
    expect(pubRes.status).toBe(200);
    const pubJson = (await pubRes.json()) as {
      ok: boolean;
      preview: { slug: string; previewPath: string };
    };
    expect(pubJson.ok).toBe(true);
    createdSlugs.push(pubJson.preview.slug);

    const viewRes = await apiApp.request(pubJson.preview.previewPath);
    expect(viewRes.status).toBe(200);
    const csp = viewRes.headers.get('Content-Security-Policy') || '';
    expect(csp).toContain('sandbox allow-scripts allow-forms');
    expect(csp).toContain("frame-ancestors 'self'");
  });
});
