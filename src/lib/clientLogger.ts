/**
 * Client-side Bug Trap & error reporter.
 */
import { appendClientLog, type ClientLogLevel } from './clientLogBuffer.js';

const DEDUPE_MS = 15_000;
const recentFingerprints = new Map<string, number>();

export interface ClientErrorPayload {
  level?: ClientLogLevel;
  source?: string;
  message: string;
  stack?: string;
  path?: string;
  metadata?: Record<string, unknown>;
}

function fingerprint(message: string, source: string, path: string): string {
  return `${source || 'client'}|${path || ''}|${String(message).slice(0, 200)}`;
}

function shouldSend(fp: string): boolean {
  const now = Date.now();
  const last = recentFingerprints.get(fp);
  if (last && now - last < DEDUPE_MS) return false;
  recentFingerprints.set(fp, now);
  if (recentFingerprints.size > 200) {
    const cutoff = now - DEDUPE_MS;
    for (const [k, t] of recentFingerprints) {
      if (t < cutoff) recentFingerprints.delete(k);
    }
  }
  return true;
}

function apiBase(): string {
  if (typeof window === 'undefined') return '';
  const env = import.meta.env?.VITE_API_BASE;
  if (env) return String(env).replace(/\/$/, '');
  return window.location.origin;
}

export async function reportClientError(
  payload: ClientErrorPayload,
  { bypassDedupe = false }: { bypassDedupe?: boolean } = {}
): Promise<{ ok: boolean; deduped?: boolean; id?: string | null }> {
  if (!payload?.message || typeof window === 'undefined') return { ok: false };

  const path = payload.path || window.location?.pathname || '';
  const level = payload.level || 'error';
  const source = payload.source || 'client';

  appendClientLog(level, String(payload.message), payload.metadata || {});

  const fp = fingerprint(payload.message, source, path);
  if (!bypassDedupe && !shouldSend(fp)) return { ok: true, deduped: true };

  try {
    const res = await fetch(`${apiBase()}/api/events/client`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level,
        source,
        message: String(payload.message).slice(0, 4000),
        stack: payload.stack ? String(payload.stack).slice(0, 8000) : undefined,
        path,
        metadata: payload.metadata || undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string | null };
    return { ok: res.ok, id: data?.id || null };
  } catch {
    return { ok: false };
  }
}

export async function triggerBugTrapDiagnostic() {
  const stamp = new Date().toISOString();
  return reportClientError(
    {
      level: 'warn',
      source: 'client',
      message: `[BugTrap Verify] Synthetic diagnostic probe (${stamp})`,
      stack: 'DiagnosticProbe: manual verification from Settings -> Logs & Bug Trap',
      path: typeof window !== 'undefined' ? window.location.pathname : '/',
      metadata: {
        type: 'bugtrap.diagnostic',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        viewport:
          typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
      },
    },
    { bypassDedupe: true }
  );
}

let initialized = false;

export function isClientBugTrapActive(): boolean {
  return initialized;
}

export function initClientLogger(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (event) => {
    const err = event.error as Error | undefined;
    const message = err?.message || event.message || 'Unknown script error';
    void reportClientError({
      message,
      stack: err?.stack || `${event.filename}:${event.lineno}:${event.colno}`,
      path: window.location.pathname,
      metadata: {
        type: 'window.error',
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? reason.stack : undefined;
    void reportClientError({
      message: `Unhandled promise rejection: ${message}`,
      stack,
      path: window.location.pathname,
      metadata: { type: 'unhandledrejection' },
    });
  });
}
