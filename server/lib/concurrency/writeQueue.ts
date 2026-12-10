/**
 * WriteQueue — in-process ordered serializer for database writes.
 *
 * SQLite has a single writer. When many requests complete around the same
 * time (e.g. end-of-generation pack saves, telemetry bursts) their writes can
 * all collide on that one writer and surface as `SQLITE_BUSY` / lock errors.
 * The WriteQueue runs write tasks strictly one at a time per process so at most
 * one write is in flight at any moment, retrying transient busy errors with
 * exponential backoff.
 */

const MAX_RETRIES = 4;
const BASE_BACKOFF_MS = 25;
const MAX_BACKOFF_MS = 500;

/** True for transient SQLite-busy / lock errors safe to retry. */
function isTransientWriteError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = String((err as { code?: unknown }).code || '').toUpperCase();
    if (
      code === 'SQLITE_BUSY' ||
      code === 'SQLITE_LOCKED' ||
      code === 'P2034' ||
      code === 'P2024'
    ) {
      return true;
    }
  }
  const msg = err instanceof Error ? (err.message || '').toLowerCase() : '';
  return (
    msg.includes('sqlite_busy') ||
    msg.includes('sqlite_locked') ||
    msg.includes('database is locked') ||
    msg.includes('database table is locked')
  );
}

function backoffMs(attempt: number): number {
  const base = BASE_BACKOFF_MS * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 20);
  return Math.min(base + jitter, MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class WriteQueue {
  private chain: Promise<void> = Promise.resolve();
  private depth = 0;
  private completed = 0;
  private sqliteBusyRetries = 0;

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    let resolveFn!: (value: T) => void;
    let rejectFn!: (reason: unknown) => void;
    const result = new Promise<T>((resolve, reject) => {
      resolveFn = resolve;
      rejectFn = reject;
    });

    this.depth++;
    this.chain = this.chain
      .then(async () => {
        try {
          let lastError: unknown;
          for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
            try {
              const value = await task();
              resolveFn(value);
              return;
            } catch (err) {
              lastError = err;
              if (attempt < MAX_RETRIES && isTransientWriteError(err)) {
                this.sqliteBusyRetries++;
                await sleep(backoffMs(attempt));
                continue;
              }
              break;
            }
          }
          rejectFn(lastError);
        } catch (unexpected) {
          rejectFn(unexpected);
        }
      })
      .finally(() => {
        this.depth--;
        this.completed++;
      });

    return result;
  }

  getStats(): Record<string, number> {
    return {
      writequeue_depth: this.depth,
      writequeue_completed: this.completed,
      sqlite_busy_retries: this.sqliteBusyRetries,
    };
  }
}

export const writeQueue = new WriteQueue();

export function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  return writeQueue.enqueue(task);
}

export function getStats(): Record<string, number> {
  return writeQueue.getStats();
}
