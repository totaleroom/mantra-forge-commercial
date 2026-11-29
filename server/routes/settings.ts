import { Hono } from "hono";
import fs from "fs";
import path from "path";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { isSuperAdminUser } from "../lib/superadmin.js";
import { resolveBillingTier } from "../lib/tierResolver.js";
import { loadRuntimeTierFeatures } from "../lib/tierConfig.js";

export const settingsRouter = new Hono<{ Variables: { user: any } }>();

const DEV_FLAGS_FILE_PATH = path.resolve(process.cwd(), "config", "dev-flags.json");
const USER_PREFS_FILE_PATH = path.resolve(process.cwd(), "config", "user-preferences.json");

const defaultDevFlags = {
  global: {
    showDebugLogs: false,
    bypassValidationWarnings: false,
    autoMcpSync: true,
    mantraEngineStatus: "active",
    routingStrategy: "quality-optimized",
  },
  free: {
    simulatedDelayMeta: 600, simulatedDelayFile: 450, maxTokenMultiplier: 1.0,
    aiTemperature: 0.7, aiMaxOutputTokens: 2500, enableContextCompression: false, enableSelfCorrection: false,
    allowedMcps: { memori: false, chromeDevtools: false, agentBrowserMcp: false },
  },
  team: {
    simulatedDelayMeta: 0, simulatedDelayFile: 0, maxTokenMultiplier: 2.0,
    aiTemperature: 0.4, aiMaxOutputTokens: 8000, enableContextCompression: true, enableSelfCorrection: true,
    allowedMcps: { memori: true, chromeDevtools: true, agentBrowserMcp: true },
  },
};

const DEFAULT_USER_PREFS = {
  rtkEnabled: false,
  cavemanEnabled: false,
  cavemanLevel: 'full',
  pushEnabled: true,
  apiBaseOverride: "",
};

function loadDevFlags() {
  try {
    const dir = path.dirname(DEV_FLAGS_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(DEV_FLAGS_FILE_PATH)) {
      fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(defaultDevFlags, null, 2), "utf-8");
      return defaultDevFlags;
    }
    const parsed = JSON.parse(fs.readFileSync(DEV_FLAGS_FILE_PATH, "utf-8"));
    if (!parsed.global) return defaultDevFlags;
    return {
      global: { ...defaultDevFlags.global, ...parsed.global },
      free: {
        ...defaultDevFlags.free,
        ...parsed.free,
        allowedMcps: { ...defaultDevFlags.free.allowedMcps, ...(parsed.free?.allowedMcps || {}) },
      },
      team: {
        ...defaultDevFlags.team,
        ...parsed.team,
        allowedMcps: { ...defaultDevFlags.team.allowedMcps, ...(parsed.team?.allowedMcps || {}) },
      },
    };
  } catch (err) {
    console.error("[Settings] dev-flags load failed:", err);
    return defaultDevFlags;
  }
}

function loadAllUserPrefs(): Record<string, typeof DEFAULT_USER_PREFS> {
  try {
    const dir = path.dirname(USER_PREFS_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(USER_PREFS_FILE_PATH)) {
      fs.writeFileSync(USER_PREFS_FILE_PATH, JSON.stringify({}, null, 2), "utf-8");
      return {};
    }
    return JSON.parse(fs.readFileSync(USER_PREFS_FILE_PATH, "utf-8"));
  } catch (err) {
    console.error("[Settings] user-preferences load failed:", err);
    return {};
  }
}

function saveAllUserPrefs(all: Record<string, typeof DEFAULT_USER_PREFS>) {
  const dir = path.dirname(USER_PREFS_FILE_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(USER_PREFS_FILE_PATH, JSON.stringify(all, null, 2), "utf-8");
}

// GET /api/settings/runtime — tier features + dev flags + resolved tier (single fetch for UI gates)
settingsRouter.get("/api/settings/runtime", authMiddleware, async (c) => {
  const user = c.get("user");
  const tier = resolveBillingTier(user);
  return c.json({
    tier,
    isAdmin: isSuperAdminUser(user),
    tierFeatures: loadRuntimeTierFeatures(),
    devFlags: loadDevFlags(),
    devFlagNote: "Pro tier inherits the team engine bucket at runtime.",
  });
});

// GET /api/user/preferences — synced UI preferences (RTK, Caveman, push, API override)
settingsRouter.get("/api/user/preferences", authMiddleware, async (c) => {
  const user = c.get("user");
  const all = loadAllUserPrefs();
  const prefs = { ...DEFAULT_USER_PREFS, ...(all[user.id] || {}) };
  return c.json({ preferences: prefs });
});

// PATCH /api/user/preferences — merge partial preferences
settingsRouter.patch("/api/user/preferences", authMiddleware, async (c) => {
  const user = c.get("user");
  try {
    const patch = await c.req.json();
    const all = loadAllUserPrefs();
    const current = { ...DEFAULT_USER_PREFS, ...(all[user.id] || {}) };
    const allowedKeys = Object.keys(DEFAULT_USER_PREFS);
    const next = { ...current };
    for (const key of allowedKeys as (keyof typeof DEFAULT_USER_PREFS)[]) {
      if (patch[key] !== undefined) {
        (next as Record<string, unknown>)[key] = patch[key];
      }
    }
    await prisma.$transaction(async () => {
      all[user.id] = next;
      saveAllUserPrefs(all);
    });
    return c.json({ success: true, preferences: next });
  } catch (err: any) {
    console.error("[Settings] preferences save failed:", err.message);
    return c.json({ error: err.message }, 500);
  }
});
