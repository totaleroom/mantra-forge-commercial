import { DEF_DEV_FLAGS } from '../data/settingsConstants.js';

const STORAGE_KEY = 'mantra-dev-flags';
const CHANGE_EVENT = 'mantra-dev-flags-changed';

/** Normalize legacy flat schema or partial saves into nested structure. */
export function normalizeDevFlags(raw) {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEF_DEV_FLAGS);
  }
  if (!raw.global) {
    return structuredClone(DEF_DEV_FLAGS);
  }
  return {
    global: { ...DEF_DEV_FLAGS.global, ...raw.global },
    free: {
      ...DEF_DEV_FLAGS.free,
      ...raw.free,
      allowedMcps: { ...DEF_DEV_FLAGS.free.allowedMcps, ...(raw.free?.allowedMcps || {}) },
    },
    team: {
      ...DEF_DEV_FLAGS.team,
      ...raw.team,
      allowedMcps: { ...DEF_DEV_FLAGS.team.allowedMcps, ...(raw.team?.allowedMcps || {}) },
    },
  };
}

export function loadDevFlagsFromStorage() {
  if (typeof localStorage === 'undefined') {
    return structuredClone(DEF_DEV_FLAGS);
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeDevFlags(JSON.parse(saved));
  } catch (e) {
    console.warn('[devFlags] Failed to parse localStorage:', e);
  }
  return structuredClone(DEF_DEV_FLAGS);
}

export function saveDevFlagsToStorage(flags) {
  const normalized = normalizeDevFlags(flags);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return normalized;
}

export function subscribeDevFlags(callback) {
  const handler = () => callback(loadDevFlagsFromStorage());
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

/** Map billing tier to dev-flag bucket (pro inherits team engine defaults at runtime). */
export function resolveDevFlagTier(billingTier) {
  if (billingTier === 'team' || billingTier === 'admin' || billingTier === 'pro') return 'team';
  return 'free';
}

/** Tier-specific runtime slice used by forgeEngine and generation UI. */
export function getResolvedTierFlags(flags, billingTier = 'free') {
  const normalized = normalizeDevFlags(flags);
  const bucket = resolveDevFlagTier(billingTier);
  return normalized[bucket] || normalized.free;
}

export function isEngineActive(flags) {
  const normalized = normalizeDevFlags(flags);
  return normalized.global?.mantraEngineStatus !== 'disabled';
}

export function isAutoMcpSyncEnabled(flags) {
  const normalized = normalizeDevFlags(flags);
  return normalized.global?.autoMcpSync !== false;
}

export function getAllowedMcps(flags, billingTier = 'free') {
  const tierFlags = getResolvedTierFlags(flags, billingTier);
  const mcps = tierFlags.allowedMcps || {};
  const list = [];
  if (mcps.memori) list.push('memori');
  if (mcps.chromeDevtools) list.push('chrome_devtools');
  if (mcps.agentBrowserMcp) list.push('agent-browser-mcp');
  return list.length ? list : ['memori', 'chrome_devtools', 'agent-browser-mcp'];
}

export function getGlobalDevFlags() {
  const normalized = normalizeDevFlags(loadDevFlagsFromStorage());
  return normalized.global || DEF_DEV_FLAGS.global;
}

export function getFlatDevFlagsForUi() {
  const normalized = normalizeDevFlags(loadDevFlagsFromStorage());
  return {
    ...normalized.global,
    simulatedDelayMeta: normalized.free?.simulatedDelayMeta,
    simulatedDelayFile: normalized.free?.simulatedDelayFile,
    maxTokenMultiplier: normalized.free?.maxTokenMultiplier,
  };
}

/** Apply tier dev-flag overrides to an AI call payload. */
export function applyDevFlagCallOverrides({ systemPrompt, maxTokens, billingTier = 'free' }) {
  const flags = loadDevFlagsFromStorage();
  const tierFlags = getResolvedTierFlags(flags, billingTier);
  const activeSystemPrompt = systemPrompt;
  let activeMaxTokens = maxTokens;
  let activeTemperature;

  if (tierFlags.aiTemperature !== undefined) {
    activeTemperature = parseFloat(tierFlags.aiTemperature);
  }
  const baseMaxTokens = tierFlags.aiMaxOutputTokens !== undefined
    ? parseInt(tierFlags.aiMaxOutputTokens, 10)
    : maxTokens;
  if (tierFlags.maxTokenMultiplier && typeof tierFlags.maxTokenMultiplier === 'number') {
    activeMaxTokens = Math.round(baseMaxTokens * tierFlags.maxTokenMultiplier);
  } else {
    activeMaxTokens = baseMaxTokens;
  }

  return { systemPrompt: activeSystemPrompt, maxTokens: activeMaxTokens, temperature: activeTemperature, flags };
}
