import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, ensureSqliteSchemaReady, user as userTable } from '../server/db/index.js';

vi.mock('../server/lib/serverLlm.js', () => ({
  callServerLLM: vi.fn(async ({ systemPrompt }: { systemPrompt?: string }) => {
    if (String(systemPrompt || '').includes('Lead Software Architect')) {
      return JSON.stringify({
        projectName: 'McpFlow',
        oneLiner: 'Task and invoice workflow app',
        appType: 'SaaS',
        isMultiTenant: true,
        techStack: { framework: 'TanStack Start', database: 'SQLite', auth: 'Better Auth' },
        entities: [
          {
            name: 'Workspace',
            fields: [{ name: 'name', type: 'string', isRequired: true }],
          },
          {
            name: 'Task',
            fields: [
              { name: 'title', type: 'string', isRequired: true },
              { name: 'workspaceId', type: 'string', isRequired: true, relation: 'Workspace' },
            ],
          },
        ],
        coreFeatures: ['Task board'],
        keyFlows: ['Create task'],
      });
    }
    return `---
type: SPEC
---

# Generated Spec

Generated deterministic mock specification for McpFlow covering Workspace and Task entities with /api/tasks routes.
`;
  }),
}));

import { mcpStreamableRouter } from '../server/routes/mcp-streamable.js';

async function parseMcpResponse(res: Response) {
  const ct = res.headers.get('content-type') || '';
  const text = await res.text();
  if (ct.includes('application/json')) {
    return JSON.parse(text);
  }
  const dataLines = text
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .filter(Boolean);
  return JSON.parse(dataLines[dataLines.length - 1] || '{}');
}

describe('MCP Streamable HTTP (/mcp and /api/mcp/http)', () => {
  let server: ReturnType<typeof Bun.serve>;
  let baseUrl = '';
  const uidTeam = `user-test-${Date.now()}`;
  const uidFree = `user-free-${Date.now()}`;
  const teamToken = `test-mcp-token-${Date.now()}`;
  const freeToken = `free-mcp-token-${Date.now()}`;

  async function callMcp(body: Record<string, unknown>, token = teamToken) {
    const res = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', ...body }),
    });
    return { res, json: await parseMcpResponse(res) };
  }

  beforeAll(() => {
    ensureSqliteSchemaReady();
    db.insert(userTable)
      .values([
        {
          id: uidTeam,
          name: 'Team Tester',
          email: `${uidTeam}@example.com`,
          emailVerified: true,
          role: 'member',
          accountStatus: 'active',
          subscriptionTier: 'team',
          memberType: 'team',
          mcpToken: teamToken,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: uidFree,
          name: 'Free Tester',
          email: `${uidFree}@example.com`,
          emailVerified: true,
          role: 'member',
          accountStatus: 'active',
          subscriptionTier: 'free',
          memberType: 'free',
          mcpToken: freeToken,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ])
      .run();

    const app = new Hono();
    app.route('/', mcpStreamableRouter);
    server = Bun.serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(() => {
    server.stop(true);
    db.delete(userTable).where(eq(userTable.id, uidTeam)).run();
    db.delete(userTable).where(eq(userTable.id, uidFree)).run();
    fs.rmSync(path.resolve(process.cwd(), 'config', `active-pack.${uidTeam}.json`), {
      force: true,
    });
  });

  it('rejects unauthenticated POST /mcp with 401 and free tier with 403', async () => {
    const unauth = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'test', version: '1.0.0' },
        },
      }),
    });
    expect(unauth.status).toBe(401);

    const { res: freeRes } = await callMcp(
      {
        id: 2,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'free-test', version: '1.0.0' },
        },
      },
      freeToken
    );
    expect(freeRes.status).toBe(403);
  });

  it('handles initialize, tools/list, and compress_context + plan_agentic_blueprint', async () => {
    const { res: initRes, json: initJson } = await callMcp({
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'vitest', version: '1.0.0' },
      },
    });
    expect(initRes.status).toBe(200);
    expect(initJson.result?.serverInfo?.name).toBe('mantra-forge-server');
    expect(initJson.result?.capabilities?.tools).toBeDefined();
    expect(initJson.result?.capabilities?.resources?.listChanged).toBe(true);
    expect(initJson.result?.capabilities?.prompts).toBeDefined();

    const listRes = await fetch(`${baseUrl}/api/mcp/http`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'x-mcp-token': teamToken,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
        params: {},
      }),
    });
    expect(listRes.status).toBe(200);
    const listJson = await parseMcpResponse(listRes);
    const toolNames = (listJson.result?.tools || []).map((t: { name: string }) => t.name);
    expect(toolNames).toEqual(
      expect.arrayContaining([
        'generate_mantra_pack',
        'compress_context',
        'read_telemetry_health',
        'reflect_schema',
        'inspect_active_pack',
        'plan_agentic_blueprint',
      ])
    );

    const { json: compressJson } = await callMcp({
      id: 3,
      method: 'tools/call',
      params: {
        name: 'compress_context',
        arguments: {
          text: 'INFO line 1\nINFO line 1\nError: sample failure\n   at fn (app.ts:10:2)',
        },
      },
    });
    expect(compressJson.result?.isError).not.toBe(true);
    expect(compressJson.result?.content?.[0]?.text).toBeTruthy();

    const { json: planJson } = await callMcp({
      id: 4,
      method: 'tools/call',
      params: {
        name: 'plan_agentic_blueprint',
        arguments: { idea: 'Build a SaaS subscription analytics dashboard' },
      },
    });
    expect(planJson.result?.isError).not.toBe(true);
    const parsedBp = JSON.parse(planJson.result?.content?.[0]?.text || '{}');
    expect(parsedBp.contract?.entities?.length).toBeGreaterThanOrEqual(4);
  });

  it('generates pack via generate_mantra_pack, populates resources, and serves prompts', async () => {
    const { res: genRes, json: genJson } = await callMcp({
      id: 10,
      method: 'tools/call',
      params: {
        name: 'generate_mantra_pack',
        arguments: {
          idea: 'Workspace task tracker',
          mode: 'agent',
          tags: { database: ['SQLite'] },
        },
      },
    });
    expect(genRes.status).toBe(200);
    expect(genJson.result?.isError).not.toBe(true);
    const genPayload = JSON.parse(genJson.result?.content?.[0]?.text || '{}');
    expect(genPayload.projectName).toBe('McpFlow');
    expect(genPayload.files?.openapi_yaml).toContain('openapi: "3.1.0"');

    const { json: inspectJson } = await callMcp({
      id: 11,
      method: 'tools/call',
      params: { name: 'inspect_active_pack', arguments: {} },
    });
    const inspected = JSON.parse(inspectJson.result?.content?.[0]?.text || '{}');
    expect(inspected.loaded).toBe(true);
    expect(inspected.projectName).toBe('McpFlow');

    const { json: resListJson } = await callMcp({
      id: 12,
      method: 'resources/list',
      params: {},
    });
    const uris = (resListJson.result?.resources || []).map((r: { uri: string }) => r.uri);
    expect(uris).toContain('mantra://project/openapi_yaml');

    const { json: promptGetJson } = await callMcp({
      id: 15,
      method: 'prompts/get',
      params: { name: 'bootstrap_project', arguments: {} },
    });
    expect(promptGetJson.result?.messages?.[0]?.content?.text).toContain('McpFlow');
  });

  it('handles GET and DELETE on stateless /mcp cleanly without 500', async () => {
    const getRes = await fetch(`${baseUrl}/mcp`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${teamToken}` },
    });
    expect(getRes.status).toBeLessThan(500);

    const delRes = await fetch(`${baseUrl}/mcp`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${teamToken}` },
    });
    expect(delRes.status).toBeLessThan(500);
  });
});
