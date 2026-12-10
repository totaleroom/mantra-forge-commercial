import { and, avg, count, desc, eq, gte, like, lt } from 'drizzle-orm';
import {
  contextPack,
  db,
  generationLog,
  learningFeedback,
  member,
  preset,
  previewDeployment,
  session,
  systemEvent,
  user,
  workspace,
} from '../db/index.js';
import { getStats as rateLimitStats } from '../lib/concurrency/rateLimiter.js';
import {
  invalidateByUserId,
  getStats as sessionCacheStats,
} from '../lib/concurrency/sessionCache.js';
import { getStats as semaphoreStats } from '../lib/concurrency/semaphore.js';
import { enqueueWrite, getStats as writeQueueStats } from '../lib/concurrency/writeQueue.js';
import { getNodeEnv } from '../lib/runtimeEnv.js';
import {
  isWhitelistedSuperadminEmail,
  SUPERADMIN_EMAILS,
  syncSuperadminUserRecord,
} from '../lib/superadmin.js';
import { logSystemEventSync } from '../lib/systemLogger.js';
import { loadDevFlags, saveDevFlags } from '../routes/admin/configStore.js';

const VALID_ROLES = new Set(['member', 'admin']);
const VALID_TIERS = new Set(['free', 'pro', 'team']);
const VALID_STATUSES = new Set(['active', 'pending', 'suspended']);

export class AdminServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AdminServiceError';
    this.status = status;
  }
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string | null;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  subscriptionTier: string;
  memberType: string;
  createdAt: Date;
}

function toCountMap<T extends { key: string | null; cnt: number }>(rows: T[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.key) map.set(row.key, Number(row.cnt || 0));
  }
  return map;
}

export function getDbStressUserCount(): number {
  const row = db.select({ cnt: count() }).from(user).get();
  return Number(row?.cnt ?? 0);
}

export function getAdminTelemetry() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const now = new Date();

  const totalUsers = Number(db.select({ cnt: count() }).from(user).get()?.cnt ?? 0);
  const totalWorkspaces = Number(db.select({ cnt: count() }).from(workspace).get()?.cnt ?? 0);
  const totalPacks = Number(db.select({ cnt: count() }).from(contextPack).get()?.cnt ?? 0);
  const totalPresets = Number(db.select({ cnt: count() }).from(preset).get()?.cnt ?? 0);

  const latencyRow = db
    .select({
      avgLatency: avg(generationLog.latencyMs),
      cnt: count(),
    })
    .from(generationLog)
    .where(gte(generationLog.createdAt, thirtyDaysAgo))
    .get();

  const generationsLast24h = Number(
    db
      .select({ cnt: count() })
      .from(generationLog)
      .where(gte(generationLog.createdAt, oneDayAgo))
      .get()?.cnt ?? 0
  );

  const activeConnections = Number(
    db.select({ cnt: count() }).from(session).where(gte(session.expiresAt, now)).get()?.cnt ?? 0
  );

  const recentErrors24h = Number(
    db
      .select({ cnt: count() })
      .from(systemEvent)
      .where(and(eq(systemEvent.level, 'error'), gte(systemEvent.createdAt, oneDayAgo)))
      .get()?.cnt ?? 0
  );

  const activePreviews = Number(
    db
      .select({ cnt: count() })
      .from(previewDeployment)
      .where(and(eq(previewDeployment.status, 'running'), gte(previewDeployment.expiresAt, now)))
      .get()?.cnt ?? 0
  );

  const totalLogs = Number(latencyRow?.cnt ?? 0);
  const rawAvgLatency = latencyRow?.avgLatency != null ? Number(latencyRow.avgLatency) : null;
  const averageLatencyMs =
    rawAvgLatency != null && !Number.isNaN(rawAvgLatency) ? Math.round(rawAvgLatency) : 0;
  const totalTokensConsumed = totalPacks * 22000 + totalLogs * 4000;
  const estimatedQueryCostUSD = Number((totalTokensConsumed * 0.0000025).toFixed(2));
  const mem = process.memoryUsage();
  const bunRuntime = typeof Bun !== 'undefined' ? Bun.version : 'unknown';

  return {
    totalUsers,
    totalWorkspaces,
    totalPacks,
    totalPresets,
    activePreviews,
    averageLatencyMs,
    totalTokensConsumed,
    estimatedQueryCostUSD,
    rateLimitGenerationsPerDay: generationsLast24h,
    activeConnections,
    recentErrors24h,
    uptimeSec: Math.floor(process.uptime()),
    memoryRssMB: Math.round(mem.rss / 1024 / 1024),
    bunVersion: bunRuntime,
    nodeVersion: process.version,
  };
}

export function getConcurrencyStats() {
  return {
    ratelimit: { ...rateLimitStats() },
    session: { ...sessionCacheStats() },
    mcp: { ...semaphoreStats() },
    writequeue: { ...writeQueueStats() },
  };
}

export function listFeedbackLogs(limit = 50) {
  return db
    .select()
    .from(learningFeedback)
    .orderBy(desc(learningFeedback.createdAt))
    .limit(limit)
    .all();
}

export async function clearFeedbackLogs(): Promise<void> {
  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(learningFeedback).run();
    })
  );
}

export function listGenerationLogs(search = '', limit = 100) {
  const trimmed = search.trim();
  const q = db.select().from(generationLog);
  if (trimmed) {
    return q
      .where(like(generationLog.idea, `%${trimmed}%`))
      .orderBy(desc(generationLog.createdAt))
      .limit(limit)
      .all();
  }
  return q.orderBy(desc(generationLog.createdAt)).limit(limit).all();
}

export async function createGenerationLog(input: {
  idea: string;
  mode: string;
  tags: unknown;
  rawResponse?: unknown;
  status: string;
  errorMessage?: unknown;
  latencyMs?: unknown;
}) {
  const MAX_RAW_RESPONSE = 16 * 1024;
  const rawResponseStr = input.rawResponse ? String(input.rawResponse) : null;
  const cappedRawResponse =
    rawResponseStr && rawResponseStr.length > MAX_RAW_RESPONSE
      ? rawResponseStr.slice(0, MAX_RAW_RESPONSE)
      : rawResponseStr;

  return await enqueueWrite(async () =>
    db.transaction((tx) =>
      tx
        .insert(generationLog)
        .values({
          idea: input.idea,
          mode: input.mode,
          tags: typeof input.tags === 'string' ? input.tags : JSON.stringify(input.tags),
          rawResponse: cappedRawResponse,
          status: input.status,
          errorMessage: input.errorMessage ? String(input.errorMessage) : null,
          latencyMs: input.latencyMs ? Number(input.latencyMs) : 0,
        })
        .returning()
        .get()
    )
  );
}

export async function clearGenerationLogs(): Promise<void> {
  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(generationLog).run();
    })
  );
}

export function getSystemDag() {
  const now = new Date();
  const userCount = Number(db.select({ cnt: count() }).from(user).get()?.cnt ?? 0);
  const activeSessions = Number(
    db.select({ cnt: count() }).from(session).where(gte(session.expiresAt, now)).get()?.cnt ?? 0
  );
  const packCount = Number(db.select({ cnt: count() }).from(contextPack).get()?.cnt ?? 0);
  const previewCount = Number(
    db
      .select({ cnt: count() })
      .from(previewDeployment)
      .where(and(eq(previewDeployment.status, 'running'), gte(previewDeployment.expiresAt, now)))
      .get()?.cnt ?? 0
  );

  const rlStats = rateLimitStats();
  const scStats = sessionCacheStats();
  const wqStats = writeQueueStats();
  const spStats = semaphoreStats();

  const nodes = [
    {
      id: 'client_browser',
      name: 'Client Browser / TanStack Start SSR',
      layer: 'edge',
      status: 'operational',
      latencyMs: 8,
      throughput: `${activeSessions} active`,
      description:
        'TanStack Start + React 19.3 + Base UI + Motion with Landing Demo at / and Studio V3 at /studio',
      config: {
        bundler: 'Vite 8.4 (Rolldown)',
        framework: 'TanStack Start 1.170',
        routes: ['/', '/studio', '/docs', '/admin'],
      },
    },
    {
      id: 'hono_core',
      name: 'Bun + Hono 5 + oRPC Gateway',
      layer: 'gateway',
      status: 'operational',
      latencyMs: 3,
      throughput: 'High Async I/O',
      description:
        'Bun HTTP server with Hono REST/SSE routes, typed oRPC RPC/OpenAPI handlers, and static asset serving',
      config: {
        port: 3000,
        runtime: `Bun ${typeof Bun !== 'undefined' ? Bun.version : '1.4'}`,
        environment: getNodeEnv(),
      },
    },
    {
      id: 'rate_limiter',
      name: 'Token-Bucket Rate Limiter',
      layer: 'gateway',
      status: 'operational',
      latencyMs: 1,
      throughput: `${(rlStats as { active_buckets?: number; activeBuckets?: number }).active_buckets || 1} buckets`,
      description: 'Dual limiter: per-IP flood abuse (600/min) + per-user BYOK fan-out (90/min)',
      config: {
        abuseLimit: 600,
        byokLimit: 90,
        tokensConsumed: (rlStats as { consumedTokens?: number }).consumedTokens || 0,
      },
    },
    {
      id: 'better_auth',
      name: 'Better-Auth Session Service',
      layer: 'auth',
      status: 'operational',
      latencyMs: 4,
      throughput: `${scStats.session_cache_hits || 0} cache hits`,
      description:
        'HMAC-SHA256 signed HttpOnly session cookies, 30s LRU session cache, Drizzle SQLite adapter',
      config: {
        secretSigned: true,
        cacheTtlSec: 30,
        superadminsWhitelisted: SUPERADMIN_EMAILS.length,
      },
    },
    {
      id: 'concurrency_queue',
      name: 'WriteQueue & SQLite Transaction Serializer',
      layer: 'core',
      status: 'operational',
      latencyMs: 3,
      throughput: `${(wqStats as { write_queue_pending?: number }).write_queue_pending || 0} queued`,
      description:
        'Ordered write serialization wrapping synchronous Drizzle SQLite transactions with retry backoff',
      config: { busyTimeoutMs: 5000, maxRetries: 4, driver: 'bun:sqlite' },
    },
    {
      id: 'drizzle_sqlite',
      name: 'Drizzle ORM + SQLite WAL (20 Tables)',
      layer: 'storage',
      status: 'operational',
      latencyMs: 2,
      throughput: `${userCount} users, ${packCount} packs`,
      description:
        'Native bun:sqlite WAL storage for users, workspaces, context packs, 24h previews, docs, and events',
      config: { journalMode: 'WAL', tables: 20, busyTimeoutMs: 5000 },
    },
    {
      id: 'preview_host',
      name: '24h Sandboxed Hosted Preview',
      layer: 'agent',
      status: 'operational',
      latencyMs: 4,
      throughput: `${previewCount} live`,
      description:
        'Self-hosted HTML5 sandbox at /p/:slug with 24h TTL and strict CSP sandbox headers',
      config: { maxGzipKb: 900, ttlHours: 24, cspSandbox: true },
    },
    {
      id: 'byok_gateway',
      name: 'Multi-Provider BYOK AI & Instant Demo Engine',
      layer: 'agent',
      status: 'operational',
      latencyMs: 35,
      throughput: `${spStats.mcp_active_generations || 0} in flight`,
      description:
        'Streaming BYOK inference for OpenAI, Anthropic, Gemini, OpenRouter + zero-key Instant Demo synthesizer',
      config: {
        providersSupported: ['openai', 'anthropic', 'gemini', 'openrouter'],
        demoModeEnabled: true,
        maxConcurrent: 4,
      },
    },
    {
      id: 'bug_traps',
      name: 'Bug Traps & Error Telemetry Collector',
      layer: 'core',
      status: 'operational',
      latencyMs: 2,
      throughput: 'Live Stream',
      description:
        'Unified ingestion of client-side crashes, unhandled rejections, and SQLite/runtime exceptions',
      config: { retentionDays: 30, clientDedupeMs: 15000 },
    },
  ];

  const edges = [
    { from: 'client_browser', to: 'hono_core', label: 'HTTPS / oRPC / SSE' },
    { from: 'hono_core', to: 'rate_limiter', label: 'Token Bucket' },
    { from: 'rate_limiter', to: 'better_auth', label: 'Auth Check' },
    { from: 'better_auth', to: 'concurrency_queue', label: 'Write Op' },
    { from: 'concurrency_queue', to: 'drizzle_sqlite', label: 'Drizzle tx' },
    { from: 'hono_core', to: 'drizzle_sqlite', label: 'bun:sqlite WAL' },
    { from: 'hono_core', to: 'byok_gateway', label: 'BYOK / Demo SSE' },
    { from: 'byok_gateway', to: 'preview_host', label: 'Publish /p/:slug' },
    { from: 'client_browser', to: 'bug_traps', label: 'Browser Error' },
    { from: 'hono_core', to: 'bug_traps', label: 'Server Exception' },
  ];

  return {
    timestamp: new Date().toISOString(),
    nodes,
    edges,
    runtimeMetrics: {
      totalUsers: userCount,
      activeSessions,
      totalPacks: packCount,
      activePreviews: previewCount,
      activeBuckets: (rlStats as { active_buckets?: number }).active_buckets || 1,
      sessionCacheHits: scStats.session_cache_hits || 0,
      pendingWrites: (wqStats as { write_queue_pending?: number }).write_queue_pending || 0,
    },
  };
}

export function listBugTraps(options?: { limit?: number; level?: string; source?: string }) {
  const limit = Math.min(Math.max(Number(options?.limit || 100), 1), 200);
  const level = options?.level?.trim() || '';
  const source = options?.source?.trim() || '';

  const conditions = [];
  if (level) conditions.push(eq(systemEvent.level, level));
  if (source) conditions.push(eq(systemEvent.source, source));

  const eventsQuery = db.select().from(systemEvent);
  const events =
    conditions.length > 0
      ? eventsQuery
          .where(conditions.length === 1 ? conditions[0] : and(...conditions))
          .orderBy(desc(systemEvent.createdAt))
          .limit(limit)
          .all()
      : eventsQuery.orderBy(desc(systemEvent.createdAt)).limit(limit).all();

  const failedGenerations = db
    .select()
    .from(generationLog)
    .where(eq(generationLog.status, 'failure'))
    .orderBy(desc(generationLog.createdAt))
    .limit(25)
    .all();

  const statsRows = db
    .select({
      level: systemEvent.level,
      cnt: count(),
    })
    .from(systemEvent)
    .groupBy(systemEvent.level)
    .all();

  const levelCounts: Record<string, number> = {};
  for (const row of statsRows) {
    levelCounts[row.level] = Number(row.cnt || 0);
  }

  return {
    events,
    failedGenerations,
    stats: {
      total: events.length,
      errors: levelCounts.error || 0,
      warnings: levelCounts.warn || 0,
      infos: levelCounts.info || 0,
      recentFailedGenerations: failedGenerations.length,
    },
  };
}

export async function clearOldBugTraps(hours = 24): Promise<void> {
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(systemEvent).where(lt(systemEvent.createdAt, cutoff)).run();
    })
  );
}

export async function listAdminUsers() {
  for (const email of SUPERADMIN_EMAILS) {
    await syncSuperadminUserRecord(email);
  }

  const rawUsers = db
    .select({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      accountStatus: user.accountStatus,
      emailVerified: user.emailVerified,
      subscriptionTier: user.subscriptionTier,
      memberType: user.memberType,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(desc(user.createdAt))
    .all();

  const membershipCounts = toCountMap(
    db.select({ key: member.userId, cnt: count() }).from(member).groupBy(member.userId).all()
  );

  const presetCounts = toCountMap(
    db.select({ key: preset.userId, cnt: count() }).from(preset).groupBy(preset.userId).all()
  );

  const users = rawUsers.map((u) => ({
    ...u,
    _count: {
      memberships: membershipCounts.get(u.id) ?? 0,
      presets: presetCounts.get(u.id) ?? 0,
    },
  }));

  const userByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u]));
  const superadminRegistry = SUPERADMIN_EMAILS.map((email) => {
    const rec = userByEmail.get(email.toLowerCase());
    return {
      email,
      registered: Boolean(rec),
      active: Boolean(rec && rec.accountStatus === 'active' && rec.role === 'admin'),
      userId: rec?.id || null,
      name: rec?.name || null,
    };
  });

  const flags = loadDevFlags();
  const requireAdminActivation = Boolean(flags?.global?.requireAdminActivation);

  const summary = {
    total: users.length,
    active: users.filter((u) => (u.accountStatus || 'active') === 'active').length,
    pending: users.filter((u) => u.accountStatus === 'pending').length,
    suspended: users.filter((u) => u.accountStatus === 'suspended').length,
    admins: users.filter((u) => u.role === 'admin' || isWhitelistedSuperadminEmail(u.email)).length,
  };

  const enrichedUsers = users.map((u) => ({
    ...u,
    isWhitelistedSuperadmin: isWhitelistedSuperadminEmail(u.email),
  }));

  return {
    users: enrichedUsers,
    summary,
    superadminRegistry,
    requireAdminActivation,
  };
}

export async function updateAdminUser(
  actor: { id?: string; email?: string },
  userId: string,
  patch: {
    role?: unknown;
    subscriptionTier?: unknown;
    memberType?: unknown;
    accountStatus?: unknown;
    emailVerified?: unknown;
  },
  pathForLog = `/api/admin/users/${userId}`
): Promise<AdminUserSummary> {
  const target = db.select().from(user).where(eq(user.id, userId)).get();
  if (!target) {
    throw new AdminServiceError('User not found', 404);
  }

  const { role, subscriptionTier, memberType, accountStatus, emailVerified } = patch;

  if (
    isWhitelistedSuperadminEmail(target.email) &&
    ((role && role !== 'admin') ||
      (subscriptionTier && subscriptionTier !== 'team') ||
      (accountStatus && accountStatus !== 'active'))
  ) {
    throw new AdminServiceError(
      'Akun superadmin terdaftar tidak dapat diturunkan atau dinonaktifkan.',
      400
    );
  }

  if (actor.id && actor.id === userId && accountStatus === 'suspended') {
    throw new AdminServiceError('Tidak dapat menangguhkan akun Anda sendiri.', 400);
  }

  const updateFields: {
    role?: string;
    subscriptionTier?: string;
    memberType?: string;
    accountStatus?: string;
    emailVerified?: boolean;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (role !== undefined) {
    if (!VALID_ROLES.has(String(role))) throw new AdminServiceError('Invalid role value', 400);
    updateFields.role = String(role);
  }
  if (subscriptionTier !== undefined) {
    if (!VALID_TIERS.has(String(subscriptionTier))) {
      throw new AdminServiceError('Invalid subscriptionTier value', 400);
    }
    updateFields.subscriptionTier = String(subscriptionTier);
    if (memberType === undefined) {
      updateFields.memberType = String(subscriptionTier) === 'free' ? 'free' : 'team';
    }
  }
  if (memberType !== undefined) {
    updateFields.memberType = String(memberType);
  }
  if (accountStatus !== undefined) {
    if (!VALID_STATUSES.has(String(accountStatus))) {
      throw new AdminServiceError('Invalid accountStatus value', 400);
    }
    updateFields.accountStatus = String(accountStatus);
    if (accountStatus === 'active') {
      updateFields.emailVerified = true;
    }
  }
  if (typeof emailVerified === 'boolean') {
    updateFields.emailVerified = emailVerified;
  }

  const updatedUser = await enqueueWrite(async () =>
    db.transaction((tx) =>
      tx
        .update(user)
        .set(updateFields)
        .where(eq(user.id, userId))
        .returning({
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          accountStatus: user.accountStatus,
          emailVerified: user.emailVerified,
          subscriptionTier: user.subscriptionTier,
          memberType: user.memberType,
          createdAt: user.createdAt,
        })
        .get()
    )
  );

  if (!updatedUser) {
    throw new AdminServiceError('Failed to update user', 500);
  }

  invalidateByUserId(userId);

  logSystemEventSync({
    level: accountStatus === 'suspended' ? 'warn' : 'info',
    source: 'auth',
    message: `Admin ${actor.email || 'unknown'} updated user ${target.email} (${JSON.stringify(updateFields)})`,
    userId: actor.id || null,
    path: pathForLog,
  });

  return updatedUser;
}

export async function deleteAdminUser(actor: { id?: string }, userId: string): Promise<void> {
  if (actor.id === userId) {
    throw new AdminServiceError('Cannot delete yourself', 400);
  }
  const target = db.select().from(user).where(eq(user.id, userId)).get();
  if (!target) {
    throw new AdminServiceError('User not found', 404);
  }
  if (isWhitelistedSuperadminEmail(target.email)) {
    throw new AdminServiceError('Whitelisted superadmin accounts cannot be deleted.', 400);
  }

  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(user).where(eq(user.id, userId)).run();
    })
  );
  invalidateByUserId(userId);
}

export function setRequireAdminActivation(requireAdminActivation: boolean): boolean {
  const currentFlags = loadDevFlags();
  const nextFlags = {
    ...currentFlags,
    global: {
      ...currentFlags.global,
      requireAdminActivation,
    },
  };
  saveDevFlags(nextFlags);
  return requireAdminActivation;
}

export function listAdminWorkspaces() {
  const rawWorkspaces = db.select().from(workspace).orderBy(desc(workspace.createdAt)).all();

  const memberCounts = toCountMap(
    db
      .select({ key: member.workspaceId, cnt: count() })
      .from(member)
      .groupBy(member.workspaceId)
      .all()
  );

  const packCounts = toCountMap(
    db
      .select({ key: contextPack.workspaceId, cnt: count() })
      .from(contextPack)
      .groupBy(contextPack.workspaceId)
      .all()
  );

  return rawWorkspaces.map((w) => ({
    ...w,
    _count: {
      members: memberCounts.get(w.id) ?? 0,
      packs: packCounts.get(w.id) ?? 0,
    },
  }));
}

export async function deleteAdminWorkspace(workspaceId: string): Promise<void> {
  await enqueueWrite(async () =>
    db.transaction((tx) => {
      tx.delete(workspace).where(eq(workspace.id, workspaceId)).run();
    })
  );
}
