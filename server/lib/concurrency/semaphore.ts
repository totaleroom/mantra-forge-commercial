/**
 * Pluggable per-user concurrency semaphore. Caps in-flight server-side MCP
 * generations per user so one Team user's MCP run can't monopolize the
 * sequential generation loop and many MCP users can't oversubscribe the event
 * loop. In-process now; Redis swap point later (SEMAPHORE_BACKEND).
 */
export interface ConcurrencySemaphore {
  withSlot<T>(key: string, max: number, fn: () => Promise<T>): Promise<T>;
  getStats(): SemaphoreStats;
}

export interface SemaphoreStats {
  mcp_active_generations: number;
  mcp_queued: number;
  mcp_rejected: number;
}

/** Thrown when the per-key wait queue is full (backpressure). */
export class ConcurrencyLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConcurrencyLimitError";
  }
}

interface Waiter {
  resolve: () => void;
}

interface QueueState {
  active: number;
  waiting: Waiter[];
}

const DEFAULT_MAX_QUEUE_PER_KEY = 4;

/**
 * In-process semaphore. Each key has its own { active, waiting } queue. When a
 * slot is released and a waiter exists, the slot is handed off directly
 * (active is re-incremented on the waiter's behalf before resolving) so a
 * racing new caller can't steal the slot between the release and the waiter's
 * continuation — the handoff is synchronous within the releaser's finally.
 */
class InProcessSemaphore implements ConcurrencySemaphore {
  private queues = new Map<string, QueueState>();
  private activeNow = 0;
  private queuedNow = 0;
  private rejectedTotal = 0;
  private readonly maxQueuePerKey: number;

  constructor(maxQueuePerKey = DEFAULT_MAX_QUEUE_PER_KEY) {
    this.maxQueuePerKey = maxQueuePerKey;
  }

  async withSlot<T>(key: string, max: number, fn: () => Promise<T>): Promise<T> {
    let queue: QueueState | undefined = this.queues.get(key);
    if (!queue) {
      queue = { active: 0, waiting: [] };
      this.queues.set(key, queue);
    }
    const q: QueueState = queue;

    if (q.active >= max) {
      if (q.waiting.length >= this.maxQueuePerKey) {
        this.rejectedTotal++;
        throw new ConcurrencyLimitError(
          "Too many concurrent generations queued for this user. Please retry shortly.",
        );
      }
      this.queuedNow++;
      try {
        await new Promise<void>((resolve) => {
          q.waiting.push({ resolve });
        });
      } finally {
        this.queuedNow--;
      }
      // Slot handed off by a releasing holder (active already incremented).
    } else {
      q.active++;
      this.activeNow++;
    }

    try {
      return await fn();
    } finally {
      q.active--;
      this.activeNow--;
      const next = q.waiting.shift();
      if (next) {
        q.active++;
        this.activeNow++;
        next.resolve();
      }
      if (q.active === 0 && q.waiting.length === 0) {
        this.queues.delete(key);
      }
    }
  }

  getStats(): SemaphoreStats {
    return {
      mcp_active_generations: this.activeNow,
      mcp_queued: this.queuedNow,
      mcp_rejected: this.rejectedTotal,
    };
  }
}

function createSemaphore(): ConcurrencySemaphore {
  const backend = (process.env.SEMAPHORE_BACKEND || "memory").toLowerCase();
  if (backend === "redis") {
    console.warn("[semaphore] Redis backend not yet implemented; using in-process.");
  }
  return new InProcessSemaphore();
}

const semaphore: ConcurrencySemaphore = createSemaphore();

export function withSlot<T>(key: string, max: number, fn: () => Promise<T>): Promise<T> {
  return semaphore.withSlot(key, max, fn);
}

export function getStats(): SemaphoreStats {
  return semaphore.getStats();
}
