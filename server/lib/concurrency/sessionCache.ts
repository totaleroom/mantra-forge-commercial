/**
 * Pluggable short-TTL session cache keyed by the signed Better-Auth session
 * token. On a hit the auth middleware skips the Better-Auth -> Prisma session
 * lookup entirely, breaking the per-call DB serialization on the BYOK proxy
 * (every proxy call previously did a session read on connection_limit=1).
 *
 * In-process LRU now; Redis swap point later (SESSION_CACHE_BACKEND). The
 * ~30s TTL is the revocation safety net: a logged-out or revoked session is
 * honored from cache for at most that long unless invalidate() is called.
 */
export interface CachedSession {
  userId: string;
  workspaceId: string | null;
  role: string;
  expiresAt: number; // epoch ms — the underlying session's expiry
  // Full Better-Auth result replayed onto the Hono context on a hit so
  // downstream routes see the exact same { user, session } shape they would
  // have received from a fresh getSession() call (preserves tier/role fields).
  user: any;
  session: any;
}

export interface SessionCache {
  get(token: string): CachedSession | null;
  set(token: string, value: CachedSession): void;
  invalidate(token: string): void;
  invalidateByUserId(userId: string): void;
  getStats(): SessionCacheStats;
}

export interface SessionCacheStats {
  session_cache_hits: number;
  session_cache_misses: number;
  session_cache_size: number;
}

interface Entry {
  value: CachedSession;
  expireAt: number; // cache TTL expiry (setAt + ttlMs)
}

/**
 * LRU via Map insertion-order. On access the entry is deleted and re-set so it
 * moves to the tail (most-recently-used); the head is evicted when over cap.
 */
class LRUSessionCache implements SessionCache {
  private map = new Map<string, Entry>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly maxEntries = 2000,
    private readonly ttlMs = 30_000,
  ) {}

  get(token: string): CachedSession | null {
    const entry = this.map.get(token);
    if (!entry) {
      this.misses++;
      return null;
    }
    const now = Date.now();
    if (now > entry.expireAt || now > entry.value.expiresAt) {
      this.map.delete(token);
      this.misses++;
      return null;
    }
    this.map.delete(token);
    this.map.set(token, entry);
    this.hits++;
    return entry.value;
  }

  set(token: string, value: CachedSession): void {
    const now = Date.now();
    if (value.expiresAt <= now) return; // never cache already-expired sessions
    if (this.map.has(token)) this.map.delete(token);
    this.map.set(token, { value, expireAt: now + this.ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  invalidate(token: string): void {
    this.map.delete(token);
  }

  invalidateByUserId(userId: string): void {
    for (const [token, entry] of this.map.entries()) {
      if (entry.value.userId === userId) {
        this.map.delete(token);
      }
    }
  }

  getStats(): SessionCacheStats {
    return {
      session_cache_hits: this.hits,
      session_cache_misses: this.misses,
      session_cache_size: this.map.size,
    };
  }
}

function createSessionCache(): SessionCache {
  const backend = (process.env.SESSION_CACHE_BACKEND || "memory").toLowerCase();
  if (backend === "redis") {
    console.warn("[sessionCache] Redis backend not yet implemented; using in-process LRU.");
  }
  return new LRUSessionCache();
}

const cache: SessionCache = createSessionCache();

export function getSession(token: string): CachedSession | null {
  return cache.get(token);
}

export function setSession(token: string, value: CachedSession): void {
  cache.set(token, value);
}

export function invalidate(token: string): void {
  cache.invalidate(token);
}

export function invalidateByUserId(userId: string): void {
  cache.invalidateByUserId(userId);
}

export function getStats(): SessionCacheStats {
  return cache.getStats();
}
