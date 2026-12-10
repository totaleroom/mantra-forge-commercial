import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, ensureSqliteSchemaReady, user as userTable } from '../server/db/index.js';
import { saveActivePackForUser } from '../server/lib/activePackStore.js';
import { acpRouter } from '../server/routes/acp.js';

const { callServerLLMMock } = vi.hoisted(() => ({
  callServerLLMMock: vi.fn(async () => 'ACP grounded response on Workspace entity.'),
}));

vi.mock('../server/lib/serverLlm.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../server/lib/serverLlm.js')>();
  return {
    ...actual,
    callServerLLM: callServerLLMMock,
  };
});

describe('Agent Client Protocol (ACP v1) Routes', () => {
  const app = new Hono();
  app.route('/', acpRouter);
  const u1 = `acp-user-1-${Date.now()}`;
  const u2 = `acp-user-2-${Date.now()}`;
  const tok1 = `acp-token-1-${Date.now()}`;
  const tok2 = `acp-token-2-${Date.now()}`;

  beforeAll(() => {
    ensureSqliteSchemaReady();
    db.insert(userTable)
      .values([
        {
          id: u1,
          name: 'ACP One',
          email: `${u1}@example.com`,
          emailVerified: true,
          role: 'member',
          accountStatus: 'active',
          subscriptionTier: 'team',
          memberType: 'team',
          mcpToken: tok1,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: u2,
          name: 'ACP Two',
          email: `${u2}@example.com`,
          emailVerified: true,
          role: 'member',
          accountStatus: 'active',
          subscriptionTier: 'team',
          memberType: 'team',
          mcpToken: tok2,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ])
      .run();

    saveActivePackForUser(u1, {
      projectName: 'AcpDemo',
      idea: 'Demo project',
      meta: {
        projectName: 'AcpDemo',
        projectIR: { tenancy: 'user', entities: [{ modelName: 'Note' }] },
      },
      files: {
        agent_index: '---\ntype: INDEX\n---\n# AcpDemo Index',
        openapi_yaml:
          'openapi: "3.1.0"\ninfo:\n  title: AcpDemo\n  version: "1.0.0"\npaths: {}\ncomponents: {}',
      },
    });
  });

  afterAll(() => {
    db.delete(userTable).where(eq(userTable.id, u1)).run();
    db.delete(userTable).where(eq(userTable.id, u2)).run();
    fs.rmSync(path.resolve(process.cwd(), 'config', `active-pack.${u1}.json`), { force: true });
  });

  async function rpc(method: string, params: Record<string, unknown> = {}, token = tok1) {
    const res = await app.request('/api/acp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    return { res, json: (await res.json()) as any };
  }

  it('exposes capabilities publicly and rejects unauthenticated POST /api/acp with 401', async () => {
    const capRes = await app.request('/api/acp/capabilities');
    expect(capRes.status).toBe(200);
    const cap = (await capRes.json()) as { protocolVersion: number; methods: string[] };
    expect(cap.protocolVersion).toBe(1);
    expect(cap.methods).toContain('session/prompt');

    const unauth = await app.request('/api/acp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
    });
    expect(unauth.status).toBe(401);
  });

  it('handles full ACP session lifecycle, /manifest, BYOK prompt, and cross-user isolation', async () => {
    const { json: init } = await rpc('initialize');
    expect(init.result.protocolVersion).toBe(1);

    const { json: created } = await rpc('session/new', {
      cwd: '/workspace/acp-demo',
      byok: { providerId: 'openai', apiKey: 'sk-acp', model: 'gpt-4o-mini' },
    });
    const sessionId = created.result.sessionId as string;
    expect(sessionId).toMatch(/^acp_/);

    const { json: manifestPrompt } = await rpc('session/prompt', {
      sessionId,
      prompt: '/manifest',
    });
    expect(manifestPrompt.result.stopReason).toBe('end_turn');
    expect(manifestPrompt.result.text).toContain('AcpDemo');

    const { json: llmPrompt } = await rpc('session/prompt', {
      sessionId,
      prompt: 'Explain Note entity',
    });
    expect(llmPrompt.result.stopReason).toBe('end_turn');
    expect(llmPrompt.result.text).toContain('ACP grounded response');

    const { json: readPack } = await rpc('pack/read', { key: 'openapi_yaml' });
    expect(readPack.result.content).toContain('openapi: "3.1.0"');

    const { json: listed } = await rpc('session/list');
    expect(
      listed.result.sessions.some((s: { sessionId: string }) => s.sessionId === sessionId)
    ).toBe(true);

    const { res: forbiddenLoad } = await rpc('session/load', { sessionId }, tok2);
    expect(forbiddenLoad.status).toBe(403);

    const sseForbidden = await app.request(`/api/acp/sessions/${sessionId}/events`, {
      headers: { Authorization: `Bearer ${tok2}` },
    });
    expect(sseForbidden.status).toBe(403);
  });
});
