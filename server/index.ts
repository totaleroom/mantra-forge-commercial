import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import dotenv from "dotenv";

import { authRouter } from "./routes/auth.js";
import { packsRouter } from "./routes/packs.js";
import { presetsRouter } from "./routes/presets.js";
import { chatbotRouter } from "./routes/chatbot.js";
import { reflectionRouter } from "./routes/reflection.js";
import { adminRouter, recordServerBootEvent } from "./routes/admin.js";
import { systemRouter } from "./routes/system.js";
import { telemetryRouter } from "./routes/telemetry.js";
import { mcpRouter } from "./routes/mcp-sse.js";
import { mcpStreamableRouter } from "./routes/mcp-streamable.js";
import { webhooksRouter } from "./routes/webhooks.js";
import { whatsappRouter } from "./routes/whatsapp.js";
import { billingRouter } from "./routes/billing.js";
import { byokRouter } from "./routes/byok.js";
import { studioHarnessRouter } from "./routes/studioHarness.js";
import { acpRouter } from "./routes/acp.js";
import hermesRouter from "./routes/hermes-internal.js";
import { settingsRouter } from "./routes/settings.js";
import { docsRouter, warmDocsSeed } from "./routes/docs.js";
import { eventsRouter } from "./routes/events.js";
import { intentRouter } from "./routes/intent.js";
import { handoverRouter } from "./routes/handover.js";
import { agenticRoutes } from "./routes/agentic.js";
import { applySqlitePragmas } from "./auth.js";
import { handleIndexNowMiddleware, handleRobots, handleSitemap } from "./lib/seo.js";
import { logSystemEvent } from "./lib/systemLogger.js";
import { ensureSuperadminBootstrapped } from "./lib/bootstrapAdmin.js";
import { getCookie } from "hono/cookie";
import {
  aiProxyLimiter,
  abuseLimiter,
  makeRateLimitMiddleware,
  hashKey,
} from "./lib/concurrency/rateLimiter.js";
import { SESSION_COOKIE_NAME } from "./lib/session.js";
import { sessionLogoutInvalidator } from "./middleware/auth.js";

dotenv.config({ quiet: true });

const isProd = process.env.NODE_ENV === "production";

// Only bypass SSL in explicit development mode (never in production)
if (!isProd && process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  console.log("⚠️  [Dev Only] NODE_TLS_REJECT_UNAUTHORIZED is set to '0' (SSL verification bypassed).");
}

const app = new Hono();

// ── CORS ────────────────────────────────────────────────────
const allowedOrigins = (() => {
  const envOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!isProd) {
    envOrigins.push("http://localhost:5173", "http://localhost:5174");
    if (process.env.FRONTEND_URL) envOrigins.push(process.env.FRONTEND_URL);
  }
  return envOrigins;
})();

app.use(
  "*",
  cors({
    origin: allowedOrigins,
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "Mcp-Session-Id",
      "x-mcp-token",
      "x-hermes-token",
      "x-workspace-id",
    ],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

// ── Rate Limiters (per-user AI proxy + per-IP abuse backstop) ────────────
// The old global per-IP limiter counted every BYOK proxy call under one IP
// bucket, so a single user's generation fan-out throttled everyone behind
// that IP. We now split it into two token buckets:
//   - abuseLimiter: per-IP ~600/min applied to all /api/* (flood backstop)
//   - aiProxyLimiter: per-user ~90/min applied to the hot proxy paths
//     (/api/chatbot/query and the hermes scaffold proxy), keyed by the signed
//     session cookie (per-user) with an IP fallback for anonymous callers.
// Both return 429 with a seconds-granularity Retry-After header.
function clientIp(c: any): string {
  const xff = c.req.header("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first && first.trim()) return first.trim();
  }
  return "127.0.0.1";
}

function aiProxyKey(c: any): string {
  // Per-user bucket keyed by the signed session cookie (and an optional
  // workspace selection header, so a multi-workspace user gets a separate
  // budget per workspace). Falls back to IP when unauthenticated so anonymous
  // floods share an IP-scoped bucket instead of colliding with authenticated
  // users' per-user buckets.
  const token = getCookie(c, SESSION_COOKIE_NAME);
  const ws = c.req.header("x-workspace-id") || "";
  if (token) return hashKey(`user:${token}:ws:${ws}`);
  return hashKey(`ip:${clientIp(c)}`);
}

function abuseKey(c: any): string {
  return hashKey(`ip:${clientIp(c)}`);
}

const abuseMiddleware = makeRateLimitMiddleware(abuseLimiter, { getKey: abuseKey });
const aiProxyMiddleware = makeRateLimitMiddleware(aiProxyLimiter, { getKey: aiProxyKey });

app.use("/api/*", abuseMiddleware);
app.use("/api/chatbot/query", aiProxyMiddleware);
app.use("/api/hermes/scaffold", aiProxyMiddleware);

// Drop the session cache entry after Better-Auth processes sign-out so a
// logged-out token can't be replayed from cache. Better-Auth owns the actual
// session revocation; this is a best-effort cache eviction (the short ~30s
// SessionCache TTL is the safety net if this hook ever misses a logout path).
app.use("/api/auth/sign-out", sessionLogoutInvalidator);

// ── Health Check ────────────────────────────────────────────
const startTime = Date.now();

app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    version: process.env.npm_package_version || "1.0.0",
    uptime: Math.floor((Date.now() - startTime) / 1000),
    environment: isProd ? "production" : "development",
    timestamp: new Date().toISOString(),
  });
});

// ── SEO (dynamic sitemap & robots — correct production domain) ──
app.get("/sitemap.xml", handleSitemap);
app.get("/robots.txt", handleRobots);
app.use(handleIndexNowMiddleware);

// ── Mount API Routers ───────────────────────────────────────
app.route("/", authRouter);
app.route("/", packsRouter);
app.route("/", presetsRouter);
app.route("/", chatbotRouter);
app.route("/", reflectionRouter);
app.route("/", adminRouter);
app.route("/", settingsRouter);
app.route("/", docsRouter);
app.route("/", eventsRouter);
app.route("/", intentRouter);
app.route("/", handoverRouter);
app.route("/", telemetryRouter);
app.route("/", mcpRouter);
app.route("/", mcpStreamableRouter);
app.route("/", webhooksRouter);
app.route("/", whatsappRouter);
app.route("/", billingRouter);
app.route("/", byokRouter);
app.route("/", studioHarnessRouter);
app.route("/", acpRouter);
app.route("/", systemRouter);
app.route("/api/hermes", hermesRouter);
app.route("/", agenticRoutes);

// ── Static File Serving (Production) ────────────────────────
// In production, serve the Vite-built frontend from ./dist
if (isProd) {
  app.use("/assets/*", async (c, next) => {
    await next();
    c.header("Cache-Control", "public, max-age=31536000, immutable");
  });
  app.use("/*", async (c, next) => {
    await next();
    if (!c.req.path.startsWith("/assets/") && !c.req.path.startsWith("/api/") && c.res.headers.get("content-type")?.includes("text/html")) {
      c.header("Cache-Control", "no-cache, no-store, must-revalidate");
    }
  });
  app.use("/*", serveStatic({ root: "./dist" }));
  // SPA fallback: serve index.html for all non-API routes
  app.get("*", async (c, next) => {
    c.header("Cache-Control", "no-cache, no-store, must-revalidate");
    return next();
  }, serveStatic({ path: "./dist/index.html" }));
}

// ── Global error capture ────────────────────────────────────
app.onError(async (err, c) => {
  console.error("[Server] Unhandled route error:", err);
  try {
    let userId: string | null = null;
    try {
      const user = (c as { get: (k: string) => unknown }).get("user") as { id?: string } | undefined;
      userId = user?.id ?? null;
    } catch {
      // auth not set on this route
    }
    await logSystemEvent({
      level: "error",
      source: "server",
      message: err.message || "Unhandled server error",
      stack: err.stack || null,
      path: c.req.path,
      userId,
      workspaceId: c.req.header("x-workspace-id") || null,
      userAgent: c.req.header("user-agent") || null,
    });
  } catch (logErr) {
    console.error("[Server] Failed to log system event:", logErr);
  }
  return c.json(
    { error: isProd ? "Internal server error" : err.message },
    500
  );
});

process.on("unhandledRejection", (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  console.error("[Server] Unhandled rejection:", err);
  void logSystemEvent({
    level: "error",
    source: "server",
    message: `Unhandled rejection: ${err.message}`,
    stack: err.stack || null,
    path: "process:unhandledRejection",
  });
});

process.on("uncaughtException", (err) => {
  console.error("[Server] Uncaught exception:", err);
  void logSystemEvent({
    level: "error",
    source: "server",
    message: `Uncaught exception: ${err.message}`,
    stack: err.stack || null,
    path: "process:uncaughtException",
  });
});

// ── Server Bootup ───────────────────────────────────────────
const port = Number(process.env.PORT) || 3000;
serve({
  fetch: app.fetch,
  port,
});

console.log(`🚀 MANTRA Forge is running on http://localhost:${port} [${isProd ? "PRODUCTION" : "DEVELOPMENT"}]`);

// Serialized SQLite pragma + boot sequence so warmDocsSeed never races WAL setup.
void (async () => {
  await applySqlitePragmas();
  recordServerBootEvent();
  warmDocsSeed();
  await ensureSuperadminBootstrapped();
})();

// Export for Cloudflare Workers compatibility
export default app;
