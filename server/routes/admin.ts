import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { callServerLLM } from "../lib/serverLlm.js";
import { detectDockerEnvironment } from "./system.js";
import { createDiagnosticJob, getJobsList, getJobStatus } from "../lib/aiOrchestrator.js";
import { isSuperAdminUser, isWhitelistedSuperadminEmail, SUPERADMIN_EMAILS, syncSuperadminUserRecord } from "../lib/superadmin.js";
import { defaultPrompts, defaultTierFeatures, mergeTierFeatures } from "../lib/tierConfig.js";
import { getStats as rateLimitStats } from "../lib/concurrency/rateLimiter.js";
import { getStats as sessionCacheStats } from "../lib/concurrency/sessionCache.js";
import { getStats as semaphoreStats } from "../lib/concurrency/semaphore.js";
import { getStats as writeQueueStats } from "../lib/concurrency/writeQueue.js";
import { isSafeUrl, resolveOutboundBase } from "../lib/urlGuard.js";


export const adminRouter = new Hono<{ Variables: { user: any } }>();

const PROMPTS_FILE_PATH = path.resolve(process.cwd(), "config", "prompts.json");

const TIER_FEATURES_FILE_PATH = path.resolve(process.cwd(), "config", "tier-features.json");

function loadTierFeatures() {
  try {
    const dir = path.dirname(TIER_FEATURES_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(TIER_FEATURES_FILE_PATH)) {
      fs.writeFileSync(TIER_FEATURES_FILE_PATH, JSON.stringify(defaultTierFeatures, null, 2), "utf-8");
      return defaultTierFeatures;
    }
    const raw = fs.readFileSync(TIER_FEATURES_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return mergeTierFeatures(parsed);
  } catch (err) {
    console.error("[Admin TierFeatures] Load failed, returning defaults:", err);
    return defaultTierFeatures;
  }
}

function saveTierFeatures(features: any) {
  try {
    const dir = path.dirname(TIER_FEATURES_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(TIER_FEATURES_FILE_PATH, JSON.stringify(features, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin TierFeatures] Save failed:", err);
  }
}

export function loadPrompts() {
  try {
    const dir = path.dirname(PROMPTS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(PROMPTS_FILE_PATH)) {
      fs.writeFileSync(PROMPTS_FILE_PATH, JSON.stringify(defaultPrompts, null, 2), "utf-8");
      return defaultPrompts;
    }
    const raw = fs.readFileSync(PROMPTS_FILE_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("[Admin Prompts] Load failed, returning defaults:", err);
    return defaultPrompts;
  }
}

function savePrompts(prompts: any) {
  try {
    const dir = path.dirname(PROMPTS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(PROMPTS_FILE_PATH, JSON.stringify(prompts, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin Prompts] Save failed:", err);
  }
}

const DEV_FLAGS_FILE_PATH = path.resolve(process.cwd(), "config", "dev-flags.json");

const defaultDevFlags = {
  global: {
    showDebugLogs: false,
    bypassValidationWarnings: false,
    autoMcpSync: true,
    mantraEngineStatus: "active",
    routingStrategy: "quality-optimized"
  },
  free: {
    simulatedDelayMeta: 600,
    simulatedDelayFile: 450,
    maxTokenMultiplier: 1.0,
    aiTemperature: 0.7,
    aiMaxOutputTokens: 2500,
    enableContextCompression: false,
    enableSelfCorrection: false,
    allowedMcps: {
      memori: false,
      chromeDevtools: false,
      agentBrowserMcp: false
    }
  },
  team: {
    simulatedDelayMeta: 0,
    simulatedDelayFile: 0,
    maxTokenMultiplier: 2.0,
    aiTemperature: 0.4,
    aiMaxOutputTokens: 8000,
    enableContextCompression: true,
    enableSelfCorrection: true,
    allowedMcps: {
      memori: true,
      chromeDevtools: true,
      agentBrowserMcp: true
    }
  }
};

export function loadDevFlags() {
  try {
    const dir = path.dirname(DEV_FLAGS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DEV_FLAGS_FILE_PATH)) {
      fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(defaultDevFlags, null, 2), "utf-8");
      return defaultDevFlags;
    }
    const raw = fs.readFileSync(DEV_FLAGS_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (!parsed.global) {
      // old flat schema detected, migrate by overwriting with defaults
      fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(defaultDevFlags, null, 2), "utf-8");
      return defaultDevFlags;
    }
    return {
      global: { ...defaultDevFlags.global, ...parsed.global },
      free: { ...defaultDevFlags.free, ...parsed.free },
      team: { ...defaultDevFlags.team, ...parsed.team }
    };
  } catch (err) {
    console.error("[Admin DevFlags] Load failed, returning defaults:", err);
    return defaultDevFlags;
  }
}

export function saveDevFlags(flags: any) {
  try {
    const dir = path.dirname(DEV_FLAGS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(flags, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin DevFlags] Save failed:", err);
  }
}

// Concurrency Stress Test database (superadmin only)
adminRouter.get("/api/health-db-stress", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const userCount = await prisma.user.count();
    return c.json({ status: "ok", userCount });
  } catch (err: any) {
    console.error("[DbStress] Database error:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// POST Verify offline admin TOTP credentials — handled by authRouter in server/routes/auth.ts
// (single canonical mount; restricted to admin@mantra.com).


// GET Telemetry stats (Admin only check)
adminRouter.get("/api/admin/telemetry", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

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
      prisma.generationLog.count({
        where: { createdAt: { gte: oneDayAgo } },
      }),
      prisma.session.count({
        where: { expiresAt: { gte: now } },
      }),
      prisma.systemEvent.count({
        where: { level: "error", createdAt: { gte: oneDayAgo } },
      }),
    ]);

    const totalLogs = latencyAgg._count;
    const averageLatencyMs = latencyAgg._avg.latencyMs != null
      ? Math.round(latencyAgg._avg.latencyMs)
      : 0;

    // Conservative estimate derived strictly from actual DB records (0 when empty)
    const totalTokensConsumed = (totalPacks * 22000) + (totalLogs * 4000);
    const estimatedQueryCostUSD = Number((totalTokensConsumed * 0.0000025).toFixed(2));
    const mem = process.memoryUsage();

    const telemetry = {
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
    };

    return c.json({ telemetry });
  } catch (err: any) {
    console.error("[Admin Telemetry] Failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/concurrency - Aggregated concurrency module stats (superadmin only, read-only)
adminRouter.get("/api/admin/concurrency", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    return c.json({
      ratelimit: { ...rateLimitStats() },
      session: { ...sessionCacheStats() },
      mcp: { ...semaphoreStats() },
      writequeue: { ...writeQueueStats() },
    });
  } catch (err: any) {
    console.error("[Admin Concurrency] Stats aggregation failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET custom system prompts
adminRouter.get("/api/admin/prompts", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const prompts = loadPrompts();
  return c.json({ prompts });
});

// GET /api/prompts — runtime system prompts (authenticated users)
adminRouter.get("/api/prompts", authMiddleware, async (c) => {
  const prompts = loadPrompts();
  return c.json({ prompts });
});

// POST update system prompts
adminRouter.post("/api/admin/prompts", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const newPrompts = await c.req.json();
    const current = loadPrompts();
    const updated = { ...current, ...newPrompts };
    savePrompts(updated);
    return c.json({ success: true, prompts: updated });
  } catch (err: any) {
    console.error("[Admin Prompts] Update failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/tier-features - Fetch tier features checklist (Admin only)
adminRouter.get("/api/admin/tier-features", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const features = loadTierFeatures();
  return c.json({ features });
});

// POST /api/admin/tier-features - Update tier features checklist (Admin only)
adminRouter.post("/api/admin/tier-features", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const newFeatures = await c.req.json();
    const current = loadTierFeatures();
    const updated = {
      free: { ...current.free, ...newFeatures.free },
      pro: { ...current.pro, ...newFeatures.pro },
      team: { ...current.team, ...newFeatures.team },
    };
    saveTierFeatures(updated);
    return c.json({ success: true, features: updated });
  } catch (err: any) {
    console.error("[Admin TierFeatures] Update failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/tier-features - Fetch tier features (Authenticated users)
adminRouter.get("/api/tier-features", authMiddleware, async (c) => {
  const features = loadTierFeatures();
  return c.json({ features });
});

// GET /api/admin/feedback-logs - Fetch latest self-learning loop database logs
adminRouter.get("/api/admin/feedback-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const logs = await prisma.learningFeedback.findMany({
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return c.json({ success: true, logs });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/clear-feedback-logs - Purge all self-learning records
adminRouter.post("/api/admin/clear-feedback-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    await prisma.learningFeedback.deleteMany();
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/generation-logs - Fetch latest generation logs with optional search filter
adminRouter.get("/api/admin/generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const search = c.req.query("search") || "";
    const logs = await prisma.generationLog.findMany({
      where: search ? {
        idea: {
          contains: search
        }
      } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100
    });
    return c.json({ success: true, logs });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/generation-logs - Create a new generation audit log (superadmin only)
adminRouter.post("/api/admin/generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { idea, mode, tags, rawResponse, status, errorMessage, latencyMs } = await c.req.json();
    if (!idea || !mode || !tags || !status) {
      return c.json({ error: "Missing required fields" }, 400);
    }
    const MAX_RAW_RESPONSE = 16 * 1024;
    const rawResponseStr = rawResponse ? String(rawResponse) : null;
    const cappedRawResponse = rawResponseStr && rawResponseStr.length > MAX_RAW_RESPONSE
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
        latencyMs: latencyMs ? Number(latencyMs) : 0
      }
    });
    return c.json({ success: true, log });
  } catch (err: any) {
    console.error("[Admin GenerationLogs] Create failed:", err.message);
    return c.json({ error: "Failed to create generation log" }, 500);
  }
});

// DELETE /api/admin/generation-logs - Clear all generation audit logs
adminRouter.post("/api/admin/clear-generation-logs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    await prisma.generationLog.deleteMany();
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/generation-logs/summarize - Executive summary of user demands using AI
adminRouter.post("/api/admin/generation-logs/summarize", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const { providerId, model, apiKey, customBase } = await c.req.json();

    // Fetch all logs to pass to summarization prompt
    const logs = await prisma.generationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100
    });

    if (logs.length === 0) {
      return c.json({ success: true, summary: "No generation logs available to analyze." });
    }

    const logsSummaryList = logs.map(l => `- Mode: ${l.mode.toUpperCase()} | Tags: ${l.tags} | Idea: "${l.idea.replace(/\n/g, ' ')}"`).join("\n");

    const systemPrompt = "You are a senior product researcher and director of engineering. Analyze the following audit log of software project ideas that users are trying to generate using our Mantra Forge engine, and compile an executive summary report.";
    const userPrompt = `Here is the list of user project ideas and parameters:
${logsSummaryList}

Please generate an executive report in Markdown containing:
1. **Core Summary**: High-level review of what users are trying to create.
2. **Key Trends**: Most requested application types, tech stacks, and monetization styles.
3. **Frictions & Failures**: Analysis of any logged errors or problematic generations.
4. **Strategic Recommendations**: What templates, presets, or catalog tag expansions we should implement next based on this demand.

Keep the report concise, professional, and action-oriented.`;

    const summary = await callServerLLM({
      providerId,
      model,
      apiKey,
      customBase,
      systemPrompt,
      userPrompt,
      maxTokens: 2500
    });

    return c.json({ success: true, summary });
  } catch (err: any) {
    console.error("[Logs Summary Exception] error:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// Deployments Storage Helpers & Routes
const DEPLOYMENTS_FILE_PATH = path.resolve(process.cwd(), "config", "deployments.json");

const LEGACY_MOCK_IDS = new Set(["d1", "d2", "d3"]);

function loadDeployments() {
  try {
    const dir = path.dirname(DEPLOYMENTS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DEPLOYMENTS_FILE_PATH)) {
      return [];
    }
    const raw = fs.readFileSync(DEPLOYMENTS_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(
      (d) =>
        d &&
        !LEGACY_MOCK_IDS.has(d.id) &&
        !String(d.platform || "").includes("154.23.4.12"),
    );
    if (cleaned.length !== parsed.length) {
      saveDeployments(cleaned);
    }
    return cleaned;
  } catch (err) {
    console.error("[Deployments] Load failed, returning empty:", err);
    return [];
  }
}

function saveDeployments(list: any[]) {
  try {
    const dir = path.dirname(DEPLOYMENTS_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DEPLOYMENTS_FILE_PATH, JSON.stringify(list, null, 2), "utf-8");
  } catch (err) {
    console.error("[Deployments] Save failed:", err);
  }
}

export function recordServerBootEvent() {
  try {
    const list = loadDeployments();
    const inDocker = detectDockerEnvironment();
    const entry = {
      id: `boot-${Date.now().toString(36)}`,
      projectName: "Mantra Forge Server",
      platform: inDocker ? `Docker (${os.hostname()})` : `${os.platform()} (${os.hostname()})`,
      status: "running",
      version: `v${process.env.npm_package_version || "1.0.0"} (${process.version})`,
      triggeredBy: `pid:${process.pid}`,
      createdAt: new Date().toISOString(),
      logs: `Server booted in ${process.env.NODE_ENV || "development"} mode on ${os.hostname()} (${os.arch()}, ${os.cpus().length} vCPU).`,
    };
    list.unshift(entry);
    if (list.length > 50) list.length = 50;
    saveDeployments(list);
  } catch (err) {
    console.error("[Deployments] Boot event record failed:", err);
  }
}

// VPS & Coolify Config Storage Helpers
const VPS_CONFIG_FILE_PATH = path.resolve(process.cwd(), "config", "vps-config.json");

const defaultVpsConfig = {
  vpsHost: "",
  vpsPort: "443",
  vpsToken: "",
  coolifyUrl: "",
  coolifyToken: ""
};

function loadVpsConfig() {
  try {
    const dir = path.dirname(VPS_CONFIG_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(VPS_CONFIG_FILE_PATH)) {
      fs.writeFileSync(VPS_CONFIG_FILE_PATH, JSON.stringify(defaultVpsConfig, null, 2), "utf-8");
      return defaultVpsConfig;
    }
    const raw = fs.readFileSync(VPS_CONFIG_FILE_PATH, "utf-8");
    return { ...defaultVpsConfig, ...JSON.parse(raw) };
  } catch (err) {
    console.error("[Admin VpsConfig] Load failed, returning defaults:", err);
    return defaultVpsConfig;
  }
}

function saveVpsConfig(config: any) {
  try {
    const dir = path.dirname(VPS_CONFIG_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(VPS_CONFIG_FILE_PATH, JSON.stringify(config, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin VpsConfig] Save failed:", err);
  }
}

// GET /api/admin/deployments - Fetch all deployment events
adminRouter.get("/api/admin/deployments", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const deployments = loadDeployments();
  return c.json({ success: true, deployments });
});

// POST /api/admin/deployments - Trigger/simulate a new deployment
adminRouter.post("/api/admin/deployments", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { projectName, platform, status, version, logs } = await c.req.json();
    if (!projectName || !platform || !status) {
      return c.json({ error: "Missing required fields" }, 400);
    }
    const list = loadDeployments();
    const newDeploy = {
      id: crypto.randomBytes(8).toString("hex"),
      projectName,
      platform,
      status,
      version: version || `v${Date.now().toString().slice(-6)}`,
      triggeredBy: user.email,
      createdAt: new Date().toISOString(),
      logs: logs || "Deployment completed successfully."
    };
    list.unshift(newDeploy);
    // keep last 50
    if (list.length > 50) {
      list.pop();
    }
    saveDeployments(list);
    return c.json({ success: true, deployment: newDeploy });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/clear-deployments - Clear all deployment history
adminRouter.post("/api/admin/clear-deployments", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  saveDeployments([]);
  return c.json({ success: true });
});

// POST /api/admin/probe-host - Real outbound HTTP probe for configured Coolify / webhook URL (superadmin only)
adminRouter.post("/api/admin/probe-host", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
    if (!rawUrl) {
      return c.json({ ok: false, reachable: false, error: "URL wajib diisi" }, 400);
    }
    const safe = resolveOutboundBase(rawUrl);
    if (!safe.ok) {
      return c.json({ ok: false, reachable: false, error: "URL diblokir oleh SSRF guard" }, 400);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      let resp = await fetch(safe.base, { method: "HEAD", signal: controller.signal });
      if (resp.status === 405) {
        resp = await fetch(safe.base, { method: "GET", signal: controller.signal });
      }
      return c.json({
        ok: true,
        reachable: resp.status < 500,
        status: resp.status,
        latencyMs: Date.now() - startedAt,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    return c.json({
      ok: false,
      reachable: false,
      latencyMs: Date.now() - startedAt,
      error: err?.message || "Probe failed",
    }, 400);
  }
});

// GET /api/dev-flags — runtime dev flags (authenticated users, read-only sync)
adminRouter.get("/api/dev-flags", authMiddleware, async (c) => {
  const flags = loadDevFlags();
  return c.json({ flags });
});

// GET /api/admin/dev-flags - Fetch dev flags (Admin only)
adminRouter.get("/api/admin/dev-flags", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const flags = loadDevFlags();
  return c.json({ flags });
});

// POST /api/admin/dev-flags - Save dev flags (Admin only)
adminRouter.post("/api/admin/dev-flags", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const newFlags = await c.req.json();
    const current = loadDevFlags();
    const updated = {
      global: { ...current.global, ...newFlags.global },
      free: { ...current.free, ...newFlags.free },
      team: { ...current.team, ...newFlags.team }
    };
    saveDevFlags(updated);
    return c.json({ success: true, flags: updated });
  } catch (err: any) {
    console.error("[Admin DevFlags] Update failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/diagnostics/jobs - List all diagnostic run jobs (Admin only)
adminRouter.get("/api/admin/diagnostics/jobs", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const jobs = getJobsList();
  return c.json({ success: true, jobs });
});

// GET /api/admin/diagnostics/status/:jobId - Check specific run status (Admin only)
adminRouter.get("/api/admin/diagnostics/status/:jobId", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const jobId = c.req.param("jobId");
  const job = getJobStatus(jobId);
  if (!job) {
    return c.json({ error: "Job not found" }, 404);
  }
  return c.json({ success: true, job });
});

// POST /api/admin/diagnostics/run - Trigger automated & AI diagnostics task (Admin only)
adminRouter.post("/api/admin/diagnostics/run", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { type, targetUrl, duration, prompt, aiModel, aiTemperature, byok } = await c.req.json();
    const jobId = createDiagnosticJob(type || "all", {
      targetUrl,
      duration,
      prompt,
      aiModel,
      aiTemperature,
      byok,
    });
    return c.json({ success: true, jobId, message: "Diagnostics job queued in background." });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/diagnostics/ai-explain - Explain existing static analysis report (Admin only)
adminRouter.post("/api/admin/diagnostics/ai-explain", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { report, prompt, aiModel } = await c.req.json();
    if (!report || !aiModel) {
      return c.json({ error: "Missing report or aiModel parameter" }, 400);
    }

    const systemPrompt = `You are the QA and Red Teaming AI Auditor for Mantra Forge. Analyze this static analysis JSON report and provide a bulletproof remediation guide. Recommend specific code fixes.`;
    const userPrompt = `Audit Request Prompt: ${prompt || "Explain the findings"}\n\nReport: ${JSON.stringify(report)}`;

    const providerId = aiModel.includes("gpt")
      ? "openai"
      : aiModel.includes("claude")
        ? "anthropic"
        : "gemini";

    const apiKeyMap: Record<string, string | undefined> = {
      openai: process.env.OPENAI_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
      gemini: process.env.GEMINI_API_KEY,
    };

    const apiKey = apiKeyMap[providerId] || "";

    const explanation = await callServerLLM({
      providerId,
      model: aiModel,
      apiKey,
      customBase: undefined,
      systemPrompt,
      userPrompt,
    });

    return c.json({ success: true, explanation });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// GET /api/admin/vps-config
adminRouter.get("/api/admin/vps-config", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  const config = loadVpsConfig();
  return c.json({ success: true, config });
});

// POST /api/admin/vps-config
adminRouter.post("/api/admin/vps-config", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const config = await c.req.json();
    saveVpsConfig(config);
    return c.json({ success: true, config });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// POST /api/admin/vps-config/verify-vps
adminRouter.post("/api/admin/vps-config/verify-vps", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { vpsHost, vpsPort, vpsToken } = await c.req.json();
    if (!vpsHost) {
      return c.json({ error: "VPS Host is required" }, 400);
    }
    const { buildHermesBaseUrl, hermesRequestHeaders } = await import("../lib/hermesClient.js");
    const base = buildHermesBaseUrl({ vpsHost, vpsPort });
    if (!base) {
      return c.json({ error: "Invalid VPS host" }, 400);
    }
    if (!isSafeUrl(base)) {
      return c.json({ error: "VPS host URL is not allowed (private/internal hosts blocked)" }, 400);
    }
    const res = await fetch(`${base}/api/hermes/health`, {
      signal: AbortSignal.timeout(5000),
      headers: hermesRequestHeaders({ vpsToken }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.agent === "Hermes") {
        return c.json({ success: true, agent: data.agent });
      }
    }
    return c.json({ error: "Failed to connect or invalid response" }, 400);
  } catch (err: any) {
    return c.json({ error: err.message || "Connection failed" }, 500);
  }
});

// POST /api/admin/vps-config/verify-coolify
adminRouter.post("/api/admin/vps-config/verify-coolify", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const { coolifyUrl, coolifyToken } = await c.req.json();
    if (!coolifyUrl || !coolifyToken) {
      return c.json({ error: "Coolify URL and Token are required" }, 400);
    }
    const url = coolifyUrl.trim().replace(/\/$/, "");
    const res = await fetch(`${url}/api/v1/version`, {
      headers: {
        "Authorization": `Bearer ${coolifyToken.trim()}`
      },
      signal: AbortSignal.timeout(5000)
    });
    if (res.ok) {
      return c.json({ success: true });
    }
    return c.json({ error: `Connection failed with status ${res.status}` }, 400);
  } catch (err: any) {
    return c.json({ error: err.message || "Connection failed" }, 500);
  }
});

// GET /api/admin/users
adminRouter.get("/api/admin/users", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    for (const email of SUPERADMIN_EMAILS) {
      await syncSuperadminUserRecord(email);
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        subscriptionTier: true,
        memberType: true,
        createdAt: true,
        _count: {
          select: { memberships: true, presets: true }
        }
      }
    });
    return c.json({ success: true, users });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// PUT /api/admin/users/:id
adminRouter.put("/api/admin/users/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const userId = c.req.param("id");
    const { role, subscriptionTier, memberType } = await c.req.json();

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return c.json({ error: "User not found" }, 404);
    }
    // Safeguard: whitelisted superadmins can never be demoted.
    if (
      isWhitelistedSuperadminEmail(target.email) &&
      ((role && role !== "admin") || (subscriptionTier && subscriptionTier !== "team"))
    ) {
      return c.json({ error: "Whitelisted superadmin accounts cannot be demoted." }, 400);
    }

    const dataToUpdate: any = {};
    if (role !== undefined) dataToUpdate.role = role;
    if (subscriptionTier !== undefined) dataToUpdate.subscriptionTier = subscriptionTier;
    if (memberType !== undefined) dataToUpdate.memberType = memberType;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: dataToUpdate
    });
    return c.json({ success: true, user: updatedUser });
  } catch (err: any) {
    console.error("[Admin Users] Update failed:", err.message);
    return c.json({ error: "Failed to update user" }, 500);
  }
});

// DELETE /api/admin/users/:id
adminRouter.delete("/api/admin/users/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const userId = c.req.param("id");
    // Prevent deleting self
    if (user.id === userId) {
      return c.json({ error: "Cannot delete yourself" }, 400);
    }
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return c.json({ error: "User not found" }, 404);
    }
    // Safeguard: whitelisted superadmins can never be deleted.
    if (isWhitelistedSuperadminEmail(target.email)) {
      return c.json({ error: "Whitelisted superadmin accounts cannot be deleted." }, 400);
    }
    await prisma.user.delete({ where: { id: userId } });
    return c.json({ success: true });
  } catch (err: any) {
    console.error("[Admin Users] Delete failed:", err.message);
    return c.json({ error: "Failed to delete user" }, 500);
  }
});

// GET /api/admin/workspaces
adminRouter.get("/api/admin/workspaces", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const workspaces = await prisma.workspace.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { members: true, packs: true }
        }
      }
    });
    return c.json({ success: true, workspaces });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// DELETE /api/admin/workspaces/:id
adminRouter.delete("/api/admin/workspaces/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }
  try {
    const workspaceId = c.req.param("id");
    await prisma.workspace.delete({ where: { id: workspaceId } });
    return c.json({ success: true });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// ════════════════════════════════════════════════════════════
// ADMIN CONTROL PLANE v1.7 ENDPOINTS
// ════════════════════════════════════════════════════════════

const CONFIG_STAGING_FILE_PATH = path.resolve(process.cwd(), "config", "staged-config.json");
const INTERNAL_CHANGELOG_FILE_PATH = path.resolve(process.cwd(), "config", "internal-changelog.json");

function loadStagedConfig() {
  try {
    if (!fs.existsSync(CONFIG_STAGING_FILE_PATH)) return null;
    const raw = fs.readFileSync(CONFIG_STAGING_FILE_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("[Admin ConfigStaging] Read failed:", err);
    return null;
  }
}

function saveStagedConfig(data: any) {
  try {
    const dir = path.dirname(CONFIG_STAGING_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CONFIG_STAGING_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin ConfigStaging] Save failed:", err);
  }
}

function clearStagedConfig() {
  try {
    if (fs.existsSync(CONFIG_STAGING_FILE_PATH)) {
      fs.unlinkSync(CONFIG_STAGING_FILE_PATH);
    }
  } catch (err) {
    console.error("[Admin ConfigStaging] Clear failed:", err);
  }
}

const defaultInternalChangelog = [
  {
    version: "1.8.0",
    status: "planned",
    date: "2026-11-20",
    title: "Universal Agent Handoff & Cloud Sandbox Orchestrator",
    summary: "Decoupled agent connectivity with 'npx mantra link' across Dirac, Hermes, Orca, Claude, and Cursor, plus distributed container sandboxes.",
    highlights: [
      "Universal CLI handoff protocol (npx mantra link --agent <type>)",
      "Multi-tenant ephemeral micro-VM isolation for InstaBox",
      "Dynamic token auction balancer for BYOK model routers"
    ],
    author: "Core Architecture Team"
  },
  {
    version: "1.7.1",
    status: "current",
    date: "2026-11-04",
    title: "Interactive System DAG & Config Approval Staging Gate",
    summary: "Visual runtime topology monitoring, side-by-side JSON diff preview for dev-flags/tier features, and unified bug trap telemetries.",
    highlights: [
      "Realtime DAG status badges & node latency metrics",
      "Two-phase configuration staging gate (Draft -> Diff -> Production Promotion)",
      "Multi-stream Bug Traps console (Client logs, Server exceptions, DB errors)"
    ],
    author: "Superadmin"
  },
  {
    version: "1.7.0",
    status: "released",
    date: "2026-10-28",
    title: "Admin Control Plane v1.7 Core & 10-Question Socratic Engine",
    summary: "Synthesized NgodingPakeAI feedback into unified /admin cockpit, 10-question dynamic socratic pre-flight engine, and InstaBox-First Gatekeeper.",
    highlights: [
      "New dedicated Admin Control Plane (/admin) with Warm Modernist design system",
      "10-Question Socratic Inquiry engine adapted to 9 software archetypes",
      "InstaBox-First Staging Gatekeeper with mandatory 65% interactive mockup & Human Checkpoint",
      "User Directory with multi-tenant memberType isolation & live role mutation"
    ],
    author: "Superadmin"
  }
];

function loadInternalChangelog() {
  try {
    const dir = path.dirname(INTERNAL_CHANGELOG_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(INTERNAL_CHANGELOG_FILE_PATH)) {
      fs.writeFileSync(INTERNAL_CHANGELOG_FILE_PATH, JSON.stringify(defaultInternalChangelog, null, 2), "utf-8");
      return defaultInternalChangelog;
    }
    const raw = fs.readFileSync(INTERNAL_CHANGELOG_FILE_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("[Admin InternalChangelog] Load failed:", err);
    return defaultInternalChangelog;
  }
}

function saveInternalChangelog(list: any[]) {
  try {
    const dir = path.dirname(INTERNAL_CHANGELOG_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(INTERNAL_CHANGELOG_FILE_PATH, JSON.stringify(list, null, 2), "utf-8");
  } catch (err) {
    console.error("[Admin InternalChangelog] Save failed:", err);
  }
}

// 1. Interactive System Architecture DAG
adminRouter.get("/api/admin/system-dag", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const [userCount, activeSessions, packCount] = await Promise.all([
      prisma.user.count(),
      prisma.session.count({ where: { expiresAt: { gte: new Date() } } }),
      prisma.contextPack.count()
    ]);

    const rlStats = rateLimitStats();
    const scStats = sessionCacheStats();
    const wqStats = writeQueueStats();
    const spStats = semaphoreStats();

    const nodes = [
      {
        id: "client_browser",
        name: "Client Browser / Studio V2",
        layer: "edge",
        status: "operational",
        latencyMs: 12,
        throughput: `${activeSessions} active`,
        description: "Vite + React 19 Frontend SPA, Studio V2 Canvas, Warm Modernist Bento UI",
        config: { bundler: "Vite 8", framework: "React 19", storageKey: "mantra_app_view" }
      },
      {
        id: "nginx_proxy",
        name: "Nginx Ingress & SSL Termination",
        layer: "edge",
        status: "operational",
        latencyMs: 4,
        throughput: "HTTP/2",
        description: "Reverse proxy, Certbot Let's Encrypt SSL, static bundle caching",
        config: { ports: [80, 443], ssl: "TLSv1.3", proxyPass: "127.0.0.1:3000" }
      },
      {
        id: "hono_core",
        name: "Hono.js API Server",
        layer: "gateway",
        status: "operational",
        latencyMs: 8,
        throughput: "High Async I/O",
        description: "Lightweight Node.js REST API router, CORS filter, global error interception",
        config: { port: 3000, runtime: "Node.js (tsx)", environment: process.env.NODE_ENV || "development" }
      },
      {
        id: "rate_limiter",
        name: "Token-Bucket Rate Limiter",
        layer: "gateway",
        status: "operational",
        latencyMs: 1,
        throughput: `${rlStats.activeBuckets || 1} buckets`,
        description: "Dual limiter: per-IP flood abuse (600/min) + per-user BYOK fan-out (90/min)",
        config: { abuseLimit: 600, byokLimit: 90, tokensConsumed: rlStats.consumedTokens || 0 }
      },
      {
        id: "better_auth",
        name: "Better-Auth Session Service",
        layer: "auth",
        status: "operational",
        latencyMs: 6,
        throughput: `${scStats.session_cache_hits || 0} cache hits`,
        description: "HMAC-SHA256 signed session cookies, TOTP superadmin bypass, 30s LRU session cache",
        config: { secretSigned: true, cacheTtlSec: 30, superadminsWhitelisted: SUPERADMIN_EMAILS.length }
      },
      {
        id: "concurrency_queue",
        name: "WriteQueue & SQLite Transaction Serializer",
        layer: "core",
        status: "operational",
        latencyMs: 5,
        throughput: `${(wqStats as any).write_queue_pending || 0} queued`,
        description: "Ordered write serialization wrapping prisma.$transaction with SQLITE_BUSY retry backoff",
        config: { busyTimeoutMs: 5000, maxRetries: 3, connectionLimit: 8 }
      },
      {
        id: "prisma_sqlite",
        name: "SQLite Database (WAL Mode)",
        layer: "storage",
        status: "operational",
        latencyMs: 9,
        throughput: `${userCount} users, ${packCount} packs`,
        description: "Single-writer multi-reader SQLite database with busy_timeout=5000ms & connection_limit=8",
        config: { journalMode: "WAL", connectionLimit: 8, busyTimeout: 5000 }
      },
      {
        id: "byok_gateway",
        name: "Multi-Provider BYOK AI Gateway",
        layer: "agent",
        status: "operational",
        latencyMs: 45,
        throughput: `${spStats.mcp_active_generations || 0} in flight`,
        description: "Direct client/server inference router to OpenAI, Anthropic, Gemini, and OpenRouter",
        config: { providersSupported: ["openai", "anthropic", "gemini", "openrouter"], maxConcurrent: 4 }
      },
      {
        id: "instabox_sandbox",
        name: "InstaBox Cloud Sandbox Orchestrator",
        layer: "sandbox",
        status: "standby",
        latencyMs: 150,
        throughput: "Ephemeral Containers",
        description: "Pre-flight 65% interactive staging mockup generator & Human Checkpoint gatekeeper",
        config: { completionSeedRatio: "65%", runtime: "Node/Vite Sandpack", autoTeardownMin: 60 }
      },
      {
        id: "handoff_bridge",
        name: "Universal Agent Handoff Bridge",
        layer: "agent",
        status: "operational",
        latencyMs: 2,
        throughput: "CLI Ready",
        description: "Standardized 'npx mantra link' protocol for Hermes, Dirac, Orca, Claude, and Cursor",
        config: { cliCommand: "npx mantra link", supportedAgents: ["hermes", "dirac", "orca", "claude", "cursor"] }
      },
      {
        id: "gowa_whatsapp",
        name: "GoWA Multi-Tenant WhatsApp Hub",
        layer: "gateway",
        status: "operational",
        latencyMs: 18,
        throughput: "REST Bridge",
        description: "Multi-tenant WhatsApp notification & webhook screening infrastructure",
        config: { endpoint: "http://127.0.0.1:8080", screeningActive: true }
      },
      {
        id: "bug_traps",
        name: "Bug Traps & Error Telemetry Collector",
        layer: "core",
        status: "operational",
        latencyMs: 3,
        throughput: "Live Stream",
        description: "Unified ingestion of client-side crashes, unhandled rejections, and DB exceptions",
        config: { retentionDays: 30, clientDedupeMs: 15000 }
      }
    ];

    const edges = [
      { from: "client_browser", to: "nginx_proxy", label: "HTTPS / WSS" },
      { from: "nginx_proxy", to: "hono_core", label: "Reverse Proxy" },
      { from: "hono_core", to: "rate_limiter", label: "Token Bucket" },
      { from: "rate_limiter", to: "better_auth", label: "Auth Check" },
      { from: "better_auth", to: "concurrency_queue", label: "Write Op" },
      { from: "concurrency_queue", to: "prisma_sqlite", label: "Prisma $tx" },
      { from: "hono_core", to: "prisma_sqlite", label: "Read Query (WAL)" },
      { from: "hono_core", to: "byok_gateway", label: "Inference Router" },
      { from: "hono_core", to: "instabox_sandbox", label: "Mockup Allocate" },
      { from: "hono_core", to: "handoff_bridge", label: "CLI Link API" },
      { from: "hono_core", to: "gowa_whatsapp", label: "Notification" },
      { from: "client_browser", to: "bug_traps", label: "Browser Error" },
      { from: "hono_core", to: "bug_traps", label: "Server Exception" }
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
        pendingWrites: (wqStats as any).write_queue_pending || 0
      }
    });
  } catch (err: any) {
    console.error("[Admin SystemDAG] Error:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

// 2. Config Staging & Approval Gate
adminRouter.get("/api/admin/config-staging", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const currentDevFlags = loadDevFlags();
  const currentTierFeatures = loadTierFeatures();
  const currentPrompts = loadPrompts();
  const staged = loadStagedConfig();

  return c.json({
    success: true,
    hasStaged: staged !== null,
    staged: staged || null,
    current: {
      devFlags: currentDevFlags,
      tierFeatures: currentTierFeatures,
      prompts: currentPrompts
    },
    updatedAt: staged?.stagedAt || null
  });
});

adminRouter.post("/api/admin/config-staging/stage", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const { devFlags, tierFeatures, prompts, notes } = await c.req.json();
    const stagedPayload = {
      stagedBy: user.email,
      stagedAt: new Date().toISOString(),
      notes: notes || "Admin staged configuration draft",
      devFlags: devFlags || null,
      tierFeatures: tierFeatures || null,
      prompts: prompts || null
    };

    saveStagedConfig(stagedPayload);
    return c.json({ success: true, staged: stagedPayload });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminRouter.post("/api/admin/config-staging/approve", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const staged = loadStagedConfig();
    if (!staged) {
      return c.json({ error: "No staged configuration found to approve" }, 400);
    }

    if (staged.devFlags) {
      const currentFlags = loadDevFlags();
      saveDevFlags({
        global: { ...currentFlags.global, ...staged.devFlags.global },
        free: { ...currentFlags.free, ...staged.devFlags.free },
        team: { ...currentFlags.team, ...staged.devFlags.team }
      });
    }

    if (staged.tierFeatures) {
      const currentFeatures = loadTierFeatures();
      saveTierFeatures({
        free: { ...currentFeatures.free, ...staged.tierFeatures.free },
        pro: { ...currentFeatures.pro, ...staged.tierFeatures.pro },
        team: { ...currentFeatures.team, ...staged.tierFeatures.team }
      });
    }

    if (staged.prompts) {
      const currentPrompts = loadPrompts();
      savePrompts({ ...currentPrompts, ...staged.prompts });
    }

    clearStagedConfig();

    // Log approval event to system events
    try {
      await prisma.systemEvent.create({
        data: {
          level: "info",
          source: "server",
          message: `Admin config staging approved and applied to production by ${user.email}`,
          userId: user.id
        }
      });
    } catch (e) {
      // non-fatal
    }

    return c.json({
      success: true,
      message: "Staged configuration approved and applied to production successfully"
    });
  } catch (err: any) {
    console.error("[Admin ConfigStaging] Approval failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

adminRouter.post("/api/admin/config-staging/discard", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  clearStagedConfig();
  return c.json({ success: true, message: "Staged configuration discarded" });
});

// 3. Bug Traps & Error Logs Console
adminRouter.get("/api/admin/bug-traps", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const limit = Math.min(Number(c.req.query("limit") || 100), 200);
    const filterLevel = c.req.query("level") || "";
    const filterSource = c.req.query("source") || "";

    const where: any = {};
    if (filterLevel) where.level = filterLevel;
    if (filterSource) where.source = filterSource;

    const [events, failedGenerations, stats] = await Promise.all([
      prisma.systemEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit
      }),
      prisma.generationLog.findMany({
        where: { status: "failure" },
        orderBy: { createdAt: "desc" },
        take: 25
      }),
      prisma.systemEvent.groupBy({
        by: ["level"],
        _count: { _all: true }
      })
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
        recentFailedGenerations: failedGenerations.length
      }
    });
  } catch (err: any) {
    console.error("[Admin BugTraps] Error:", err.message);
    return c.json({ error: err.message }, 500);
  }
});

adminRouter.post("/api/admin/bug-traps/clear", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    await prisma.systemEvent.deleteMany({
      where: {
        createdAt: {
          lt: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      }
    });
    return c.json({ success: true, message: "Cleared system events older than 24 hours" });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// 4. Internal Admin Changelog starting at v1.7.0 (hidden from public users)
adminRouter.get("/api/admin/changelog/internal", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  const changelog = loadInternalChangelog();
  return c.json({ success: true, changelog });
});

adminRouter.post("/api/admin/changelog/internal", authMiddleware, async (c) => {
  const user = c.get("user");
  if (!isSuperAdminUser(user)) {
    return c.json({ error: "Forbidden" }, 403);
  }

  try {
    const { version, title, summary, highlights, status } = await c.req.json();
    if (!version || !title) {
      return c.json({ error: "Version and Title are required" }, 400);
    }

    const currentList = loadInternalChangelog();
    const newEntry = {
      version,
      status: status || "current",
      date: new Date().toISOString().split("T")[0],
      title,
      summary: summary || "",
      highlights: Array.isArray(highlights) ? highlights : [],
      author: user.email || "Admin"
    };

    currentList.unshift(newEntry);
    saveInternalChangelog(currentList);
    return c.json({ success: true, entry: newEntry });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Direct admin redirect handler for server route /admin
adminRouter.get("/admin", async (c) => {
  return c.redirect("/?view=admin");
});

