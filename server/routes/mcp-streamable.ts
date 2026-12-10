import { Hono } from 'hono';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { eq } from 'drizzle-orm';
import { createMcpServer } from '../mcp.js';
import { db, user as userTable } from '../db/index.js';
import { isMcpEligible } from '../middleware/auth.js';

export const mcpStreamableRouter = new Hono();

function extractMcpToken(c: any): string {
  const header = c.req.header('x-mcp-token') || '';
  if (header) return header;
  const auth = c.req.header('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return '';
}

async function resolveUserByMcpToken(token: string) {
  if (!token) return null;
  const [row] = await db.select().from(userTable).where(eq(userTable.mcpToken, token)).limit(1);
  return row ?? null;
}

/**
 * Stateless Streamable HTTP MCP handler (MCP spec 2025-03-26).
 * Compatible with Antigravity and modern HTTP MCP clients.
 */
async function handleStreamableMcp(c: any) {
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
    console.error('[MCP Streamable] Auth error:', err.message);
    return c.json({ error: 'Internal auth error' }, 500);
  }

  const server = createMcpServer({ userId: authenticatedUser.id });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    void transport.close();
    void server.close();
  };

  c.req.raw.signal?.addEventListener('abort', cleanup, { once: true });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(c.req.raw);
    if (!response.headers.get('content-type')?.includes('text/event-stream')) {
      cleanup();
    }
    return response;
  } catch (err: any) {
    console.error('[MCP Streamable] Request error:', err.message);
    cleanup();
    return c.json({ error: 'MCP request handling failed' }, 500);
  }
}

mcpStreamableRouter.all('/mcp', handleStreamableMcp);
mcpStreamableRouter.all('/api/mcp/http', handleStreamableMcp);
