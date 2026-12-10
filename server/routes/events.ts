import { Hono } from 'hono';
import { and, asc, count, desc, eq, like, or, type SQL } from 'drizzle-orm';
import { db, systemEvent } from '../db/index.js';
import { authMiddleware } from '../middleware/auth.js';
import { isSuperAdminUser } from '../lib/superadmin.js';
import {
  logSystemEvent,
  pruneSystemEvents,
  type SystemEventLevel,
  type SystemEventSource,
} from '../lib/systemLogger.js';
import {
  clientEventsLimiter,
  hashKey,
  makeRateLimitMiddleware,
} from '../lib/concurrency/rateLimiter.js';

export const eventsRouter = new Hono<{ Variables: { user: any } }>();

const clientEventMiddleware = makeRateLimitMiddleware(clientEventsLimiter, {
  getKey: (c) => {
    const xff = c.req.header('x-forwarded-for');
    const ip = xff ? xff.split(',')[0]?.trim() : '127.0.0.1';
    return hashKey(`client-events:${ip}`);
  },
});

const VALID_LEVELS = new Set<SystemEventLevel>(['error', 'warn', 'info']);
const VALID_SOURCES = new Set<SystemEventSource>([
  'server',
  'client',
  'api',
  'generation',
  'docs',
  'auth',
  'webhook',
  'mcp',
]);

function parseOptionalUser(c: any): { userId?: string; workspaceId?: string } {
  try {
    const user = c.get('user');
    if (user?.id) {
      return {
        userId: user.id,
        workspaceId: c.req.header('x-workspace-id') || undefined,
      };
    }
  } catch {}
  return {};
}

eventsRouter.post('/api/events/client', clientEventMiddleware, async (c) => {
  try {
    const body = await c.req.json<Record<string, any>>();
    const { level, source, message, stack, path, metadata, workspaceId } = body;

    if (!message || typeof message !== 'string') {
      return c.json({ error: 'message is required' }, 400);
    }

    const eventLevel: SystemEventLevel = VALID_LEVELS.has(level) ? level : 'error';
    const eventSource: SystemEventSource = VALID_SOURCES.has(source) ? source : 'client';
    const authCtx = parseOptionalUser(c);

    const id = await logSystemEvent({
      level: eventLevel,
      source: eventSource,
      message,
      stack: stack || null,
      path: path || c.req.header('referer') || null,
      userId: authCtx.userId || null,
      workspaceId: workspaceId || authCtx.workspaceId || null,
      metadata: metadata && typeof metadata === 'object' ? metadata : null,
      userAgent: c.req.header('user-agent') || null,
    });

    return c.json({ success: true, id });
  } catch (err: any) {
    console.error('[Events] client ingest failed:', err.message);
    return c.json({ error: 'Failed to record event' }, 500);
  }
});

eventsRouter.get('/api/admin/system-events', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  try {
    const level = c.req.query('level') || '';
    const source = c.req.query('source') || '';
    const search = c.req.query('search') || '';
    const limit = Math.min(Number(c.req.query('limit') || 100), 500);

    const conditions: SQL[] = [];
    if (level && VALID_LEVELS.has(level as SystemEventLevel)) {
      conditions.push(eq(systemEvent.level, level));
    }
    if (source && VALID_SOURCES.has(source as SystemEventSource)) {
      conditions.push(eq(systemEvent.source, source));
    }
    if (search) {
      const pattern = `%${search}%`;
      const cond = or(
        like(systemEvent.message, pattern),
        like(systemEvent.path, pattern),
        like(systemEvent.fingerprint, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const events = db
      .select()
      .from(systemEvent)
      .where(whereClause)
      .orderBy(desc(systemEvent.createdAt))
      .limit(limit)
      .all();

    const totalRow = db.select({ cnt: count() }).from(systemEvent).where(whereClause).get();
    const total = totalRow?.cnt ?? 0;

    const byLevel = db
      .select({ level: systemEvent.level, cnt: count() })
      .from(systemEvent)
      .groupBy(systemEvent.level)
      .orderBy(asc(systemEvent.level))
      .all();

    const bySource = db
      .select({ source: systemEvent.source, cnt: count() })
      .from(systemEvent)
      .groupBy(systemEvent.source)
      .orderBy(asc(systemEvent.source))
      .all();

    return c.json({
      success: true,
      events,
      total,
      stats: {
        byLevel: Object.fromEntries(byLevel.map((r) => [r.level, r.cnt])),
        bySource: Object.fromEntries(bySource.map((r) => [r.source, r.cnt])),
      },
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

eventsRouter.post('/api/admin/system-events/prune', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const days = Math.min(Math.max(Number(body.retentionDays) || 30, 1), 90);
    const deleted = await pruneSystemEvents(days);
    return c.json({ success: true, deleted, retentionDays: days });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});
