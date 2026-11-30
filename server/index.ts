import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "fs";
import dotenv from "dotenv";

import { authRouter } from "./routes/auth.js";
import { packsRouter } from "./routes/packs.js";
import { presetsRouter } from "./routes/presets.js";
import { chatbotRouter } from "./routes/chatbot.js";
import { reflectionRouter } from "./routes/reflection.js";
import { adminRouter, recordServerBootEvent } from "./routes/admin.js";
import { systemRouter, collectPublicAdaptiveHealth } from "./routes/system.js";
import { telemetryRouter } from "./routes/telemetry.js";
import { mcpRouter } from "./routes/mcp-sse.js";
import { mcpStreamableRouter } from "./routes/mcp-streamable.js";
import { webhooksRouter } from "./routes/webhooks.js";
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
import { instaboxPreviewRouter } from "./routes/instaboxPreview.js";
import { applySqlitePragmas } from "./auth.js";
import { ensureSqliteSchemaReady } from "./lib/ensureSchema.js";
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

if (!isProd && process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  console.log("⚠️  [Dev Only] NODE_TLS_REJECT_UNAUTHORIZED is set to '0' (SSL verification bypassed).");
}

const app = new Hono();

// ── CORS (allow configured origins + same-host reverse proxy origin, never wildcard *) ──
const staticAllowedOrigins = (() => {
  const envOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  for (const extra of [
    process.env.BETTER_AUTH_URL,
    process.env.APP_URL,
    process.env.PUBLIC_SITE_URL,
    process.env.FRONTEND_URL,
  ]) {
    const clean = (extra || "").trim().replace(/\/$/, "");
    if (clean && !envOrigins.includes(clean)) envOrigins.push(clean);
    if (clean.includes("://ais-dev-") && clean.endsWith(".run.app")) {
      const twin = clean.replace("://ais-dev-", "://ais-pre-");
      if (!envOrigins.includes(twin)) envOrigins.push(twin);
    }
  }
  if (!isProd) {
    for (const devOrigin of ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173", "http://localhost:5174"]) {
      if (!envOrigins.includes(devOrigin)) envOrigins.push(devOrigin);
    }
  }
  return envOrigins;
})();

app.use(
  "*",
  cors({
    origin: (origin, c) => {
      if (!origin) return "";
      const clean = origin.replace(/\/$/, "");
      if (staticAllowedOrigins.includes(clean)) return origin;
      try {
        const parsed = new URL(clean);
        const forwardedHost = c.req.header("x-forwarded-host")?.split(",")[0]?.trim();
        const host = forwardedHost || c.req.header("host")?.trim();
        if (host && parsed.host.toLowerCase() === host.toLowerCase()) {
          return origin;
        }
      } catch {
        // reject malformed origin
      }
      return "";
    },
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "Mcp-Session-Id",
      "x-mcp-token",
      "x-hermes-token",
      "x-workspace-id",
      "x-preview-session",
      "X-Requested-With",
    ],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

// ── Rate Limiters (per-user AI proxy + per-IP abuse backstop) ────────────
function clientIp(c: any): string {
  const xff = c.req.header("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first && first.trim()) return first.trim();
  }
  return "127.0.0.1";
}

function aiProxyKey(c: any): string {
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
app.use("/api/studio/*", aiProxyMiddleware);
app.use("/api/byok/*", aiProxyMiddleware);
app.use("/api/agentic/*", aiProxyMiddleware);

app.use("/api/auth/sign-out", sessionLogoutInvalidator);

// ── Adaptive Health Check (Dokploy / Docker / Uptime Kuma / VPS) ────────
app.get("/api/health", async (c) => {
  const result = await collectPublicAdaptiveHealth({
    host: c.req.header("host"),
    forwardedHost: c.req.header("x-forwarded-host"),
    forwardedProto: c.req.header("x-forwarded-proto"),
    forwardedFor: c.req.header("x-forwarded-for"),
    realIp: c.req.header("x-real-ip"),
    cfRay: c.req.header("cf-ray"),
  });
  c.header("Cache-Control", "no-store");
  return c.json(result.body, result.httpStatus as 200 | 503);
});

// ── SEO (dynamic sitemap & robots — adaptive production domain) ──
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
app.route("/", billingRouter);
app.route("/", byokRouter);
app.route("/", studioHarnessRouter);
app.route("/", acpRouter);
app.route("/", systemRouter);
app.route("/api/hermes", hermesRouter);
app.route("/", agenticRoutes);
app.route("/", instaboxPreviewRouter);

// ── Static File Serving (Production + Port-3000 Preview when ./dist exists) ──
const hasBuiltDist = fs.existsSync("./dist/index.html");
if (isProd || hasBuiltDist) {
  app.use("/assets/*", async (c, next) => {
    await next();
    c.header("Cache-Control", isProd ? "public, max-age=31536000, immutable" : "no-cache");
  });
  app.use("/*", async (c, next) => {
    await next();
    if (
      !c.req.path.startsWith("/assets/") &&
      !c.req.path.startsWith("/api/") &&
      c.res.headers.get("content-type")?.includes("text/html")
    ) {
      c.header("Cache-Control", "no-cache, no-store, must-revalidate");
    }
  });
  app.use("/*", serveStatic({ root: "./dist" }));
  // SPA fallback: serve index.html for all non-API routes
  app.get(
    "*",
    async (c, next) => {
      if (c.req.path.startsWith("/api/")) {
        return c.json({ error: "API route not found" }, 404);
      }
      c.header("Cache-Control", "no-cache, no-store, must-revalidate");
      return next();
    },
    serveStatic({ path: "./dist/index.html" }),
  );
}

// ── Global error capture (Server Bug Trap) ──────────────────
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
  return c.json({ error: isProd ? "Internal server error" : err.message }, 500);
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

console.log(
  `🚀 MANTRA Forge is running on http://localhost:${port} [${isProd ? "PRODUCTION" : "DEVELOPMENT"}${hasBuiltDist ? " · SPA ./dist" : ""}]`,
);

// Serialized SQLite pragma + schema self-heal + boot sequence so warmDocsSeed never races WAL setup.
void (async () => {
  await applySqlitePragmas();
  await ensureSqliteSchemaReady();
  recordServerBootEvent();
  warmDocsSeed();
  await ensureSuperadminBootstrapped();
})();

export default app;
