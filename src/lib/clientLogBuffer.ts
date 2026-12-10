/**
 * Lightweight ring-buffer session log stored in localStorage.
 */

const STORAGE_KEY = 'mantra_client_logs';
const LEGACY_KEY = 'mantra_debug_log';
const MAX_ENTRIES = 48;
const MAX_MESSAGE = 240;

export type ClientLogLevel = 'info' | 'warn' | 'error' | 'perf';

export interface ClientLogEntry {
  t: string;
  level: string;
  msg: string;
  source?: string;
  meta?: Record<string, unknown>;
}

function readRaw(): ClientLogEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ClientLogEntry[];
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy) as Array<{ t?: string; type?: string; data?: unknown }>;
      if (Array.isArray(old)) {
        return old.map((e) => ({
          t: e.t || new Date().toISOString(),
          level: e.type === 'ERROR' || e.type === 'PROMISE_REJECT' ? 'error' : 'info',
          msg:
            typeof e.data === 'object'
              ? JSON.stringify(e.data).slice(0, MAX_MESSAGE)
              : String(e.data || e.type || ''),
          source: 'legacy',
        }));
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return [];
}

function writeRaw(entries: ClientLogEntry[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(entries.slice(-Math.floor(MAX_ENTRIES / 2)))
      );
    } catch {
      /* give up silently */
    }
  }
}

export function appendClientLog(
  level: ClientLogLevel,
  message: string,
  meta: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return;
  const entry: ClientLogEntry = {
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

export function readClientLogs(): ClientLogEntry[] {
  return readRaw();
}

export function clearClientLogs(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LEGACY_KEY);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mantra-client-log', { detail: { cleared: true } }));
  }
}

export function collectPerfSnapshot() {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return { ok: false as const, message: 'Performance API unavailable' };
  }

  const nav = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  const paints = performance.getEntriesByType('paint');
  const fcp = paints.find((p) => p.name === 'first-contentful-paint');
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const scripts = resources.filter(
    (r) => r.initiatorType === 'script' || /\.js(\?|$)/i.test(r.name)
  );
  const navWithConn = navigator as Navigator & {
    connection?: { effectiveType?: string; rtt?: number };
  };
  const perfWithMem = performance as Performance & {
    memory?: { usedJSHeapSize: number; totalJSHeapSize: number };
  };

  const snap = {
    t: new Date().toISOString(),
    url: location.pathname,
    connection: navWithConn.connection
      ? { effectiveType: navWithConn.connection.effectiveType, rtt: navWithConn.connection.rtt }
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
    memory: perfWithMem.memory
      ? {
          usedMb: Math.round(perfWithMem.memory.usedJSHeapSize / 1048576),
          totalMb: Math.round(perfWithMem.memory.totalJSHeapSize / 1048576),
        }
      : null,
  };

  appendClientLog(
    'perf',
    `Perf snapshot · load ${snap.timing?.loadMs ?? '—'}ms · scripts ${snap.resources.scriptTransferKb}KB`,
    snap
  );
  return { ok: true as const, snapshot: snap };
}
