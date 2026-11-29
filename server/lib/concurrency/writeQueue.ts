import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";

/**
 * WriteQueue — in-process ordered serializer for database writes.
 *
 * SQLite has a single writer. When many requests complete around the same
 * time (e.g. end-of-generation pack saves, telemetry bursts) their writes can
 * all collide on that one writer and surface as `SQLITE_BUSY` / Prisma
 * `P2034` write-conflict errors. The WriteQueue runs write tasks strictly one
 * at a time per process so at most one write is in flight at any moment,
 * which removes the contention at the source. Tasks are still retried with
 * exponential backoff in case a busy error slips through (e.g. a write on
 * another connection such as Better-Auth's session writes).
 *
 * This is the in-process default implementation. A Redis-backed distributed
 * version can later drop in behind the same `enqueue` interface so adding
 * instances behind a load balancer does not require touching call sites.
 *
 * Project rules honored here: every task body is itself a `prisma.$transaction`
 * (enforced at call sites), and multi-tenant `workspaceId` filtering stays in
 * the call-site transaction bodies.
 */

const MAX_RETRIES = 4;
const BASE_BACKOFF_MS = 25;
const MAX_BACKOFF_MS = 500;

/** True for transient SQLite-busy / Prisma write-conflict errors safe to retry. */
function isTransientWriteError(err: unknown): boolean {
  if (err instanceof PrismaClientKnownRequestError) {
    // P2034: transaction failed due to a write conflict / deadlock.
    // P2024: timed out fetching a connection from the pool (transient).
    if (err.code === "P2034" || err.code === "P2024") return true;
  }
  const msg = err instanceof Error ? (err.message || "").toLowerCase() : "";
  return msg.includes("sqlite_busy") || msg.includes("database is locked");
}

function backoffMs(attempt: number): number {
  const base = BASE_BACKOFF_MS * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 20);
  return Math.min(base + jitter, MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Pluggable write serializer. The default in-process implementation is
 * exported below as `writeQueue`; swap the instance to plug in a distributed
 * (Redis) implementation without changing call sites.
 */
export class WriteQueue {
  private chain: Promise<void> = Promise.resolve();
  private depth = 0;
  private completed = 0;
  private sqliteBusyRetries = 0;

  /**
   * Enqueue a write task. Tasks run strictly one at a time per process, in
   * FIFO order. The task is retried (exponential backoff) when it fails with
   * a transient `SQLITE_BUSY` / Prisma `P2034` / `P2024` error.
   *
   * Resolves with the task's value, or rejects with the final error after
   * retries are exhausted. The queue chain never rejects, so one failing
   * task can never starve subsequent tasks.
   */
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
          // Defensive: never let the chain reject and starve later tasks.
          rejectFn(unexpected);
        }
      })
      .finally(() => {
        this.depth--;
        this.completed++;
      });

    return result;
  }

  /** Snapshot of write-queue counters for the concurrency observability endpoint. */
  getStats(): Record<string, number> {
    return {
      writequeue_depth: this.depth,
      writequeue_completed: this.completed,
      sqlite_busy_retries: this.sqliteBusyRetries,
    };
  }
}

/** Default in-process write queue singleton. */
export const writeQueue = new WriteQueue();

/** Enqueue a write task on the default write queue (see WriteQueue.enqueue). */
export function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  return writeQueue.enqueue(task);
}

/** Snapshot counters for the concurrency observability endpoint. */
export function getStats(): Record<string, number> {
  return writeQueue.getStats();
}
