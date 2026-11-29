import { fetchVpsConfig } from './settingsApi';

let cachedConfig = null;
let cachePromise = null;

/** Server-authoritative VPS config (admin API). Cached for Hermes slash commands. */
export async function getVpsRuntimeConfig(force = false) {
  if (!force && cachedConfig) return cachedConfig;
  if (!force && cachePromise) return cachePromise;

  cachePromise = fetchVpsConfig()
    .then((config) => {
      cachedConfig = {
        vpsHost: config?.vpsHost || '',
        vpsPort: config?.vpsPort || '443',
        vpsToken: config?.vpsToken || '',
        coolifyUrl: config?.coolifyUrl || '',
        coolifyToken: config?.coolifyToken || '',
      };
      return cachedConfig;
    })
    .catch(() => {
      cachedConfig = { vpsHost: '', vpsPort: '8002', vpsToken: '', coolifyUrl: '', coolifyToken: '' };
      return cachedConfig;
    })
    .finally(() => {
      cachePromise = null;
    });

  return cachePromise;
}

export function clearVpsConfigCache() {
  cachedConfig = null;
  cachePromise = null;
}
