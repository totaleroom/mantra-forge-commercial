import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import {
  logSystemEvent,
  pruneSystemEvents,
  type SystemEventLevel,
  type SystemEventSource,
} from "../lib/systemLogger.js";
import {
  makeRateLimitMiddleware,
  hashKey,
  clientEventsLimiter,
} from "../lib/concurrency/rateLimiter.js";

export const eventsRouter = new Hono<{ Variables: { user: any } }>();

const clientEventMiddleware = makeRateLimitMiddleware(clientEventsLimiter, {
  getKey: (c) => {
    const xff = c.req.header("x-forwarded-for");
    const ip = xff ? xff.split(",")[0]?.trim() : "127.0.0.1";
    return hashKey(`client-events:${ip}`);
  },
});

const VALID_LEVELS = new Set<SystemEventLevel>(["error", "warn", "info"]);
const VALID_SOURCES = new Set<SystemEventSource>([
  "server",
  "client",
  "api",
  "generation",
  "docs",
  "auth",
  "webhook",
  "mcp",
]);

function parseOptionalUser(c: any): { userId?: string; workspaceId?: string } {
  try {
    const user = c.get("user");
    if (user?.id) {
      return {
        userId: user.id,
        workspaceId: c.req.header("x-workspace-id") || undefined,
      };
    }
  } catch {
    // not authenticated
  }
  return {};
}

// POST /api/events/client — browser error reports (rate-limited, auth optional)
eventsRouter.post("/api/events/client", clientEventMiddleware, async (c) => {
  try {
    const body = await c.req.json();
    const { level, source, message, stack, path, metadata, workspaceId } = body;

    if (!message || typeof message !== "string") {
      return c.json({ error: "message is required" }, 400);
    }

    const eventLevel: SystemEventLevel = VALID_LEVELS.has(level) ? level : "error";
    const eventSource: SystemEventSource = VALID_SOURCES.has(source) ? source : "client";
    const authCtx = parseOptionalUser(c);

    const id = await logSystemEvent({
      level: eventLevel,
      source: eventSource,
      message,
      stack: stack || null,
      path: path || c.req.header("referer") || null,
      userId: authCtx.userId || null,
      workspaceId: workspaceId || authCtx.workspaceId || null,
      metadata: metadata && typeof metadata === "object" ? metadata : null,
      userAgent: c.req.header("user-agent") || null,
    });

    return c.json({ success: true, id });
  } catch (err: any) {
    console.error("[Events] client ingest failed:", err.message);
    return c.json({ error: "Failed to record event" }, 500);
  }
});

// GET /api/admin/system-events — superadmin event log viewer
eventsRouter.get("/api/admin/system-events", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const level = c.req.query("level") || "";
    const source = c.req.query("source") || "";
    const search = c.req.query("search") || "";
    const limit = Math.min(Number(c.req.query("limit") || 100), 500);

    const where: any = {};
    if (level && VALID_LEVELS.has(level as SystemEventLevel)) where.level = level;
    if (source && VALID_SOURCES.has(source as SystemEventSource)) where.source = source;
    if (search) {
      where.OR = [
        { message: { contains: search } },
        { path: { contains: search } },
        { fingerprint: { contains: search } },
      ];
    }

    const [events, total, byLevel, bySource] = await Promise.all([
      prisma.systemEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.systemEvent.count({ where }),
      prisma.systemEvent.groupBy({
        by: ["level"],
        _count: { _all: true },
        orderBy: { level: "asc" },
      }),
      prisma.systemEvent.groupBy({
        by: ["source"],
        _count: { _all: true },
        orderBy: { source: "asc" },
      }),
    ]);

    return c.json({
      success: true,
      events,
      total,
      stats: {
        byLevel: Object.fromEntries(byLevel.map((r) => [r.level, r._count._all])),
        bySource: Object.fromEntries(bySource.map((r) => [r.source, r._count._all])),
      },
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/system-events/prune — remove events older than retention window
eventsRouter.post("/api/admin/system-events/prune", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const body = await c.req.json().catch(() => ({}));
    const days = Math.min(Math.max(Number(body.retentionDays) || 30, 1), 90);
    const deleted = await pruneSystemEvents(days);
    return c.json({ success: true, deleted, retentionDays: days });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});
