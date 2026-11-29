import { Hono } from "hono";
import fs from "fs";
import os from "os";
import path from "path";
import { authMiddleware } from "../middleware/auth.js";
import { prisma } from "../auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";

export const systemRouter = new Hono<{ Variables: { user: any } }>();

export function detectDockerEnvironment(): boolean {
  try {
    if (fs.existsSync("/.dockerenv")) return true;
  } catch {
    // ignore
  }
  try {
    if (fs.existsSync("/proc/1/cgroup")) {
      const cgroup = fs.readFileSync("/proc/1/cgroup", "utf-8");
      if (/docker|containerd|kubepods/i.test(cgroup)) return true;
    }
  } catch {
    // ignore
  }
  return false;
}

function resolveSqliteDbStats(): {
  kind: "sqlite" | "external";
  fileName: string | null;
  filePath: string | null;
  sizeKB: number | null;
} {
  const dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl.startsWith("file:")) {
    return { kind: "external", fileName: null, filePath: null, sizeKB: null };
  }
  const rawPath = dbUrl.slice("file:".length).split("?")[0];
  const resolved = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(process.cwd(), "prisma", rawPath);
  const fallbackResolved = fs.existsSync(resolved)
    ? resolved
    : path.resolve(process.cwd(), rawPath);

  let sizeKB: number | null = null;
  try {
    if (fs.existsSync(fallbackResolved)) {
      const stat = fs.statSync(fallbackResolved);
      sizeKB = Math.round((stat.size / 1024) * 10) / 10;
    }
  } catch {
    // ignore
  }

  return {
    kind: "sqlite",
    fileName: path.basename(fallbackResolved),
    filePath: fallbackResolved,
    sizeKB,
  };
}

export async function collectRuntimeInfo(headers: {
  host?: string;
  forwardedHost?: string;
  forwardedProto?: string;
  forwardedFor?: string;
  realIp?: string;
  cfRay?: string;
}) {
  const inDocker = detectDockerEnvironment();
  const reqHost = headers.forwardedHost || headers.host || os.hostname();
  const protocol = headers.forwardedProto || "http";
  const tlsActive = protocol === "https";
  const proxyDetected = Boolean(
    headers.forwardedFor || headers.forwardedProto || headers.forwardedHost || headers.realIp,
  );
  const isLocalhost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqHost);

  const envSignals = {
    vercel: Boolean(process.env.VERCEL),
    cloudflare: Boolean(process.env.CF_PAGES || headers.cfRay),
    coolify: Boolean(process.env.COOLIFY_FQDN || process.env.COOLIFY_APP_ID),
    dokploy: Boolean(process.env.DOKPLOY || (inDocker && proxyDetected && !isLocalhost)),
    fly: Boolean(process.env.FLY_APP_NAME),
    railway: Boolean(process.env.RAILWAY_ENVIRONMENT),
    render: Boolean(process.env.RENDER),
  };

  let detectedPlatform = "Linux / Custom VPS Node.js";
  if (envSignals.vercel) {
    detectedPlatform = "Vercel Edge / Serverless";
  } else if (envSignals.cloudflare && !inDocker) {
    detectedPlatform = "Cloudflare Pages & Edge Workers";
  } else if (envSignals.coolify) {
    detectedPlatform = "Coolify Docker Container";
  } else if (envSignals.fly) {
    detectedPlatform = "Fly.io Container Runtime";
  } else if (envSignals.railway) {
    detectedPlatform = "Railway Container Runtime";
  } else if (inDocker && tlsActive && !isLocalhost) {
    detectedPlatform = headers.cfRay
      ? "Docker VPS + Reverse Proxy (TLS + Cloudflare)"
      : "Docker VPS + HTTPS Reverse Proxy (Dokploy / Traefik)";
  } else if (inDocker) {
    detectedPlatform = "Docker Container Runtime";
  } else if (isLocalhost) {
    detectedPlatform = "Local Node.js Development Server";
  }

  const totalMB = Math.round(os.totalmem() / 1024 / 1024);
  const freeMB = Math.round(os.freemem() / 1024 / 1024);
  const mem = process.memoryUsage();
  const dbStart = Date.now();
  let dbConnected = false;
  let journalMode = "unknown";
  let dbLatencyMs: number | null = null;
  let dbError: string | null = null;

  try {
    const modeRows = (await prisma.$queryRawUnsafe("PRAGMA journal_mode")) as Array<{
      journal_mode?: string;
    }>;
    journalMode = modeRows?.[0]?.journal_mode || "unknown";
    dbConnected = true;
    dbLatencyMs = Date.now() - dbStart;
  } catch (err: any) {
    dbError = err?.message || String(err);
  }

  const sqliteStats = resolveSqliteDbStats();

  return {
    detectedPlatform,
    inDocker,
    envSignals,
    host: {
      hostname: os.hostname(),
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      cpuCores: os.cpus().length,
      loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
    },
    memory: {
      totalMB,
      freeMB,
      usedMB: totalMB - freeMB,
      processRssMB: Math.round(mem.rss / 1024 / 1024),
      heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024),
    },
    runtime: {
      nodeVersion: process.version,
      uptimeSec: Math.floor(process.uptime()),
      nodeEnv: process.env.NODE_ENV || "development",
      port: Number(process.env.PORT) || 3000,
      appUrl: process.env.BETTER_AUTH_URL || null,
    },
    request: {
      host: reqHost,
      protocol,
      tlsActive,
      proxyDetected,
      cloudflareRay: Boolean(headers.cfRay),
    },
    database: {
      connected: dbConnected,
      journalMode,
      latencyMs: dbLatencyMs,
      kind: sqliteStats.kind,
      fileName: sqliteStats.fileName,
      filePath: sqliteStats.filePath,
      sizeKB: sqliteStats.sizeKB,
      error: dbError,
    },
    checkedAt: new Date().toISOString(),
  };
}

/**
 * GET /api/system/runtime
 * Real server runtime, container, reverse-proxy/TLS, and SQLite health inspection.
 */
systemRouter.get("/api/system/runtime", authMiddleware, async (c) => {
  const user = c.get("user");
  const isAdmin = isSuperAdminUser(user);

  const info = await collectRuntimeInfo({
    host: c.req.header("host"),
    forwardedHost: c.req.header("x-forwarded-host"),
    forwardedProto: c.req.header("x-forwarded-proto"),
    forwardedFor: c.req.header("x-forwarded-for"),
    realIp: c.req.header("x-real-ip"),
    cfRay: c.req.header("cf-ray"),
  });

  if (!isAdmin && info.database) {
    info.database = {
      ...info.database,
      filePath: null,
    };
  }

  return c.json({ ok: true, ...info });
});
