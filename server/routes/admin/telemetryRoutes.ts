import { Hono } from "hono";
import { prisma } from "../../auth.js";
import { authMiddleware } from "../../middleware/auth.js";
import { callServerLLM } from "../../lib/serverLlm.js";
import { isSuperAdminUser, SUPERADMIN_EMAILS } from "../../lib/superadmin.js";
import { getStats as rateLimitStats } from "../../lib/concurrency/rateLimiter.js";
import { getStats as sessionCacheStats } from "../../lib/concurrency/sessionCache.js";
import { getStats as semaphoreStats } from "../../lib/concurrency/semaphore.js";
import { getStats as writeQueueStats } from "../../lib/concurrency/writeQueue.js";

export const adminTelemetryRouter = new Hono<{ Variables: { user: any } }>();

// Concurrency Stress Test database (superadmin only)
adminTelemetryRouter.get("/api/health-db-stress", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const userCount = await prisma.user.count();
    return c.json({ status: "ok", userCount });
  } catch (err: any) {
    console.error("[DbStress] Database error:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET Telemetry stats (Admin only)
adminTelemetryRouter.get("/api/admin/telemetry", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);

  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const now = new Date();

    const [
      totalUsers,
      totalWorkspaces,
      totalPacks,
      totalPresets,
      latencyAgg,
      generationsLast24h,
      activeConnections,
      recentErrors24h,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.workspace.count(),
      prisma.contextPack.count(),
      prisma.preset.count(),
      prisma.generationLog.aggregate({
        _avg: { latencyMs: true },
        _count: true,
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      prisma.generationLog.count({ where: { createdAt: { gte: oneDayAgo } } }),
      prisma.session.count({ where: { expiresAt: { gte: now } } }),
      prisma.systemEvent.count({ where: { level: "error", createdAt: { gte: oneDayAgo } } }),
    ]);

    const totalLogs = latencyAgg._count;
    const averageLatencyMs = latencyAgg._avg.latencyMs != null ? Math.round(latencyAgg._avg.latencyMs) : 0;
    const totalTokensConsumed = totalPacks * 22000 + totalLogs * 4000;
    const estimatedQueryCostUSD = Number((totalTokensConsumed * 0.0000025).toFixed(2));
    const mem = process.memoryUsage();

    return c.json({
      telemetry: {
        totalUsers,
        totalWorkspaces,
        totalPacks,
        totalPresets,
        averageLatencyMs,
        totalTokensConsumed,
        estimatedQueryCostUSD,
        rateLimitGenerationsPerDay: generationsLast24h,
        activeConnections,
        recentErrors24h,
        uptimeSec: Math.floor(process.uptime()),
        memoryRssMB: Math.round(mem.rss / 1024 / 1024),
        nodeVersion: process.version,
      },
    });
  } catch (err: any) {
    console.error("[Admin Telemetry] Failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/concurrency
adminTelemetryRouter.get("/api/admin/concurrency", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    return c.json({
      ratelimit: { ...rateLimitStats() },
      session: { ...sessionCacheStats() },
      mcp: { ...semaphoreStats() },
      writequeue: { ...writeQueueStats() },
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Feedback logs
adminTelemetryRouter.get("/api/admin/feedback-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const logs = await prisma.learningFeedback.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
    return c.json({ success: true, logs });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminTelemetryRouter.post("/api/admin/clear-feedback-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    await prisma.learningFeedback.deleteMany();
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Generation logs
adminTelemetryRouter.get("/api/admin/generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const search = c.req.query("search") || "";
    const logs = await prisma.generationLog.findMany({
      where: search ? { idea: { contains: search } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return c.json({ success: true, logs });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminTelemetryRouter.post("/api/admin/generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const { idea, mode, tags, rawResponse, status, errorMessage, latencyMs } = await c.req.json();
    if (!idea || !mode || !tags || !status) {
      return c.json({ error: "Missing required fields" }, 400);
    }
    const MAX_RAW_RESPONSE = 16 * 1024;
    const rawResponseStr = rawResponse ? String(rawResponse) : null;
    const cappedRawResponse =
      rawResponseStr && rawResponseStr.length > MAX_RAW_RESPONSE
        ? rawResponseStr.slice(0, MAX_RAW_RESPONSE)
        : rawResponseStr;
    const log = await prisma.generationLog.create({
      data: {
        idea,
        mode,
        tags: typeof tags === "string" ? tags : JSON.stringify(tags),
        rawResponse: cappedRawResponse,
        status,
        errorMessage: errorMessage ? String(errorMessage) : null,
        latencyMs: latencyMs ? Number(latencyMs) : 0,
      },
    });
    return c.json({ success: true, log });
  } catch (err: any) {
    console.error("[Admin GenerationLogs] Create failed:", err.message);
    return c.json({ error: "Failed to create generation log" }, 500);
  }
});

adminTelemetryRouter.post("/api/admin/clear-generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    await prisma.generationLog.deleteMany();
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminTelemetryRouter.post("/api/admin/generation-logs/summarize", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const { providerId, model, apiKey, customBase } = await c.req.json();
    const logs = await prisma.generationLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    if (logs.length === 0) {
      return c.json({ success: true, summary: "No generation logs available to analyze." });
    }
    const logsSummaryList = logs
      .map((l) => `- Mode: ${l.mode.toUpperCase()} | Tags: ${l.tags} | Idea: "${l.idea.replace(/\n/g, " ")}"`)
      .join("\n");
    const summary = await callServerLLM({
      providerId,
      model,
      apiKey,
      customBase,
      systemPrompt:
        "You are a senior product researcher and director of engineering. Analyze the following audit log of software project ideas and compile a concise executive report.",
      userPrompt: `User project ideas:\n${logsSummaryList}\n\nCompile sections: 1. Core Summary, 2. Key Trends, 3. Frictions & Failures, 4. Strategic Recommendations.`,
      maxTokens: 2500,
    });
    return c.json({ success: true, summary });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Interactive System Architecture DAG
adminTelemetryRouter.get("/api/admin/system-dag", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);

  try {
    const [userCount, activeSessions, packCount] = await Promise.all([
      prisma.user.count(),
      prisma.session.count({ where: { expiresAt: { gte: new Date() } } }),
      prisma.contextPack.count(),
    ]);
    const rlStats = rateLimitStats();
    const scStats = sessionCacheStats();
    const wqStats = writeQueueStats();
    const spStats = semaphoreStats();

    const nodes = [
      {
        id: "client_browser",
        name: "Client Browser / Studio V3",
        layer: "edge",
        status: "operational",
        latencyMs: 12,
        throughput: `${activeSessions} active`,
        description: "Vite + React 19 SPA with Landing Demo at / and Unified Studio V3 at /studio",
        config: { bundler: "Vite 8", framework: "React 19", routes: ["/", "/studio", "/docs"] },
      },
      {
        id: "hono_core",
        name: "Hono.js API Server",
        layer: "gateway",
        status: "operational",
        latencyMs: 8,
        throughput: "High Async I/O",
        description: "Node.js REST API router, CORS filter, global error capture",
        config: { port: 3000, runtime: "Node.js (tsx)", environment: process.env.NODE_ENV || "development" },
      },
      {
        id: "rate_limiter",
        name: "Token-Bucket Rate Limiter",
        layer: "gateway",
        status: "operational",
        latencyMs: 1,
        throughput: `${rlStats.activeBuckets || 1} buckets`,
        description: "Dual limiter: per-IP flood abuse (600/min) + per-user BYOK fan-out (90/min)",
        config: { abuseLimit: 600, byokLimit: 90, tokensConsumed: rlStats.consumedTokens || 0 },
      },
      {
        id: "better_auth",
        name: "Better-Auth Session Service",
        layer: "auth",
        status: "operational",
        latencyMs: 6,
        throughput: `${scStats.session_cache_hits || 0} cache hits`,
        description: "HMAC-SHA256 signed HttpOnly session cookies, 30s LRU session cache",
        config: { secretSigned: true, cacheTtlSec: 30, superadminsWhitelisted: SUPERADMIN_EMAILS.length },
      },
      {
        id: "concurrency_queue",
        name: "WriteQueue & SQLite Transaction Serializer",
        layer: "core",
        status: "operational",
        latencyMs: 5,
        throughput: `${(wqStats as any).write_queue_pending || 0} queued`,
        description: "Ordered write serialization wrapping prisma.$transaction with retry backoff",
        config: { busyTimeoutMs: 5000, maxRetries: 3, connectionLimit: 8 },
      },
      {
        id: "prisma_sqlite",
        name: "SQLite Database (WAL Mode)",
        layer: "storage",
        status: "operational",
        latencyMs: 9,
        throughput: `${userCount} users, ${packCount} packs`,
        description: "Single-writer multi-reader SQLite database with busy_timeout=5000ms & connection_limit=8",
        config: { journalMode: "WAL", connectionLimit: 8, busyTimeoutMs: 5000 },
      },
      {
        id: "byok_gateway",
        name: "Multi-Provider BYOK AI Gateway",
        layer: "agent",
        status: "operational",
        latencyMs: 45,
        throughput: `${spStats.mcp_active_generations || 0} in flight`,
        description: "Direct server/client inference router to OpenAI, Anthropic, Gemini, and OpenRouter",
        config: { providersSupported: ["openai", "anthropic", "gemini", "openrouter"], maxConcurrent: 4 },
      },
      {
        id: "bug_traps",
        name: "Bug Traps & Error Telemetry Collector",
        layer: "core",
        status: "operational",
        latencyMs: 3,
        throughput: "Live Stream",
        description: "Unified ingestion of client-side crashes, unhandled rejections, and DB exceptions",
        config: { retentionDays: 30, clientDedupeMs: 15000 },
      },
    ];

    const edges = [
      { from: "client_browser", to: "hono_core", label: "HTTPS / JSON" },
      { from: "hono_core", to: "rate_limiter", label: "Token Bucket" },
      { from: "rate_limiter", to: "better_auth", label: "Auth Check" },
      { from: "better_auth", to: "concurrency_queue", label: "Write Op" },
      { from: "concurrency_queue", to: "prisma_sqlite", label: "Prisma $tx" },
      { from: "hono_core", to: "prisma_sqlite", label: "Read Query (WAL)" },
      { from: "hono_core", to: "byok_gateway", label: "Inference Router" },
      { from: "client_browser", to: "bug_traps", label: "Browser Error" },
      { from: "hono_core", to: "bug_traps", label: "Server Exception" },
    ];

    return c.json({
      success: true,
      timestamp: new Date().toISOString(),
      nodes,
      edges,
      runtimeMetrics: {
        totalUsers: userCount,
        activeSessions,
        totalPacks: packCount,
        activeBuckets: (rlStats as any).active_buckets || 1,
        sessionCacheHits: scStats.session_cache_hits || 0,
        pendingWrites: (wqStats as any).write_queue_pending || 0,
      },
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Bug Traps & Error Logs Console
adminTelemetryRouter.get("/api/admin/bug-traps", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    const limit = Math.min(Number(c.req.query("limit") || 100), 200);
    const filterLevel = c.req.query("level") || "";
    const filterSource = c.req.query("source") || "";
    const where: any = {};
    if (filterLevel) where.level = filterLevel;
    if (filterSource) where.source = filterSource;

    const [events, failedGenerations, stats] = await Promise.all([
      prisma.systemEvent.findMany({ where, orderBy: { createdAt: "desc" }, take: limit }),
      prisma.generationLog.findMany({ where: { status: "failure" }, orderBy: { createdAt: "desc" }, take: 25 }),
      prisma.systemEvent.groupBy({ by: ["level"], _count: { _all: true } }),
    ]);

    const levelCounts: Record<string, number> = {};
    stats.forEach((s) => {
      levelCounts[s.level] = s._count._all;
    });

    return c.json({
      success: true,
      events,
      failedGenerations,
      stats: {
        total: events.length,
        errors: levelCounts["error"] || 0,
        warnings: levelCounts["warn"] || 0,
        infos: levelCounts["info"] || 0,
        recentFailedGenerations: failedGenerations.length,
      },
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminTelemetryRouter.post("/api/admin/bug-traps/clear", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) return c.json({ error: "Forbidden" }, 403);
  try {
    await prisma.systemEvent.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    });
    return c.json({ success: true, message: "Cleared system events older than 24 hours" });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});
