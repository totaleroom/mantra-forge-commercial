import { normalizeDevFlags } from './devFlags';
import { DEFAULT_TIER_FEATURES } from '../data/settingsConstants';

export function getApiBase() {
  if (typeof window !== 'undefined') {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal) return import.meta.env.VITE_API_URL || '';
  }
  return import.meta.env.VITE_API_URL || '';
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${getApiBase()}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function testBackendHealth() {
  const res = await fetch(`${getApiBase()}/api/health`, { credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Health check failed (${res.status})`);
  return data;
}

export async function fetchDevFlags() {
  const data = await apiFetch('/api/dev-flags');
  return normalizeDevFlags(data.flags);
}

export async function saveDevFlags(flags) {
  const data = await apiFetch('/api/admin/dev-flags', {
    method: 'POST',
    body: JSON.stringify(normalizeDevFlags(flags)),
  });
  return normalizeDevFlags(data.flags);
}

export async function fetchTierFeatures() {
  const data = await apiFetch('/api/tier-features');
  return { ...DEFAULT_TIER_FEATURES, ...data.features };
}

export async function saveTierFeatures(features) {
  const data = await apiFetch('/api/admin/tier-features', {
    method: 'POST',
    body: JSON.stringify(features),
  });
  return data.features;
}

export async function fetchSystemPrompts() {
  const data = await apiFetch('/api/prompts');
  return data.prompts;
}

export async function saveSystemPrompts(prompts) {
  const data = await apiFetch('/api/admin/prompts', {
    method: 'POST',
    body: JSON.stringify(prompts),
  });
  return data.prompts;
}

export async function fetchAdminTelemetry() {
  const data = await apiFetch('/api/admin/telemetry');
  return data.telemetry;
}

export async function fetchAdminPrompts() {
  const data = await apiFetch('/api/admin/prompts');
  return data.prompts;
}

export async function fetchVpsConfig() {
  const data = await apiFetch('/api/admin/vps-config');
  return data.config;
}

export async function saveVpsConfig(config) {
  const data = await apiFetch('/api/admin/vps-config', {
    method: 'POST',
    body: JSON.stringify(config),
  });
  return data.config;
}

export async function fetchRuntimeSettings() {
  return apiFetch('/api/settings/runtime');
}

export async function fetchUserPreferences() {
  return apiFetch('/api/user/preferences');
}

export async function patchUserPreferences(patch) {
  return apiFetch('/api/user/preferences', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}
