import fs from 'fs';
import os from 'os';
import path from 'path';
import { detectDockerEnvironment } from '../system.js';
import { defaultPrompts, defaultTierFeatures, mergeTierFeatures } from '../../lib/tierConfig.js';

const PROMPTS_FILE_PATH = path.resolve(process.cwd(), 'config', 'prompts.json');
const TIER_FEATURES_FILE_PATH = path.resolve(process.cwd(), 'config', 'tier-features.json');
const DEV_FLAGS_FILE_PATH = path.resolve(process.cwd(), 'config', 'dev-flags.json');
const DEPLOYMENTS_FILE_PATH = path.resolve(process.cwd(), 'config', 'deployments.json');
const VPS_CONFIG_FILE_PATH = path.resolve(process.cwd(), 'config', 'vps-config.json');
const CONFIG_STAGING_FILE_PATH = path.resolve(process.cwd(), 'config', 'staged-config.json');
const INTERNAL_CHANGELOG_FILE_PATH = path.resolve(
  process.cwd(),
  'config',
  'internal-changelog.json'
);

const LEGACY_MOCK_IDS = new Set(['d1', 'd2', 'd3']);

export const defaultDevFlags = {
  global: {
    showDebugLogs: false,
    bypassValidationWarnings: false,
    autoMcpSync: true,
    mantraEngineStatus: 'active',
    routingStrategy: 'quality-optimized',
    requireAdminActivation: false,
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
      agentBrowserMcp: false,
    },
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
      agentBrowserMcp: true,
    },
  },
};

const defaultVpsConfig = {
  vpsHost: '',
  vpsPort: '443',
  vpsToken: '',
  coolifyUrl: '',
  coolifyToken: '',
};

const defaultInternalChangelog = [
  {
    version: '2.0.0',
    status: 'current',
    date: '2026-11-29',
    title: 'Studio V3 Unified Architecture & Security Hardening',
    summary:
      'Unified Studio V2 and Legacy Context Forge into a single modular Studio V3 workspace with Demo Mode, hardened multi-tenant isolation, and sandboxed preview.',
    highlights: [
      'Unified 4-mode Studio V3 workflow (Idea & Stack, Spec & Blueprint, Files & Code, Preview & Handoff)',
      'Interactive Landing Hero Demo at / with 1-click Demo Mode launch into /studio',
      'Strict multi-tenant pack isolation, tightened agentic auth, and sandboxed srcDoc preview',
    ],
    author: 'Core Architecture Team',
  },
  {
    version: '1.7.1',
    status: 'released',
    date: '2026-11-04',
    title: 'Interactive System DAG & Config Approval Staging Gate',
    summary:
      'Visual runtime topology monitoring, side-by-side JSON diff preview for dev-flags/tier features, and unified bug trap telemetries.',
    highlights: [
      'Realtime DAG status badges & node latency metrics',
      'Two-phase configuration staging gate (Draft -> Diff -> Production Promotion)',
      'Multi-stream Bug Traps console (Client logs, Server exceptions, DB errors)',
    ],
    author: 'Superadmin',
  },
];

function ensureDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadTierFeatures() {
  try {
    ensureDir(TIER_FEATURES_FILE_PATH);
    if (!fs.existsSync(TIER_FEATURES_FILE_PATH)) {
      fs.writeFileSync(
        TIER_FEATURES_FILE_PATH,
        JSON.stringify(defaultTierFeatures, null, 2),
        'utf-8'
      );
      return defaultTierFeatures;
    }
    const raw = fs.readFileSync(TIER_FEATURES_FILE_PATH, 'utf-8');
    return mergeTierFeatures(JSON.parse(raw));
  } catch (err) {
    console.error('[Admin TierFeatures] Load failed, returning defaults:', err);
    return defaultTierFeatures;
  }
}

export function saveTierFeatures(features: any) {
  try {
    ensureDir(TIER_FEATURES_FILE_PATH);
    fs.writeFileSync(TIER_FEATURES_FILE_PATH, JSON.stringify(features, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin TierFeatures] Save failed:', err);
  }
}

export function loadPrompts() {
  try {
    ensureDir(PROMPTS_FILE_PATH);
    if (!fs.existsSync(PROMPTS_FILE_PATH)) {
      fs.writeFileSync(PROMPTS_FILE_PATH, JSON.stringify(defaultPrompts, null, 2), 'utf-8');
      return defaultPrompts;
    }
    return JSON.parse(fs.readFileSync(PROMPTS_FILE_PATH, 'utf-8'));
  } catch (err) {
    console.error('[Admin Prompts] Load failed, returning defaults:', err);
    return defaultPrompts;
  }
}

export function savePrompts(prompts: any) {
  try {
    ensureDir(PROMPTS_FILE_PATH);
    fs.writeFileSync(PROMPTS_FILE_PATH, JSON.stringify(prompts, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin Prompts] Save failed:', err);
  }
}

export function loadDevFlags() {
  try {
    ensureDir(DEV_FLAGS_FILE_PATH);
    if (!fs.existsSync(DEV_FLAGS_FILE_PATH)) {
      fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(defaultDevFlags, null, 2), 'utf-8');
      return defaultDevFlags;
    }
    const parsed = JSON.parse(fs.readFileSync(DEV_FLAGS_FILE_PATH, 'utf-8'));
    if (!parsed.global) {
      fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(defaultDevFlags, null, 2), 'utf-8');
      return defaultDevFlags;
    }
    return {
      global: { ...defaultDevFlags.global, ...parsed.global },
      free: { ...defaultDevFlags.free, ...parsed.free },
      team: { ...defaultDevFlags.team, ...parsed.team },
    };
  } catch (err) {
    console.error('[Admin DevFlags] Load failed, returning defaults:', err);
    return defaultDevFlags;
  }
}

export function saveDevFlags(flags: any) {
  try {
    ensureDir(DEV_FLAGS_FILE_PATH);
    fs.writeFileSync(DEV_FLAGS_FILE_PATH, JSON.stringify(flags, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin DevFlags] Save failed:', err);
  }
}

export function loadDeployments() {
  try {
    ensureDir(DEPLOYMENTS_FILE_PATH);
    if (!fs.existsSync(DEPLOYMENTS_FILE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(DEPLOYMENTS_FILE_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(
      (d) => d && !LEGACY_MOCK_IDS.has(d.id) && !String(d.platform || '').includes('154.23.4.12')
    );
    if (cleaned.length !== parsed.length) saveDeployments(cleaned);
    return cleaned;
  } catch (err) {
    console.error('[Deployments] Load failed, returning empty:', err);
    return [];
  }
}

export function saveDeployments(list: any[]) {
  try {
    ensureDir(DEPLOYMENTS_FILE_PATH);
    fs.writeFileSync(DEPLOYMENTS_FILE_PATH, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Deployments] Save failed:', err);
  }
}

export function recordServerBootEvent() {
  try {
    const list = loadDeployments();
    const inDocker = detectDockerEnvironment();
    const entry = {
      id: `boot-${Date.now().toString(36)}`,
      projectName: 'Mantra Forge Server',
      platform: inDocker ? `Docker (${os.hostname()})` : `${os.platform()} (${os.hostname()})`,
      status: 'running',
      version: `v${process.env.npm_package_version || '1.0.0'} (${process.version})`,
      triggeredBy: `pid:${process.pid}`,
      createdAt: new Date().toISOString(),
      logs: `Server booted in ${process.env.NODE_ENV || 'development'} mode on ${os.hostname()} (${os.arch()}, ${os.cpus().length} vCPU).`,
    };
    list.unshift(entry);
    if (list.length > 50) list.length = 50;
    saveDeployments(list);
  } catch (err) {
    console.error('[Deployments] Boot event record failed:', err);
  }
}

export function loadVpsConfig() {
  try {
    ensureDir(VPS_CONFIG_FILE_PATH);
    if (!fs.existsSync(VPS_CONFIG_FILE_PATH)) {
      fs.writeFileSync(VPS_CONFIG_FILE_PATH, JSON.stringify(defaultVpsConfig, null, 2), 'utf-8');
      return defaultVpsConfig;
    }
    return { ...defaultVpsConfig, ...JSON.parse(fs.readFileSync(VPS_CONFIG_FILE_PATH, 'utf-8')) };
  } catch (err) {
    console.error('[Admin VpsConfig] Load failed, returning defaults:', err);
    return defaultVpsConfig;
  }
}

export function saveVpsConfig(config: any) {
  try {
    ensureDir(VPS_CONFIG_FILE_PATH);
    fs.writeFileSync(VPS_CONFIG_FILE_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin VpsConfig] Save failed:', err);
  }
}

export function loadStagedConfig() {
  try {
    if (!fs.existsSync(CONFIG_STAGING_FILE_PATH)) return null;
    return JSON.parse(fs.readFileSync(CONFIG_STAGING_FILE_PATH, 'utf-8'));
  } catch (err) {
    console.error('[Admin ConfigStaging] Read failed:', err);
    return null;
  }
}

export function saveStagedConfig(data: any) {
  try {
    ensureDir(CONFIG_STAGING_FILE_PATH);
    fs.writeFileSync(CONFIG_STAGING_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin ConfigStaging] Save failed:', err);
  }
}

export function clearStagedConfig() {
  try {
    if (fs.existsSync(CONFIG_STAGING_FILE_PATH)) {
      fs.unlinkSync(CONFIG_STAGING_FILE_PATH);
    }
  } catch (err) {
    console.error('[Admin ConfigStaging] Clear failed:', err);
  }
}

export function loadInternalChangelog() {
  try {
    ensureDir(INTERNAL_CHANGELOG_FILE_PATH);
    if (!fs.existsSync(INTERNAL_CHANGELOG_FILE_PATH)) {
      fs.writeFileSync(
        INTERNAL_CHANGELOG_FILE_PATH,
        JSON.stringify(defaultInternalChangelog, null, 2),
        'utf-8'
      );
      return defaultInternalChangelog;
    }
    return JSON.parse(fs.readFileSync(INTERNAL_CHANGELOG_FILE_PATH, 'utf-8'));
  } catch (err) {
    console.error('[Admin InternalChangelog] Load failed:', err);
    return defaultInternalChangelog;
  }
}

export function saveInternalChangelog(list: any[]) {
  try {
    ensureDir(INTERNAL_CHANGELOG_FILE_PATH);
    fs.writeFileSync(INTERNAL_CHANGELOG_FILE_PATH, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Admin InternalChangelog] Save failed:', err);
  }
}
