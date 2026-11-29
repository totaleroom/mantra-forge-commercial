import { Hono } from "hono";
import { RESPONSE_ALREADY_SENT } from "@hono/node-server/utils/response";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import type { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { createMcpServer } from "../mcp.js";
import { prisma } from "../auth.js";
import { authMiddleware, isMcpEligible } from "../middleware/auth.js";
import crypto from "crypto";
import {
  bindSessionUser,
  unbindSession,
  getUserIdForSession,
  saveActivePackForUser,
} from "../lib/activePackStore.js";
import { userHasWorkspaceAccess } from "../lib/workspaceMembership.js";

export const mcpRouter = new Hono<{ Variables: { user: any } }>();

// Per-connection SSE session registry (isolated Server + SSEServerTransport per client)
const activeSessions = new Map<string, { transport: SSEServerTransport; server: Server; userId: string }>();

function extractMcpToken(c: any): string {
  const header = c.req.header("x-mcp-token") || "";
  if (header) return header;
  const auth = c.req.header("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  // Legacy fallback for SSE EventSource clients that cannot set headers.
  return c.req.query("token") || "";
}

async function resolveUserByMcpToken(token: string) {
  if (!token) return null;
  return await prisma.user.findUnique({ where: { mcpToken: token } });
}

// GET /api/mcp - Initiates SSE connection (token bound to an authenticated user)
mcpRouter.get("/api/mcp", async (c) => {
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
      return c.json({ error: "Forbidden: MCP server requires a Pro or Team subscription." }, 403);
    }
    authenticatedUser = user;
  } catch (err: any) {
    console.error("[MCP SSE] Auth error:", err.message);
    return c.json({ error: "Internal auth error" }, 500);
  }

  // Get raw Node.js ServerResponse
  const nodeRes = (c.env as any)?.outgoing || (c.res as any)?.raw;
  if (!nodeRes) {
    return c.json({ error: "Not running in a Node.js environment" }, 500);
  }

  // Create per-connection transport and isolated McpServer bound to the authenticated user
  const transport = new SSEServerTransport("/api/mcp/message", nodeRes);
  const boundUserId = authenticatedUser.id;
  const server = createMcpServer({ userId: boundUserId });
  activeSessions.set(transport.sessionId, { transport, server, userId: boundUserId });
  bindSessionUser(transport.sessionId, boundUserId);

  await server.connect(transport);

  transport.onclose = () => {
    activeSessions.delete(transport.sessionId);
    unbindSession(transport.sessionId);
    void server.close();
    console.log(`[MCP SSE] Session disconnected: ${transport.sessionId}`);
  };

  console.log(`[MCP SSE] Session connected: ${transport.sessionId} (user: ${boundUserId})`);

  return RESPONSE_ALREADY_SENT;
});

// POST /api/mcp/message - Receives messages for an active, authenticated SSE session
mcpRouter.post("/api/mcp/message", async (c) => {
  const sessionId = c.req.query("sessionId");
  if (!sessionId) {
    return c.json({ error: "Missing sessionId parameter" }, 400);
  }

  const session = activeSessions.get(sessionId);
  if (!session) {
    return c.json({ error: "Invalid or expired sessionId" }, 404);
  }

  // The session must be bound to an authenticated user from the SSE connect.
  const boundUserId = getUserIdForSession(sessionId);
  if (!boundUserId) {
    return c.json({ error: "Session is not authenticated" }, 401);
  }

  // Every POST must present the same MCP token that opened the SSE session.
  const presentedToken = extractMcpToken(c);
  if (!presentedToken) {
    return c.json({ error: "Missing MCP token" }, 401);
  }
  try {
    const presentingUser = await resolveUserByMcpToken(presentedToken);
    if (!presentingUser || presentingUser.id !== boundUserId) {
      return c.json({ error: "Token does not match the session user" }, 401);
    }
  } catch {
    return c.json({ error: "Session auth verification failed" }, 401);
  }

  const nodeReq = (c.env as any)?.incoming || (c.req as any)?.raw;
  const nodeRes = (c.env as any)?.outgoing || (c.res as any)?.raw;
  if (!nodeReq || !nodeRes) {
    return c.json({ error: "Not running in Node.js environment" }, 500);
  }

  await session.transport.handlePostMessage(nodeReq, nodeRes);
  return RESPONSE_ALREADY_SENT;
});

// POST /api/mcp/active-pack - Saves the browser's active context pack to a
// per-user path (no global last-writer-wins) and triggers MCP resource updates.
mcpRouter.post("/api/mcp/active-pack", authMiddleware, async (c) => {
  const userContext = c.get("user");
  if (!userContext) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await c.req.json();
    const hasProjectName = typeof body?.projectName === "string" && body.projectName.trim().length > 0;
    const hasFiles =
      body?.files && typeof body.files === "object" && !Array.isArray(body.files) && Object.keys(body.files).length > 0;

    if (!body || typeof body !== "object" || (!hasProjectName && !hasFiles)) {
      return c.json(
        { error: "Invalid active pack payload: projectName or non-empty files required" },
        400,
      );
    }

    if (body.workspaceId != null && body.workspaceId !== "") {
      const workspaceId = String(body.workspaceId);
      const allowed = await userHasWorkspaceAccess(userContext.id, workspaceId);
      if (!allowed) {
        return c.json({ error: "Forbidden: not a member of workspace" }, 403);
      }
    }

    saveActivePackForUser(userContext.id, body);
    console.log(`[MCP Sync] Active pack saved for user ${userContext.id}: ${body.projectName || "untitled"}`);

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
    console.error("[MCP Sync] Active pack sync failed:", err.message);
    return c.json({ error: "Active pack sync failed" }, 500);
  }
});

// GET /api/user/mcp-token
mcpRouter.get("/api/user/mcp-token", authMiddleware, async (c) => {
  const userContext = c.get("user");
  if (!userContext) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userContext.id },
    });

    if (!user) {
      return c.json({ error: "User not found" }, 404);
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
      connectionUrl: user.mcpToken ? `${base}/api/mcp?token=${user.mcpToken}` : "",
    });
  } catch (err: any) {
    console.error("[MCP Token] fetch failed:", err.message);
    return c.json({ error: "Failed to fetch MCP token" }, 500);
  }
});

// POST /api/user/mcp-token/generate
mcpRouter.post("/api/user/mcp-token/generate", authMiddleware, async (c) => {
  const userContext = c.get("user");
  if (!userContext) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userContext.id },
    });

    if (!user) {
      return c.json({ error: "User not found" }, 404);
    }

    if (!isMcpEligible(user)) {
      return c.json({ error: "Forbidden: Premium feature." }, 403);
    }

    const token = crypto.randomBytes(32).toString("hex");

    await prisma.user.update({
      where: { id: user.id },
      data: { mcpToken: token },
    });

    const base = new URL(c.req.url).origin;
    return c.json({
      success: true,
      mcpToken: token,
      streamableUrl: `${base}/mcp`,
      connectionUrl: `${base}/api/mcp?token=${token}`,
    });
  } catch (err: any) {
    console.error("[MCP Token] generate failed:", err.message);
    return c.json({ error: "Failed to generate MCP token" }, 500);
  }
});

// POST /api/user/mcp-token/revoke
mcpRouter.post("/api/user/mcp-token/revoke", authMiddleware, async (c) => {
  const userContext = c.get("user");
  if (!userContext) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    await prisma.user.update({
      where: { id: userContext.id },
      data: { mcpToken: null },
    });

    return c.json({ success: true });
  } catch (err: any) {
    console.error("[MCP Token] revoke failed:", err.message);
    return c.json({ error: "Failed to revoke MCP token" }, 500);
  }
});
