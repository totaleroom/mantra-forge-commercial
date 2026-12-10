import { Hono } from 'hono';
import { callServerLLM } from '../../lib/serverLlm.js';
import { isSuperAdminUser } from '../../lib/superadmin.js';
import { authMiddleware } from '../../middleware/auth.js';
import {
  clearFeedbackLogs,
  clearGenerationLogs,
  clearOldBugTraps,
  createGenerationLog,
  getAdminTelemetry,
  getConcurrencyStats,
  getDbStressUserCount,
  getSystemDag,
  listBugTraps,
  listFeedbackLogs,
  listGenerationLogs,
} from '../../services/adminService.js';

export const adminTelemetryRouter = new Hono<{ Variables: { user: any } }>();

adminTelemetryRouter.get('/api/health-db-stress', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const userCount = getDbStressUserCount();
    return c.json({ status: 'ok', userCount });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[DbStress] Database error:', msg);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/telemetry', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const telemetry = getAdminTelemetry();
    return c.json({ telemetry });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Admin Telemetry] Failed:', msg);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/concurrency', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    return c.json(getConcurrencyStats());
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/feedback-logs', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const logs = listFeedbackLogs(50);
    return c.json({ success: true, logs });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.post('/api/admin/clear-feedback-logs', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    await clearFeedbackLogs();
    return c.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/generation-logs', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const search = c.req.query('search') || '';
    const logs = listGenerationLogs(search, 100);
    return c.json({ success: true, logs });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.post('/api/admin/generation-logs', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { idea, mode, tags, rawResponse, status, errorMessage, latencyMs } =
      await c.req.json<Record<string, any>>();
    if (!idea || !mode || !tags || !status) {
      return c.json({ error: 'Missing required fields' }, 400);
    }
    const log = await createGenerationLog({
      idea,
      mode,
      tags,
      rawResponse,
      status,
      errorMessage,
      latencyMs,
    });
    return c.json({ success: true, log });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Admin GenerationLogs] Create failed:', msg);
    return c.json({ error: 'Failed to create generation log' }, 500);
  }
});

adminTelemetryRouter.post('/api/admin/clear-generation-logs', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    await clearGenerationLogs();
    return c.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.post('/api/admin/generation-logs/summarize', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { providerId, model, apiKey, customBase } = await c.req.json<Record<string, any>>();
    const logs = listGenerationLogs('', 100);
    if (logs.length === 0) {
      return c.json({ success: true, summary: 'No generation logs available to analyze.' });
    }
    const logsSummaryList = logs
      .map(
        (l) =>
          `- Mode: ${l.mode.toUpperCase()} | Tags: ${l.tags} | Idea: "${l.idea.replace(/\n/g, ' ')}"`
      )
      .join('\n');
    const summary = await callServerLLM({
      providerId,
      model,
      apiKey,
      customBase,
      systemPrompt:
        'You are a senior product researcher and director of engineering. Analyze the following audit log of software project ideas and compile a concise executive report.',
      userPrompt: `User project ideas:\n${logsSummaryList}\n\nCompile sections: 1. Core Summary, 2. Key Trends, 3. Frictions & Failures, 4. Strategic Recommendations.`,
      maxTokens: 2500,
    });
    return c.json({ success: true, summary });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/system-dag', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const dag = getSystemDag();
    return c.json({ success: true, ...dag });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.get('/api/admin/bug-traps', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const data = listBugTraps({
      limit: Number(c.req.query('limit') || 100),
      level: c.req.query('level') || '',
      source: c.req.query('source') || '',
    });
    return c.json({ success: true, ...data });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});

adminTelemetryRouter.post('/api/admin/bug-traps/clear', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    await clearOldBugTraps(24);
    return c.json({ success: true, message: 'Cleared system events older than 24 hours' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ error: msg }, 500);
  }
});
