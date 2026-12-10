import { desc, like } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db, ensureSqliteSchemaReady, systemEvent } from '../server/db/index.js';
import { authRouter } from '../server/routes/auth.js';
import { eventsRouter } from '../server/routes/events.js';
import {
  collectRuntimeInfo,
  detectDockerEnvironment,
  systemRouter,
} from '../server/routes/system.js';

ensureSqliteSchemaReady();

describe('Adaptive Healthcheck, Auth Diagnostics & Bug Trap', () => {
  it('detectDockerEnvironment returns boolean cleanly', () => {
    expect(typeof detectDockerEnvironment()).toBe('boolean');
  });

  it('collectRuntimeInfo adapts to proxy/TLS headers and SQLite WAL status', async () => {
    const info = await collectRuntimeInfo({
      host: '127.0.0.1:3000',
      forwardedHost: 'forge.example.com',
      forwardedProto: 'https',
      forwardedFor: '203.0.113.10',
    });

    expect(info.request.tlsActive).toBe(true);
    expect(info.request.proxyDetected).toBe(true);
    expect(info.database.connected).toBe(true);
    expect(typeof info.detectedPlatform).toBe('string');
    expect(typeof info.memory.processRssMB).toBe('number');
  });

  it('rejects unauthenticated GET /api/system/runtime with 401', async () => {
    const res = await systemRouter.request('/api/system/runtime');
    expect(res.status).toBe(401);
  });

  it('serves safe non-secret auth readiness at GET /api/auth/diagnostics', async () => {
    const res = await authRouter.request('/api/auth/diagnostics', {
      headers: { 'x-forwarded-proto': 'https' },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      ok: boolean;
      emailPasswordEnabled: boolean;
      secretConfigured: boolean;
      smtpConfigured: boolean;
      canClaimFirstAdmin: boolean;
      tlsActive: boolean;
    };
    expect(data.ok).toBe(true);
    expect(data.emailPasswordEnabled).toBe(true);
    expect(typeof data.secretConfigured).toBe('boolean');
    expect(typeof data.smtpConfigured).toBe('boolean');
    expect(typeof data.canClaimFirstAdmin).toBe('boolean');
    expect(data.tlsActive).toBe(true);
  });

  it('ingests client Bug Trap diagnostic event into SQLite system_event table', async () => {
    const marker = `Vitest Bug Trap Marker ${Date.now()}`;
    const res = await eventsRouter.request('/api/events/client', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: 'warn',
        source: 'client',
        message: marker,
        path: '/studio',
        metadata: { diagnostic: true },
      }),
    });

    expect(res.status).toBe(200);
    const payload = (await res.json()) as { success: boolean };
    expect(payload.success).toBe(true);

    const rows = db
      .select()
      .from(systemEvent)
      .where(like(systemEvent.message, `%${marker}%`))
      .orderBy(desc(systemEvent.createdAt))
      .limit(5)
      .all();
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0]?.message).toContain(marker);
  });
});
