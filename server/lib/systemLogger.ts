import crypto from 'node:crypto';
import { lt } from 'drizzle-orm';
import { db, systemEvent } from '../db/index.js';
import { enqueueWrite } from './concurrency/writeQueue.js';

export type SystemEventLevel = 'error' | 'warn' | 'info';
export type SystemEventSource =
  | 'server'
  | 'client'
  | 'api'
  | 'generation'
  | 'docs'
  | 'auth'
  | 'webhook'
  | 'mcp';

export interface SystemEventInput {
  level: SystemEventLevel;
  source: SystemEventSource;
  message: string;
  stack?: string | null;
  path?: string | null;
  userId?: string | null;
  workspaceId?: string | null;
  metadata?: Record<string, unknown> | null;
  userAgent?: string | null;
}

const MAX_MESSAGE = 4_000;
const MAX_STACK = 8_000;
const MAX_METADATA = 8_000;
const RETENTION_DAYS = 30;

function cap(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const s = String(value);
  return s.length > max ? s.slice(0, max) : s;
}

function fingerprintFor(input: Pick<SystemEventInput, 'source' | 'message' | 'path'>): string {
  const raw = `${input.source}|${input.path || ''}|${input.message}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}

let lastPruneAt = 0;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

async function maybePruneOldEvents(): Promise<void> {
  const now = Date.now();
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;
  const cutoff = new Date(now - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    await enqueueWrite(async () =>
      db.transaction((tx) => {
        tx.delete(systemEvent).where(lt(systemEvent.createdAt, cutoff)).run();
      })
    );
  } catch (err) {
    console.warn('[SystemLogger] prune failed:', err instanceof Error ? err.message : err);
  }
}

export async function logSystemEvent(input: SystemEventInput): Promise<string | null> {
  try {
    const message = cap(input.message, MAX_MESSAGE) || 'Unknown error';
    const stack = cap(input.stack, MAX_STACK);
    const metadataJson = input.metadata ? cap(JSON.stringify(input.metadata), MAX_METADATA) : null;
    const fingerprint = fingerprintFor(input);

    const row = await enqueueWrite(async () =>
      db.transaction((tx) =>
        tx
          .insert(systemEvent)
          .values({
            level: input.level,
            source: input.source,
            message,
            stack,
            path: cap(input.path, 512),
            userId: input.userId || null,
            workspaceId: input.workspaceId || null,
            fingerprint,
            metadata: metadataJson,
            userAgent: cap(input.userAgent, 512),
          })
          .returning({ id: systemEvent.id })
          .get()
      )
    );

    const levelTag = input.level.toUpperCase();
    console.error(`[SystemEvent:${levelTag}] [${input.source}] ${message}`);

    void maybePruneOldEvents();
    return row?.id ?? null;
  } catch (err) {
    console.error(
      '[SystemLogger] failed to persist event:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

export function logSystemEventSync(input: SystemEventInput): void {
  void logSystemEvent(input);
}

export async function pruneSystemEvents(retentionDays = RETENTION_DAYS): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  return await enqueueWrite(async () =>
    db.transaction((tx) => {
      const res = tx
        .delete(systemEvent)
        .where(lt(systemEvent.createdAt, cutoff))
        .run() as unknown as { changes?: number } | undefined;
      return res?.changes ?? 0;
    })
  );
}
