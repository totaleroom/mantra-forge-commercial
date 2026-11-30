import { Hono } from "hono";
import fs from "fs";
import os from "os";
import path from "path";
import { authMiddleware } from "../middleware/auth.js";
import { auth, prisma } from "../auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { isBetterAuthSecretConfigured } from "../lib/session.js";
import { isMayarBillingEnabled, getMayarConfig } from "../lib/mayar.js";
import { getBugTrapSummary, getRecentRingEvents } from "../lib/systemLogger.js";

export const systemRouter = new Hono<{ Variables: { user: any } }>();

export type ProbeStatus = "ok" | "warn" | "fail";

export interface HealthProbe {
  name: string;
  status: ProbeStatus;
  latencyMs?: number | null;
  detail: string;
}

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

/** Read Linux distribution name safely from /etc/os-release (e.g. Debian GNU/Linux 13 (trixie)). */
export function detectOsDistro(): string {
  if (os.platform() !== "linux") {
    return `${os.platform()} ${os.release()}`;
  }
  try {
    if (fs.existsSync("/etc/os-release")) {
      const raw = fs.readFileSync("/etc/os-release", "utf-8");
      const pretty = raw.match(/^PRETTY_NAME=(?:"([^"]+)"|([^\n]+))/m);
      if (pretty) return (pretty[1] || pretty[2] || "").trim();
    }
  } catch {
    // ignore
  }
  return `Linux ${os.release()}`;
}

function resolveSqliteDbStats(): {
  kind: "sqlite" | "external";
  fileName: string | null;
  filePath: string | null;
  dirPath: string | null;
  sizeKB: number | null;
} {
  const dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl.startsWith("file:")) {
    return { kind: "external", fileName: null, filePath: null, dirPath: null, sizeKB: null };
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
    dirPath: path.dirname(fallbackResolved),
    sizeKB,
  };
}

function checkStorageWritable(targetDir: string | null): { writable: boolean; detail: string } {
  const dir = targetDir && fs.existsSync(targetDir) ? targetDir : os.tmpdir();
  try {
    fs.accessSync(dir, fs.constants.W_OK);
    return { writable: true, detail: "Data storage writable" };
  } catch (err: any) {
    return { writable: false, detail: `Storage not writable: ${err?.code || "EACCES"}` };
  }
}

export function getPaymentGatewayReadiness() {
  const mayarEnabled = isMayarBillingEnabled();
  const mayarConfig = getMayarConfig();
  const polarEnabled = Boolean(process.env.POLAR_ACCESS_TOKEN?.trim());
  const mayarWebhookConfigured = Boolean(process.env.MAYAR_WEBHOOK_SECRET?.trim());
  const polarWebhookConfigured = Boolean(process.env.POLAR_WEBHOOK_SECRET?.trim());

  const activeProvider: "mayar" | "polar" | "sandbox" = mayarEnabled
    ? "mayar"
    : polarEnabled
      ? "polar"
      : "sandbox";

  return {
    activeProvider,
    currency: activeProvider === "mayar" ? "IDR" : "USD",
    mayar: {
      configured: mayarEnabled,
      sandbox: mayarConfig?.isSandbox ?? false,
      webhookSecretConfigured: mayarWebhookConfigured,
    },
    polar: {
      configured: polarEnabled,
      webhookSecretConfigured: polarWebhookConfigured,
      proProductConfigured: Boolean(process.env.POLAR_PRO_PRODUCT_ID?.trim()),
      teamProductConfigured: Boolean(process.env.POLAR_TEAM_PRODUCT_ID?.trim()),
    },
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
  const distro = detectOsDistro();
  const reqHost = headers.forwardedHost || headers.host || os.hostname();
  const protocol = headers.forwardedProto || "http";
  const tlsActive = protocol === "https";
  const proxyDetected = Boolean(
    headers.forwardedFor || headers.forwardedProto || headers.forwardedHost || headers.realIp,
  );
  const isLocalhost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqHost);
  const isSystemd = Boolean(process.env.INVOCATION_ID || process.env.JOURNAL_STREAM);
  const isCloudRun = Boolean(process.env.K_SERVICE || /\.run\.app$/i.test(reqHost));

  const envSignals = {
    vercel: Boolean(process.env.VERCEL),
    cloudflare: Boolean(process.env.CF_PAGES || headers.cfRay),
    coolify: Boolean(process.env.COOLIFY_FQDN || process.env.COOLIFY_APP_ID),
    dokploy: Boolean(process.env.DOKPLOY === "true" || (inDocker && proxyDetected && !isLocalhost && !isCloudRun)),
    cloudRun: isCloudRun,
    fly: Boolean(process.env.FLY_APP_NAME),
    railway: Boolean(process.env.RAILWAY_ENVIRONMENT),
    render: Boolean(process.env.RENDER),
    systemd: isSystemd,
  };

  let detectedPlatform = `Linux / Bare-Metal VPS (${distro})`;
  if (envSignals.vercel) {
    detectedPlatform = "Vercel Edge / Serverless";
  } else if (envSignals.cloudRun) {
    detectedPlatform = "Google Cloud Run / Preview Container";
  } else if (envSignals.cloudflare && !inDocker) {
    detectedPlatform = "Cloudflare Pages & Edge Workers";
  } else if (envSignals.coolify) {
    detectedPlatform = "Coolify Docker Container";
  } else if (envSignals.fly) {
    detectedPlatform = "Fly.io Container Runtime";
  } else if (envSignals.railway) {
    detectedPlatform = "Railway Container Runtime";
  } else if (envSignals.render) {
    detectedPlatform = "Render Web Service";
  } else if (inDocker && tlsActive && !isLocalhost) {
    detectedPlatform = headers.cfRay
      ? `Docker VPS + Reverse Proxy (TLS + Cloudflare · ${distro})`
      : `Dokploy / Traefik Docker VPS (${distro})`;
  } else if (inDocker) {
    detectedPlatform = `Docker Container Runtime (${distro})`;
  } else if (isSystemd) {
    detectedPlatform = `VPS systemd Service (${distro})`;
  } else if (isLocalhost) {
    detectedPlatform = `Local Node.js Development (${distro})`;
  }

  const totalMB = Math.round(os.totalmem() / 1024 / 1024);
  const freeMB = Math.round(os.freemem() / 1024 / 1024);
  const usedMB = Math.max(0, totalMB - freeMB);
  const memUsedPct = totalMB > 0 ? Math.round((usedMB / totalMB) * 100) : 0;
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
  const storageCheck = checkStorageWritable(sqliteStats.dirPath);
  const authSecretReady = isBetterAuthSecretConfigured();
  const paymentGateway = getPaymentGatewayReadiness();
  const bugTrap = getBugTrapSummary();

  const probes: HealthProbe[] = [
    {
      name: "database",
      status: dbConnected ? (dbLatencyMs !== null && dbLatencyMs > 500 ? "warn" : "ok") : "fail",
      latencyMs: dbLatencyMs,
      detail: dbConnected
        ? `SQLite (${journalMode}) connected · ${sqliteStats.sizeKB ?? 0} KB`
        : `Database unreachable: ${dbError || "connection failed"}`,
    },
    {
      name: "storage",
      status: storageCheck.writable ? "ok" : "fail",
      detail: storageCheck.detail,
    },
    {
      name: "memory",
      status: memUsedPct >= 95 ? "fail" : memUsedPct >= 85 ? "warn" : "ok",
      detail: `Process RSS ${Math.round(mem.rss / 1024 / 1024)} MB · Host RAM ${memUsedPct}% (${usedMB}/${totalMB} MB)`,
    },
    {
      name: "auth",
      status: authSecretReady ? "ok" : process.env.NODE_ENV === "production" ? "fail" : "warn",
      detail: authSecretReady
        ? `BETTER_AUTH_SECRET active · TLS ${tlsActive ? "HTTPS" : "HTTP"}`
        : "Ephemeral dev secret active — set BETTER_AUTH_SECRET for production",
    },
    {
      name: "paymentGateway",
      status: paymentGateway.activeProvider === "sandbox" ? "warn" : "ok",
      detail:
        paymentGateway.activeProvider === "sandbox"
          ? "Sandbox mode (set MAYAR_API_KEY or POLAR_ACCESS_TOKEN when ready)"
          : `${paymentGateway.activeProvider.toUpperCase()} active (${paymentGateway.currency})`,
    },
    {
      name: "bugTrap",
      status: bugTrap.recentErrors1h >= 20 ? "warn" : "ok",
      detail: `Active · ${bugTrap.recentErrors1h} error(s) in last 1h · ${bugTrap.ringBufferSize} buffered`,
    },
  ];

  const hasFail = probes.some((p) => p.status === "fail");
  const hasWarn = probes.some((p) => p.status === "warn");
  const overallStatus: "healthy" | "degraded" | "unhealthy" = hasFail
    ? "unhealthy"
    : hasWarn
      ? "degraded"
      : "healthy";

  return {
    status: overallStatus,
    httpStatus: hasFail ? 503 : 200,
    detectedPlatform,
    osDistro: distro,
    inDocker,
    envSignals,
    probes,
    paymentGateway,
    auth: {
      secretConfigured: authSecretReady,
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      githubOAuthEnabled: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    },
    bugTrap,
    host: {
      hostname: os.hostname(),
      platform: os.platform(),
      distro,
      release: os.release(),
      arch: os.arch(),
      cpuCores: os.cpus().length,
      loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
    },
    memory: {
      totalMB,
      freeMB,
      usedMB,
      usedPct: memUsedPct,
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
 * Compact adaptive payload safe for public /api/health probes (Dokploy, Docker HEALTHCHECK, Uptime Kuma).
 */
export async function collectPublicAdaptiveHealth(headers: {
  host?: string;
  forwardedHost?: string;
  forwardedProto?: string;
  forwardedFor?: string;
  realIp?: string;
  cfRay?: string;
}) {
  const info = await collectRuntimeInfo(headers);
  return {
    httpStatus: info.httpStatus,
    body: {
      status: info.status === "unhealthy" ? "unhealthy" : "ok",
      health: info.status,
      version: process.env.npm_package_version || "1.0.0",
      uptime: info.runtime.uptimeSec,
      environment: info.runtime.nodeEnv,
      platform: info.detectedPlatform,
      distro: info.osDistro,
      inDocker: info.inDocker,
      tlsActive: info.request.tlsActive,
      proxyDetected: info.request.proxyDetected,
      checks: Object.fromEntries(info.probes.map((p) => [p.name, p.status])),
      probes: info.probes,
      memory: {
        processRssMB: info.memory.processRssMB,
        heapUsedMB: info.memory.heapUsedMB,
        hostUsedPct: info.memory.usedPct,
      },
      database: {
        connected: info.database.connected,
        journalMode: info.database.journalMode,
        latencyMs: info.database.latencyMs,
      },
      paymentGateway: info.paymentGateway,
      auth: info.auth,
      bugTrap: info.bugTrap,
      timestamp: info.checkedAt,
    },
  };
}

async function resolveOptionalUser(c: any): Promise<any | null> {
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    return session?.user ?? null;
  } catch {
    return null;
  }
}

/**
 * GET /api/system/diagnostics
 * Adaptive diagnostics for Settings → Health & Diagnostics + Logs & Bug Trap panels.
 * Returns safe runtime & ring-buffer diagnostics for all visitors; unlocks full host/DB paths for superadmins.
 */
systemRouter.get("/api/system/diagnostics", async (c) => {
  const user = await resolveOptionalUser(c);
  const isAdmin = Boolean(user && isSuperAdminUser(user));

  const info = await collectRuntimeInfo({
    host: c.req.header("host"),
    forwardedHost: c.req.header("x-forwarded-host"),
    forwardedProto: c.req.header("x-forwarded-proto"),
    forwardedFor: c.req.header("x-forwarded-for"),
    realIp: c.req.header("x-real-ip"),
    cfRay: c.req.header("cf-ray"),
  });

  const recentEvents = getRecentRingEvents(isAdmin ? 50 : 15);

  if (!isAdmin) {
    return c.json({
      ok: true,
      isAdmin: false,
      status: info.status,
      detectedPlatform: info.detectedPlatform,
      osDistro: info.osDistro,
      inDocker: info.inDocker,
      probes: info.probes,
      paymentGateway: info.paymentGateway,
      auth: info.auth,
      bugTrap: info.bugTrap,
      memory: info.memory,
      runtime: {
        nodeVersion: info.runtime.nodeVersion,
        uptimeSec: info.runtime.uptimeSec,
        nodeEnv: info.runtime.nodeEnv,
      },
      request: {
        host: info.request.host,
        protocol: info.request.protocol,
        tlsActive: info.request.tlsActive,
        proxyDetected: info.request.proxyDetected,
      },
      database: {
        connected: info.database.connected,
        journalMode: info.database.journalMode,
        latencyMs: info.database.latencyMs,
        kind: info.database.kind,
        sizeKB: info.database.sizeKB,
      },
      recentEvents,
      checkedAt: info.checkedAt,
    });
  }

  return c.json({
    ok: true,
    isAdmin: true,
    ...info,
    recentEvents,
  });
});

/**
 * GET /api/system/runtime
 * Real server runtime, container, reverse-proxy/TLS, and SQLite health inspection (authenticated).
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
