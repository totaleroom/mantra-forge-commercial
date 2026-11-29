/**
 * Client-side error reporter — captures window errors and React boundary crashes,
 * sends them to POST /api/events/client for superadmin review.
 */

import { appendClientLog } from './clientLogBuffer.js';

const DEDUPE_MS = 15_000;
const recentFingerprints = new Map();

function fingerprint(message, source, path) {
  return `${source || 'client'}|${path || ''}|${String(message).slice(0, 200)}`;
}

function shouldSend(fp) {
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

function apiBase() {
  if (typeof window === 'undefined') return '';
  const env = import.meta.env?.VITE_API_BASE;
  if (env) return env.replace(/\/$/, '');
  return window.location.origin;
}

/**
 * Report a client-side error to the server event log.
 */
export async function reportClientError(payload) {
  if (!payload?.message || typeof window === 'undefined') return;

  const path = payload.path || window.location?.pathname || '';
  const fp = fingerprint(payload.message, payload.source, path);
  if (!shouldSend(fp)) return;

  try {
    await fetch(`${apiBase()}/api/events/client`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: payload.level || 'error',
        source: payload.source || 'client',
        message: String(payload.message).slice(0, 4000),
        stack: payload.stack ? String(payload.stack).slice(0, 8000) : undefined,
        path,
        metadata: payload.metadata || undefined,
      }),
    });
  } catch {
    // Never throw from error reporting
  }
}

let initialized = false;

/** Install global window.onerror and unhandledrejection handlers (once). */
export function initClientLogger() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (event) => {
    const err = event.error;
    const message = err?.message || event.message || 'Unknown script error';
    appendClientLog('error', message, {
      file: event.filename,
      line: event.lineno,
    });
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
    appendClientLog('error', `Unhandled rejection: ${message}`);
    const stack = reason instanceof Error ? reason.stack : undefined;
    void reportClientError({
      message: `Unhandled promise rejection: ${message}`,
      stack,
      path: window.location.pathname,
      metadata: { type: 'unhandledrejection' },
    });
  });
}
