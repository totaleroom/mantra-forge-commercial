import crypto from "crypto";

/**
 * Pluggable rate limiter for the BYOK proxy. The in-process token-bucket is
 * the default; a Redis-backed implementation can drop in later (selected via
 * RATE_LIMIT_BACKEND) without touching call sites — this is the swap point the
 * scale-out plan calls for.
 */
export interface RateLimitResult {
  ok: boolean;
  retryAfterMs: number;
}

export interface RateLimiter {
  consume(key: string, cost: number): RateLimitResult;
}

export interface RateLimiterStats {
  readonly allowed: number;
  readonly denied: number;
  readonly activeBuckets: number;
}

interface TokenBucket {
  tokens: number;
  lastRefillMs: number;
}

/**
 * Continuous-refill token bucket. Starts full so a fresh key may burst up to
 * `capacity`, then sustains `refillPerMin` per minute. Threadsafe under the
 * Node single-threaded event loop (no await between read and write).
 */
class InMemoryTokenBucket implements RateLimiter, RateLimiterStats {
  private buckets = new Map<string, TokenBucket>();
  private _allowed = 0;
  private _denied = 0;

  constructor(
    private readonly name: string,
    private readonly capacity: number,
    private readonly refillPerMin: number,
  ) {}

  private get refillPerMs(): number {
    return this.refillPerMin / 60_000;
  }

  consume(key: string, cost: number): RateLimitResult {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefillMs: now };
      this.buckets.set(key, bucket);
    }

    const elapsed = now - bucket.lastRefillMs;
    if (elapsed > 0) {
      bucket.tokens = Math.min(this.capacity, bucket.tokens + elapsed * this.refillPerMs);
      bucket.lastRefillMs = now;
    }

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      this._allowed++;
      return { ok: true, retryAfterMs: 0 };
    }

    this._denied++;
    const deficit = cost - bucket.tokens;
    const retryAfterMs = Math.ceil(deficit / this.refillPerMs);
    return { ok: false, retryAfterMs };
  }

  get allowed(): number {
    return this._allowed;
  }
  get denied(): number {
    return this._denied;
  }
  get activeBuckets(): number {
    return this.buckets.size;
  }
}

function createLimiter(
  name: string,
  capacity: number,
  refillPerMin: number,
): RateLimiter & RateLimiterStats {
  const backend = (process.env.RATE_LIMIT_BACKEND || "memory").toLowerCase();
  if (backend === "redis") {
    // Redis-backed limiter belongs to the scale-out phase. The swap point is
    // here so adding instances later means implementing this branch, not
    // touching call sites. Fall back to in-process for now (no new deps).
    console.warn(
      `[rateLimiter] Redis backend not yet implemented; using in-process for "${name}".`,
    );
  }
  return new InMemoryTokenBucket(name, capacity, refillPerMin);
}

/**
 * Per-user / per-workspace limiter for the BYOK AI proxy. ~90/min comfortably
 * absorbs one generation's fan-out (~20-40 parallel callAI calls) while
 * preventing a single user from monopolizing the proxy or making other users
 * behind the same IP queue.
 */
export const aiProxyLimiter: RateLimiter & RateLimiterStats = createLimiter(
  "aiProxy",
  90,
  90,
);

/**
 * Per-IP abuse backstop applied to all /api/*. ~600/min lets legitimate
 * multi-user traffic behind one NAT pass while stopping floods.
 */
export const abuseLimiter: RateLimiter & RateLimiterStats = createLimiter(
  "abuse",
  600,
  600,
);

/** Per-IP limiter for client-side error reports (~30/min). */
export const clientEventsLimiter: RateLimiter & RateLimiterStats = createLimiter(
  "clientEvents",
  30,
  30,
);

/** Tight limiter for emergency admin bypass attempts (~5/min per IP). */
export const adminBypassLimiter: RateLimiter & RateLimiterStats = createLimiter(
  "adminBypass",
  5,
  5,
);

/** Short, stable, non-secret bucket key derived from arbitrary identifying input. */
export function hashKey(input: string): string {
  return crypto
    .createHash("sha256")
    .update(input)
    .digest("base64url")
    .slice(0, 32);
}

export function getStats(): Record<string, number> {
  return {
    ratelimit_429_total: aiProxyLimiter.denied + abuseLimiter.denied,
    ratelimit_allowed_total: aiProxyLimiter.allowed + abuseLimiter.allowed,
    ratelimit_active_buckets: aiProxyLimiter.activeBuckets + abuseLimiter.activeBuckets,
  };
}

/**
 * Build a Hono middleware that consumes `cost` tokens (default 1) from
 * `limiter`, deriving the bucket key via `getKey`. On rejection it returns
 * 429 with a seconds-granularity `Retry-After` header.
 */
export function makeRateLimitMiddleware(
  limiter: RateLimiter,
  opts: { getKey: (c: any) => string; cost?: number },
): (c: any, next: any) => Promise<any> {
  const cost = opts.cost ?? 1;
  return async (c: any, next: any): Promise<any> => {
    const key = opts.getKey(c);
    const result = limiter.consume(key, cost);
    if (!result.ok) {
      const retryAfterSec = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
      c.header("Retry-After", String(retryAfterSec));
      return c.json({ error: "Too many requests. Please try again later." }, 429);
    }
    return await next();
  };
}
