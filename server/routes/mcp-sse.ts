import { Hono } from 'hono';
import type { Server } from '@modelcontextprotocol/sdk/server/index.js';
import type {
  Transport,
  TransportSendOptions,
} from '@modelcontextprotocol/sdk/shared/transport.js';
import { type JSONRPCMessage, JSONRPCMessageSchema } from '@modelcontextprotocol/sdk/types.js';
import { eq } from 'drizzle-orm';
import { createMcpServer } from '../mcp.js';
import { db, user as userTable } from '../db/index.js';
import { authMiddleware, isMcpEligible } from '../middleware/auth.js';
import crypto from 'crypto';
import {
  bindSessionUser,
  unbindSession,
  getUserIdForSession,
  saveActivePackForUser,
} from '../lib/activePackStore.js';
import { userHasWorkspaceAccess } from '../lib/workspaceMembership.js';

const MAX_SSE_POST_BYTES = 4 * 1024 * 1024;
const textEncoder = new TextEncoder();

class WebSseServerTransport implements Transport {
  readonly sessionId = crypto.randomUUID();
  readonly stream: ReadableStream<Uint8Array>;
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: <T extends JSONRPCMessage>(message: T, extra?: any) => void;

  private controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  private started = false;
  private closed = false;

  constructor(private readonly endpoint: string) {
    this.stream = new ReadableStream<Uint8Array>({
      start: (controller) => {
        this.controller = controller;
      },
      cancel: () => {
        void this.close();
      },
    });
  }

  private enqueue(chunk: string): void {
    if (this.closed || !this.controller) {
      throw new Error('Not connected');
    }
    this.controller.enqueue(textEncoder.encode(chunk));
  }

  async start(): Promise<void> {
    if (this.started) {
      throw new Error(
        'WebSseServerTransport already started! If using Server class, note that connect() calls start() automatically.'
      );
    }
    this.started = true;
    const endpointUrl = new URL(this.endpoint, 'http://localhost');
    endpointUrl.searchParams.set('sessionId', this.sessionId);
    const relativeUrlWithSession = endpointUrl.pathname + endpointUrl.search + endpointUrl.hash;
    this.enqueue(`event: endpoint\ndata: ${relativeUrlWithSession}\n\n`);
  }

  async send(message: JSONRPCMessage, _options?: TransportSendOptions): Promise<void> {
    if (!this.started || this.closed) {
      throw new Error('Not connected');
    }
    this.enqueue(`event: message\ndata: ${JSON.stringify(message)}\n\n`);
  }

  async handlePostMessage(req: Request): Promise<Response> {
    if (!this.started || this.closed) {
      return new Response('SSE connection not established', { status: 500 });
    }

    const ct = (req.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      const err = new Error(`Unsupported content-type: ${ct || 'unknown'}`);
      this.onerror?.(err);
      return new Response(err.message, { status: 400 });
    }

    const declaredLength = Number(req.headers.get('content-length') || '0');
    if (Number.isFinite(declaredLength) && declaredLength > MAX_SSE_POST_BYTES) {
      return new Response('Request body too large', { status: 413 });
    }

    let rawBody = '';
    try {
      rawBody = await req.text();
    } catch (err: any) {
      const parseErr = err instanceof Error ? err : new Error(String(err));
      this.onerror?.(parseErr);
      return new Response(parseErr.message, { status: 400 });
    }

    if (Buffer.byteLength(rawBody, 'utf8') > MAX_SSE_POST_BYTES) {
      return new Response('Request body too large', { status: 413 });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch (err: any) {
      const parseErr = err instanceof Error ? err : new Error(String(err));
      this.onerror?.(parseErr);
      return new Response(parseErr.message, { status: 400 });
    }

    let parsedMessage: JSONRPCMessage;
    try {
      parsedMessage = JSONRPCMessageSchema.parse(parsedJson);
    } catch (err: any) {
      const schemaErr = err instanceof Error ? err : new Error(String(err));
      this.onerror?.(schemaErr);
      return new Response(`Invalid message: ${rawBody}`, { status: 400 });
    }

    this.onmessage?.(parsedMessage, {
      requestInfo: {
        headers: Object.fromEntries(req.headers.entries()),
        url: new URL(req.url),
      },
    });
    return new Response('Accepted', { status: 202 });
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      this.controller?.close();
    } catch {
      // Stream already closed or cancelled
    }
    this.controller = null;
    this.onclose?.();
  }
}

export const mcpRouter = new Hono<{ Variables: { user: any } }>();

// Per-connection SSE session registry (isolated Server + WebSseServerTransport per client)
const activeSessions = new Map<
  string,
  { transport: WebSseServerTransport; server: Server; userId: string }
>();

function extractMcpToken(c: any): string {
  const header = c.req.header('x-mcp-token') || '';
  if (header) return header;
  const auth = c.req.header('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  // Legacy fallback for SSE EventSource clients that cannot set headers.
  return c.req.query('token') || '';
}

async function resolveUserByMcpToken(token: string) {
  if (!token) return null;
  const [row] = await db.select().from(userTable).where(eq(userTable.mcpToken, token)).limit(1);
  return row ?? null;
}

// GET /api/mcp - Initiates SSE connection (token bound to an authenticated user)
mcpRouter.get('/api/mcp', async (c) => {
  const token = extractMcpToken(c);
  if (!token) {
    return c.json({ error: 'Unauthorized: Missing MCP token.' }, 401);
  }

  let authenticatedUser: { id: string };
  try {
    const user = await resolveUserByMcpToken(token);
    if (!user) {
      return c.json({ error: 'Unauthorized: Invalid token.' }, 401);
    }

    if (!isMcpEligible(user)) {
      return c.json({ error: 'Forbidden: MCP server requires a Pro or Team subscription.' }, 403);
    }
    authenticatedUser = user;
  } catch (err: any) {
    console.error('[MCP SSE] Auth error:', err.message);
    return c.json({ error: 'Internal auth error' }, 500);
  }

  // Create per-connection Web-Standard SSE transport and isolated McpServer bound to the authenticated user
  const transport = new WebSseServerTransport('/api/mcp/message');
  const boundUserId = authenticatedUser.id;
  const server = createMcpServer({ userId: boundUserId });
  activeSessions.set(transport.sessionId, { transport, server, userId: boundUserId });
  bindSessionUser(transport.sessionId, boundUserId);

  transport.onclose = () => {
    activeSessions.delete(transport.sessionId);
    unbindSession(transport.sessionId);
    void server.close();
    console.log(`[MCP SSE] Session disconnected: ${transport.sessionId}`);
  };

  c.req.raw.signal?.addEventListener(
    'abort',
    () => {
      void transport.close();
    },
    { once: true }
  );

  await server.connect(transport);

  console.log(`[MCP SSE] Session connected: ${transport.sessionId} (user: ${boundUserId})`);

  return new Response(transport.stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
});

// POST /api/mcp/message - Receives messages for an active, authenticated SSE session
mcpRouter.post('/api/mcp/message', async (c) => {
  const sessionId = c.req.query('sessionId');
  if (!sessionId) {
    return c.json({ error: 'Missing sessionId parameter' }, 400);
  }

  const session = activeSessions.get(sessionId);
  if (!session) {
    return c.json({ error: 'Invalid or expired sessionId' }, 404);
  }

  // The session must be bound to an authenticated user from the SSE connect.
  const boundUserId = getUserIdForSession(sessionId);
  if (!boundUserId) {
    return c.json({ error: 'Session is not authenticated' }, 401);
  }

  // Every POST must present the same MCP token that opened the SSE session.
  const presentedToken = extractMcpToken(c);
  if (!presentedToken) {
    return c.json({ error: 'Missing MCP token' }, 401);
  }
  try {
    const presentingUser = await resolveUserByMcpToken(presentedToken);
    if (!presentingUser || presentingUser.id !== boundUserId) {
      return c.json({ error: 'Token does not match the session user' }, 401);
    }
  } catch {
    return c.json({ error: 'Session auth verification failed' }, 401);
  }

  return await session.transport.handlePostMessage(c.req.raw);
});

// POST /api/mcp/active-pack - Saves the browser's active context pack to a
// per-user path (no global last-writer-wins) and triggers MCP resource updates.
mcpRouter.post('/api/mcp/active-pack', authMiddleware, async (c) => {
  const userContext = c.get('user');
  if (!userContext) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const body = await c.req.json<Record<string, any>>();
    const hasProjectName =
      typeof body?.projectName === 'string' && body.projectName.trim().length > 0;
    const hasFiles =
      body?.files &&
      typeof body.files === 'object' &&
      !Array.isArray(body.files) &&
      Object.keys(body.files).length > 0;

    if (!body || typeof body !== 'object' || (!hasProjectName && !hasFiles)) {
      return c.json(
        { error: 'Invalid active pack payload: projectName or non-empty files required' },
        400
      );
    }

    if (body.workspaceId != null && body.workspaceId !== '') {
      const workspaceId = String(body.workspaceId);
      const allowed = await userHasWorkspaceAccess(userContext.id, workspaceId);
      if (!allowed) {
        return c.json({ error: 'Forbidden: not a member of workspace' }, 403);
      }
    }

    saveActivePackForUser(userContext.id, body);
    console.log(
      `[MCP Sync] Active pack saved for user ${userContext.id}: ${body.projectName || 'untitled'}`
    );

    if (body.files) {
      for (const session of activeSessions.values()) {
        if (session.userId !== userContext.id) continue;
        try {
          await session.server.sendResourceListChanged();
        } catch (_e) {
          // Ignore closed client stream
        }

        for (const key of Object.keys(body.files)) {
          try {
            await session.server.sendResourceUpdated({ uri: `mantra://project/${key}` });
          } catch (_e) {
            // Ignore
          }
        }
      }
    }

    return c.json({ success: true });
  } catch (err: any) {
    console.error('[MCP Sync] Active pack sync failed:', err.message);
    return c.json({ error: 'Active pack sync failed' }, 500);
  }
});

// GET /api/user/mcp-token
mcpRouter.get('/api/user/mcp-token', authMiddleware, async (c) => {
  const userContext = c.get('user');
  if (!userContext) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const [user] = await db
      .select()
      .from(userTable)
      .where(eq(userTable.id, userContext.id))
      .limit(1);

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    const eligible = isMcpEligible(user);

    const reqUrl = new URL(c.req.url);
    const base = reqUrl.origin;

    return c.json({
      eligible,
      mcpToken: user.mcpToken || null,
      streamableUrl: `${base}/mcp`,
      // Header-based auth on Streamable HTTP (/mcp) is preferred; the query token remains as a legacy
      // fallback for SSE EventSource clients that cannot set headers.
      connectionUrl: user.mcpToken ? `${base}/api/mcp?token=${user.mcpToken}` : '',
    });
  } catch (err: any) {
    console.error('[MCP Token] fetch failed:', err.message);
    return c.json({ error: 'Failed to fetch MCP token' }, 500);
  }
});

// POST /api/user/mcp-token/generate
mcpRouter.post('/api/user/mcp-token/generate', authMiddleware, async (c) => {
  const userContext = c.get('user');
  if (!userContext) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const [user] = await db
      .select()
      .from(userTable)
      .where(eq(userTable.id, userContext.id))
      .limit(1);

    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }

    if (!isMcpEligible(user)) {
      return c.json({ error: 'Forbidden: Premium feature.' }, 403);
    }

    const token = crypto.randomBytes(32).toString('hex');

    await db
      .update(userTable)
      .set({ mcpToken: token, updatedAt: new Date() })
      .where(eq(userTable.id, user.id));

    const base = new URL(c.req.url).origin;
    return c.json({
      success: true,
      mcpToken: token,
      streamableUrl: `${base}/mcp`,
      connectionUrl: `${base}/api/mcp?token=${token}`,
    });
  } catch (err: any) {
    console.error('[MCP Token] generate failed:', err.message);
    return c.json({ error: 'Failed to generate MCP token' }, 500);
  }
});

// POST /api/user/mcp-token/revoke
mcpRouter.post('/api/user/mcp-token/revoke', authMiddleware, async (c) => {
  const userContext = c.get('user');
  if (!userContext) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    await db
      .update(userTable)
      .set({ mcpToken: null, updatedAt: new Date() })
      .where(eq(userTable.id, userContext.id));

    return c.json({ success: true });
  } catch (err: any) {
    console.error('[MCP Token] revoke failed:', err.message);
    return c.json({ error: 'Failed to revoke MCP token' }, 500);
  }
});
