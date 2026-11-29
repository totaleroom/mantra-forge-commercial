/**
 * Lightweight ring-buffer session log — stored in localStorage, capped size.
 * Read on demand from Settings → Session log. No network unless reportClientError fires separately.
 */

const STORAGE_KEY = 'mantra_client_logs';
const LEGACY_KEY = 'mantra_debug_log';
const MAX_ENTRIES = 48;
const MAX_MESSAGE = 240;

function readRaw() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      if (Array.isArray(old)) {
        return old.map((e) => ({
          t: e.t || new Date().toISOString(),
          level: e.type === 'ERROR' || e.type === 'PROMISE_REJECT' ? 'error' : 'info',
          msg: typeof e.data === 'object' ? JSON.stringify(e.data).slice(0, MAX_MESSAGE) : String(e.data || e.type || ''),
          source: 'legacy',
        }));
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return [];
}

function writeRaw(entries) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    /* quota — drop oldest half */
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-Math.floor(MAX_ENTRIES / 2))));
    } catch {
      /* give up silently */
    }
  }
}

/**
 * @param {'info'|'warn'|'error'|'perf'} level
 * @param {string} message
 * @param {Record<string, unknown>} [meta]
 */
export function appendClientLog(level, message, meta = {}) {
  if (typeof window === 'undefined') return;
  const entry = {
    t: new Date().toISOString(),
    level: level || 'info',
    msg: String(message || '').slice(0, MAX_MESSAGE),
    ...(meta && Object.keys(meta).length ? { meta } : {}),
  };
  const logs = readRaw();
  logs.push(entry);
  writeRaw(logs);
  window.dispatchEvent(new CustomEvent('mantra-client-log', { detail: entry }));
}

/** @returns {Array<{t:string,level:string,msg:string,meta?:object}>} */
export function readClientLogs() {
  return readRaw();
}

export function clearClientLogs() {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LEGACY_KEY);
  window.dispatchEvent(new CustomEvent('mantra-client-log', { detail: { cleared: true } }));
}

/** Collect navigation / resource timing on demand (no continuous polling). */
export function collectPerfSnapshot() {
  if (typeof window === 'undefined' || !performance) {
    return { ok: false, message: 'Performance API unavailable' };
  }

  const nav = performance.getEntriesByType('navigation')[0];
  const paints = performance.getEntriesByType('paint');
  const fcp = paints.find((p) => p.name === 'first-contentful-paint');
  const resources = performance.getEntriesByType('resource');
  const scripts = resources.filter((r) => r.initiatorType === 'script' || /\.js(\?|$)/i.test(r.name));

  const snap = {
    t: new Date().toISOString(),
    url: location.pathname,
    connection: navigator.connection
      ? { effectiveType: navigator.connection.effectiveType, rtt: navigator.connection.rtt }
      : null,
    timing: nav
      ? {
          dnsMs: Math.round(nav.domainLookupEnd - nav.domainLookupStart),
          tcpMs: Math.round(nav.connectEnd - nav.connectStart),
          ttfbMs: Math.round(nav.responseStart - nav.requestStart),
          domMs: Math.round(nav.domContentLoadedEventEnd - nav.responseEnd),
          loadMs: Math.round(nav.loadEventEnd - nav.fetchStart),
        }
      : null,
    fcpMs: fcp ? Math.round(fcp.startTime) : null,
    resources: {
      total: resources.length,
      scripts: scripts.length,
      scriptTransferKb: Math.round(scripts.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024),
    },
    memory: performance.memory
      ? {
          usedMb: Math.round(performance.memory.usedJSHeapSize / 1048576),
          totalMb: Math.round(performance.memory.totalJSHeapSize / 1048576),
        }
      : null,
  };

  appendClientLog('perf', `Perf snapshot · load ${snap.timing?.loadMs ?? '—'}ms · scripts ${snap.resources.scriptTransferKb}KB`, snap);
  return { ok: true, snapshot: snap };
}
