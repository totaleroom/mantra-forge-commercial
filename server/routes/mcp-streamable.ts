import { Hono } from "hono";
import { RESPONSE_ALREADY_SENT } from "@hono/node-server/utils/response";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "../mcp.js";
import { prisma } from "../auth.js";
import { isMcpEligible } from "../middleware/auth.js";

export const mcpStreamableRouter = new Hono();

function extractMcpToken(c: any): string {
  const header = c.req.header("x-mcp-token") || "";
  if (header) return header;
  const auth = c.req.header("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

async function resolveUserByMcpToken(token: string) {
  if (!token) return null;
  return await prisma.user.findUnique({ where: { mcpToken: token } });
}

/**
 * Stateless Streamable HTTP MCP handler (MCP spec 2025-03-26).
 * Compatible with Antigravity and modern HTTP MCP clients.
 */
async function handleStreamableMcp(c: any) {
  const token = extractMcpToken(c);
  if (!token) {
    return c.json({ error: "Unauthorized: Missing MCP token." }, 401);
  }

  let authenticatedUser: { id: string };
  try {
    const user = await resolveUserByMcpToken(token);
    if (!user) {
      return c.json({ error: "Unauthorized: Invalid token." }, 401);
    }

    if (!isMcpEligible(user)) {
      return c.json(
        { error: "Forbidden: MCP server requires a Pro or Team subscription." },
        403
      );
    }
    authenticatedUser = user;
  } catch (err: any) {
    console.error("[MCP Streamable] Auth error:", err.message);
    return c.json({ error: "Internal auth error" }, 500);
  }

  const nodeReq = (c.env as any)?.incoming || (c.req as any)?.raw;
  const nodeRes = (c.env as any)?.outgoing || (c.res as any)?.raw;
  if (!nodeReq || !nodeRes) {
    return c.json({ error: "Not running in a Node.js environment" }, 500);
  }

  const server = createMcpServer({ userId: authenticatedUser.id });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  nodeRes.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(nodeReq, nodeRes);
    return RESPONSE_ALREADY_SENT;
  } catch (err: any) {
    console.error("[MCP Streamable] Request error:", err.message);
    void transport.close();
    void server.close();
    if (!nodeRes.headersSent) {
      return c.json({ error: "MCP request handling failed" }, 500);
    }
    return RESPONSE_ALREADY_SENT;
  }
}

mcpStreamableRouter.all("/mcp", handleStreamableMcp);
mcpStreamableRouter.all("/api/mcp/http", handleStreamableMcp);
