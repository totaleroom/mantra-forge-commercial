import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { eq } from 'drizzle-orm';
import { auth, db } from '../auth.js';
import { user as userTable } from '../db/index.js';
import {
  ACP_PROTOCOL_VERSION,
  ACP_METHODS,
  type AcpJsonRpcRequest,
} from '../lib/acp/acpProtocol.js';
import {
  createAcpSession,
  getAcpSession,
  listAcpSessionsForUser,
  executeAcpPrompt,
  cancelAcpSession,
  subscribeAcpSession,
  buildHandoffManifestForUser,
  readPackFileForUser,
} from '../lib/acp/acpSessionManager.js';

export const acpRouter = new Hono();

async function resolveAcpUser(c: any): Promise<{ id: string; email?: string | null } | null> {
  const tokenHeader = c.req.header('x-mcp-token') || '';
  const authHeader = c.req.header('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const mcpToken = tokenHeader || bearer;

  if (mcpToken) {
    const foundUser = db
      .select({ id: userTable.id, email: userTable.email })
      .from(userTable)
      .where(eq(userTable.mcpToken, mcpToken))
      .get();
    if (foundUser) return { id: foundUser.id, email: foundUser.email };
  }

  try {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (session?.user?.id) {
      return { id: session.user.id, email: session.user.email };
    }
  } catch {
    // Ignore cookie lookup failures
  }
  return null;
}

function rpcOk(id: string | number | null | undefined, result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function rpcErr(id: string | number | null | undefined, code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

/**
 * GET /api/acp/capabilities
 * Discovery metadata for ACP-compatible coding agents and Studio bridge.
 */
acpRouter.get('/api/acp/capabilities', (c) => {
  return c.json({
    protocolVersion: ACP_PROTOCOL_VERSION,
    agentInfo: {
      name: 'mantra-forge-acp',
      title: 'Mantra Forge ACP Harness',
      version: '1.0.0',
    },
    methods: ACP_METHODS,
    transports: {
      rpcEndpoint: '/api/acp',
      eventsStream: '/api/acp/sessions/:sessionId/events',
    },
    capabilities: {
      sessionLoad: true,
      sessionList: true,
      byokHarness: true,
      handoffManifest: true,
      packValidation: true,
    },
  });
});

/**
 * POST /api/acp
 * JSON-RPC 2.0 endpoint implementing Agent Client Protocol (ACP v1).
 */
acpRouter.post('/api/acp', async (c) => {
  const user = await resolveAcpUser(c);
  if (!user) {
    return c.json(rpcErr(null, -32001, 'Unauthorized: Sign in or provide MCP Bearer token.'), 401);
  }

  const body = (await c.req.json().catch(() => null)) as AcpJsonRpcRequest | null;
  if (!body || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return c.json(rpcErr(body?.id, -32600, 'Invalid JSON-RPC 2.0 request'), 400);
  }

  const params = body.params || {};

  try {
    switch (body.method) {
      case 'initialize': {
        return c.json(
          rpcOk(body.id, {
            protocolVersion: ACP_PROTOCOL_VERSION,
            agentInfo: {
              name: 'mantra-forge-acp',
              title: 'Mantra Forge ACP Harness',
              version: '1.0.0',
            },
            agentCapabilities: {
              loadSession: true,
              promptCapabilities: { embeddedContext: true },
              mcpCapabilities: { http: true, sse: true },
            },
          })
        );
      }

      case 'session/new': {
        const session = createAcpSession({
          userId: user.id,
          workspaceId: typeof params.workspaceId === 'string' ? params.workspaceId : null,
          cwd: typeof params.cwd === 'string' ? params.cwd : '/workspace',
          byok: params.byok && typeof params.byok === 'object' ? (params.byok as any) : undefined,
        });
        return c.json(
          rpcOk(body.id, {
            sessionId: session.id,
            cwd: session.cwd,
            eventsUrl: `/api/acp/sessions/${session.id}/events`,
            createdAt: session.createdAt,
          })
        );
      }

      case 'session/list': {
        return c.json(
          rpcOk(body.id, {
            sessions: listAcpSessionsForUser(user.id),
          })
        );
      }

      case 'session/load': {
        const sessionId = String(params.sessionId || '');
        const session = getAcpSession(sessionId);
        if (!session) return c.json(rpcErr(body.id, -32004, 'Session not found'), 404);
        if (session.userId !== user.id) return c.json(rpcErr(body.id, -32003, 'Forbidden'), 403);
        return c.json(
          rpcOk(body.id, {
            sessionId: session.id,
            cwd: session.cwd,
            status: session.status,
            history: session.history,
            updates: session.updates,
          })
        );
      }

      case 'session/cancel': {
        const sessionId = String(params.sessionId || '');
        const session = getAcpSession(sessionId);
        if (!session) return c.json(rpcErr(body.id, -32004, 'Session not found'), 404);
        if (session.userId !== user.id) return c.json(rpcErr(body.id, -32003, 'Forbidden'), 403);
        cancelAcpSession(session);
        return c.json(rpcOk(body.id, { cancelled: true, sessionId: session.id }));
      }

      case 'session/prompt': {
        const sessionId = String(params.sessionId || '');
        const session = getAcpSession(sessionId);
        if (!session) return c.json(rpcErr(body.id, -32004, 'Session not found'), 404);
        if (session.userId !== user.id) return c.json(rpcErr(body.id, -32003, 'Forbidden'), 403);
        const promptText = String(params.prompt || params.text || '');
        const byokOverride =
          params.byok && typeof params.byok === 'object' ? (params.byok as any) : undefined;
        const result = await executeAcpPrompt(session, promptText, byokOverride);
        return c.json(rpcOk(body.id, result));
      }

      case 'handoff/manifest':
      case 'pack/validate': {
        const manifest = buildHandoffManifestForUser(user.id);
        return c.json(rpcOk(body.id, manifest));
      }

      case 'pack/read': {
        const target = String(params.key || params.path || '');
        if (!target) return c.json(rpcErr(body.id, -32602, 'key or path is required'), 400);
        const file = readPackFileForUser(user.id, target);
        if (!file) return c.json(rpcErr(body.id, -32004, `File not found: ${target}`), 404);
        return c.json(rpcOk(body.id, file));
      }

      default:
        return c.json(rpcErr(body.id, -32601, `Method not found: ${body.method}`), 404);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json(rpcErr(body.id, -32000, msg), 400);
  }
});

/**
 * GET /api/acp/sessions/:sessionId/events
 * Live SSE stream of ACP session updates (isolated per owning user).
 */
acpRouter.get('/api/acp/sessions/:sessionId/events', async (c) => {
  const user = await resolveAcpUser(c);
  if (!user) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const sessionId = c.req.param('sessionId');
  const session = getAcpSession(sessionId);
  if (!session) {
    return c.json({ error: 'ACP session not found' }, 404);
  }
  if (session.userId !== user.id) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  return streamSSE(c, async (stream) => {
    for (const existing of session.updates) {
      await stream.writeSSE({
        id: String(existing.seq),
        event: existing.sessionUpdate,
        data: JSON.stringify(existing),
      });
    }

    const unsubscribe = subscribeAcpSession(session, (update) => {
      void stream.writeSSE({
        id: String(update.seq),
        event: update.sessionUpdate,
        data: JSON.stringify(update),
      });
    });

    const keepAlive = setInterval(() => {
      void stream.writeSSE({ event: 'ping', data: '' });
    }, 25000);

    await new Promise<void>((resolve) => {
      stream.onAbort(() => {
        clearInterval(keepAlive);
        unsubscribe();
        resolve();
      });
    });
  });
});
