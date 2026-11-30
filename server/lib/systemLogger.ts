import crypto from "crypto";
import { prisma } from "../auth.js";
import { enqueueWrite } from "./concurrency/writeQueue.js";

export type SystemEventLevel = "error" | "warn" | "info";
export type SystemEventSource =
  | "server"
  | "client"
  | "api"
  | "generation"
  | "docs"
  | "auth"
  | "webhook"
  | "mcp";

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

export interface RingEventRecord {
  id: string;
  level: SystemEventLevel;
  source: SystemEventSource;
  message: string;
  path: string | null;
  fingerprint: string;
  createdAt: string;
  persisted: boolean;
}

const MAX_MESSAGE = 4_000;
const MAX_STACK = 8_000;
const MAX_METADATA = 8_000;
const RETENTION_DAYS = 30;
const MAX_RING_BUFFER = 100;

const eventRingBuffer: RingEventRecord[] = [];
let totalCapturedSinceBoot = 0;
let totalErrorsSinceBoot = 0;

function pushToRing(record: RingEventRecord): void {
  totalCapturedSinceBoot += 1;
  if (record.level === "error") totalErrorsSinceBoot += 1;
  eventRingBuffer.unshift(record);
  if (eventRingBuffer.length > MAX_RING_BUFFER) {
    eventRingBuffer.length = MAX_RING_BUFFER;
  }
}

export function getRecentRingEvents(limit = 30): RingEventRecord[] {
  return eventRingBuffer.slice(0, Math.max(1, Math.min(limit, MAX_RING_BUFFER)));
}

export function getBugTrapSummary() {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const recentErrors1h = eventRingBuffer.filter(
    (e) => e.level === "error" && Date.parse(e.createdAt) >= oneHourAgo,
  ).length;
  return {
    active: true,
    ringBufferSize: eventRingBuffer.length,
    maxRingBuffer: MAX_RING_BUFFER,
    totalCapturedSinceBoot,
    totalErrorsSinceBoot,
    recentErrors1h,
    lastEventAt: eventRingBuffer[0]?.createdAt || null,
  };
}

function cap(value: string | null | undefined, max: number): string | null {
  if (!value) return null;
  const s = String(value);
  return s.length > max ? s.slice(0, max) : s;
}

function fingerprintFor(input: Pick<SystemEventInput, "source" | "message" | "path">): string {
  const raw = `${input.source}|${input.path || ""}|${input.message}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

let lastPruneAt = 0;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

async function maybePruneOldEvents(): Promise<void> {
  const now = Date.now();
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;
  const cutoff = new Date(now - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
        await tx.systemEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
      }),
    );
  } catch (err) {
    console.warn("[SystemLogger] prune failed:", err instanceof Error ? err.message : err);
  }
}

/**
 * Persist a structured system event for later review in Settings → Logs & Bug Trap.
 * Always writes to the in-memory ring buffer first so diagnostics work even if SQLite is busy.
 */
export async function logSystemEvent(input: SystemEventInput): Promise<string | null> {
  const message = cap(input.message, MAX_MESSAGE) || "Unknown error";
  const stack = cap(input.stack, MAX_STACK);
  const path = cap(input.path, 512);
  const fingerprint = fingerprintFor({ source: input.source, message, path });
  const nowIso = new Date().toISOString();
  const ringRecord: RingEventRecord = {
    id: `ring-${crypto.randomBytes(6).toString("hex")}`,
    level: input.level,
    source: input.source,
    message: message.slice(0, 300),
    path,
    fingerprint,
    createdAt: nowIso,
    persisted: false,
  };
  pushToRing(ringRecord);

  try {
    const metadataJson = input.metadata
      ? cap(JSON.stringify(input.metadata), MAX_METADATA)
      : null;

    const id = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.systemEvent.create({
          data: {
            level: input.level,
            source: input.source,
            message,
            stack,
            path,
            userId: input.userId || null,
            workspaceId: input.workspaceId || null,
            fingerprint,
            metadata: metadataJson,
            userAgent: cap(input.userAgent, 512),
          },
          select: { id: true },
        }),
      ),
    );

    ringRecord.id = id.id;
    ringRecord.persisted = true;

    const levelTag = input.level.toUpperCase();
    if (input.level === "error") {
      console.error(`[SystemEvent:${levelTag}] [${input.source}] ${message}`);
    } else {
      console.log(`[SystemEvent:${levelTag}] [${input.source}] ${message}`);
    }

    void maybePruneOldEvents();
    return id.id;
  } catch (err) {
    console.error(
      "[SystemLogger] failed to persist event:",
      err instanceof Error ? err.message : err,
    );
    return ringRecord.id;
  }
}

export function logSystemEventSync(input: SystemEventInput): void {
  void logSystemEvent(input);
}

export async function pruneSystemEvents(retentionDays = RETENTION_DAYS): Promise<number> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await enqueueWrite(() =>
    prisma.$transaction(async (tx) => tx.systemEvent.deleteMany({ where: { createdAt: { lt: cutoff } } })),
  );
  return result.count;
}
