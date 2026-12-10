import { Hono } from 'hono';
import crypto from 'node:crypto';
import { logSystemEvent } from '../../lib/systemLogger.js';
import { authMiddleware } from '../../middleware/auth.js';
import { callServerLLM } from '../../lib/serverLlm.js';
import { createDiagnosticJob, getJobsList, getJobStatus } from '../../lib/aiOrchestrator.js';
import { isSuperAdminUser } from '../../lib/superadmin.js';
import { isSafeUrl, resolveOutboundBase } from '../../lib/urlGuard.js';
import {
  clearStagedConfig,
  loadDeployments,
  loadDevFlags,
  loadInternalChangelog,
  loadPrompts,
  loadStagedConfig,
  loadTierFeatures,
  loadVpsConfig,
  saveDeployments,
  saveDevFlags,
  saveInternalChangelog,
  savePrompts,
  saveStagedConfig,
  saveTierFeatures,
  saveVpsConfig,
} from './configStore.js';

export const adminOpsRouter = new Hono<{ Variables: { user: any } }>();

// Prompts
adminOpsRouter.get('/api/admin/prompts', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ prompts: loadPrompts() });
});

adminOpsRouter.get('/api/prompts', authMiddleware, async (c) => {
  return c.json({ prompts: loadPrompts() });
});

adminOpsRouter.post('/api/admin/prompts', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const updated = { ...loadPrompts(), ...(await c.req.json<Record<string, any>>()) };
    savePrompts(updated);
    return c.json({ success: true, prompts: updated });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Tier features
adminOpsRouter.get('/api/admin/tier-features', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ features: loadTierFeatures() });
});

adminOpsRouter.post('/api/admin/tier-features', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const newFeatures = await c.req.json<Record<string, any>>();
    const current = loadTierFeatures();
    const updated = {
      free: { ...current.free, ...newFeatures.free },
      pro: { ...current.pro, ...newFeatures.pro },
      team: { ...current.team, ...newFeatures.team },
    };
    saveTierFeatures(updated);
    return c.json({ success: true, features: updated });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.get('/api/tier-features', authMiddleware, async (c) => {
  return c.json({ features: loadTierFeatures() });
});

// Dev flags
adminOpsRouter.get('/api/dev-flags', authMiddleware, async (c) => {
  return c.json({ flags: loadDevFlags() });
});

adminOpsRouter.get('/api/admin/dev-flags', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ flags: loadDevFlags() });
});

adminOpsRouter.post('/api/admin/dev-flags', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const newFlags = await c.req.json<Record<string, any>>();
    const current = loadDevFlags();
    const updated = {
      global: { ...current.global, ...newFlags.global },
      free: { ...current.free, ...newFlags.free },
      team: { ...current.team, ...newFlags.team },
    };
    saveDevFlags(updated);
    return c.json({ success: true, flags: updated });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// Deployments
adminOpsRouter.get('/api/admin/deployments', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ success: true, deployments: loadDeployments() });
});

adminOpsRouter.post('/api/admin/deployments', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { projectName, platform, status, version, logs } =
      await c.req.json<Record<string, any>>();
    if (!projectName || !platform || !status)
      return c.json({ error: 'Missing required fields' }, 400);
    const list = loadDeployments();
    const newDeploy = {
      id: crypto.randomBytes(8).toString('hex'),
      projectName,
      platform,
      status,
      version: version || `v${Date.now().toString().slice(-6)}`,
      triggeredBy: user.email,
      createdAt: new Date().toISOString(),
      logs: logs || 'Deployment completed successfully.',
    };
    list.unshift(newDeploy);
    if (list.length > 50) list.pop();
    saveDeployments(list);
    return c.json({ success: true, deployment: newDeploy });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.post('/api/admin/clear-deployments', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  saveDeployments([]);
  return c.json({ success: true });
});

// Outbound host probe
adminOpsRouter.post('/api/admin/probe-host', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    if (!rawUrl) return c.json({ ok: false, reachable: false, error: 'URL wajib diisi' }, 400);
    const safe = resolveOutboundBase(rawUrl);
    if (!safe.ok) return c.json({ ok: false, reachable: false, error: 'URL tidak diizinkan' }, 400);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      let resp = await fetch(safe.base, { method: 'HEAD', signal: controller.signal });
      if (resp.status === 405)
        resp = await fetch(safe.base, { method: 'GET', signal: controller.signal });
      return c.json({
        ok: true,
        reachable: resp.status < 500,
        status: resp.status,
        latencyMs: Date.now() - startedAt,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    return c.json(
      {
        ok: false,
        reachable: false,
        latencyMs: Date.now() - startedAt,
        error: err?.message || 'Probe failed',
      },
      400
    );
  }
});

// Diagnostics
adminOpsRouter.get('/api/admin/diagnostics/jobs', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ success: true, jobs: getJobsList() });
});

adminOpsRouter.get('/api/admin/diagnostics/status/:jobId', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  const job = getJobStatus(c.req.param('jobId'));
  if (!job) return c.json({ error: 'Job not found' }, 404);
  return c.json({ success: true, job });
});

adminOpsRouter.post('/api/admin/diagnostics/run', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { type, targetUrl, duration, prompt, aiModel, aiTemperature, byok } =
      await c.req.json<Record<string, any>>();
    const jobId = createDiagnosticJob(type || 'all', {
      targetUrl,
      duration,
      prompt,
      aiModel,
      aiTemperature,
      byok,
    });
    return c.json({ success: true, jobId, message: 'Diagnostics job queued in background.' });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.post('/api/admin/diagnostics/ai-explain', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { report, prompt, aiModel } = await c.req.json<Record<string, any>>();
    if (!report || !aiModel) return c.json({ error: 'Missing report or aiModel parameter' }, 400);
    const providerId = aiModel.includes('gpt')
      ? 'openai'
      : aiModel.includes('claude')
        ? 'anthropic'
        : 'gemini';
    const apiKeyMap: Record<string, string | undefined> = {
      openai: process.env.OPENAI_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
      gemini: process.env.GEMINI_API_KEY,
    };
    const explanation = await callServerLLM({
      providerId,
      model: aiModel,
      apiKey: apiKeyMap[providerId] || '',
      customBase: undefined,
      systemPrompt:
        'You are a senior QA engineer for Mantra Forge. Analyze the static analysis report and provide clear remediation steps.',
      userPrompt: `Audit Request: ${prompt || 'Explain the findings'}\n\nReport: ${JSON.stringify(report)}`,
    });
    return c.json({ success: true, explanation });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

// VPS & Coolify Config
adminOpsRouter.get('/api/admin/vps-config', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ success: true, config: loadVpsConfig() });
});

adminOpsRouter.post('/api/admin/vps-config', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const config = await c.req.json<Record<string, any>>();
    saveVpsConfig(config);
    return c.json({ success: true, config });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.post('/api/admin/vps-config/verify-vps', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { vpsHost, vpsPort, vpsToken } = await c.req.json<Record<string, any>>();
    if (!vpsHost) return c.json({ error: 'VPS Host is required' }, 400);
    const { buildHermesBaseUrl, hermesRequestHeaders } = await import('../../lib/hermesClient.js');
    const base = buildHermesBaseUrl({ vpsHost, vpsPort });
    if (!base || !isSafeUrl(base)) return c.json({ error: 'Invalid or blocked VPS host URL' }, 400);
    const res = await fetch(`${base}/api/hermes/health`, {
      signal: AbortSignal.timeout(5000),
      headers: hermesRequestHeaders({ vpsToken }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.agent === 'Hermes') return c.json({ success: true, agent: data.agent });
    }
    return c.json({ error: 'Failed to connect or invalid response' }, 400);
  } catch (err: any) {
    return c.json({ error: err.message || 'Connection failed' }, 500);
  }
});

adminOpsRouter.post('/api/admin/vps-config/verify-coolify', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { coolifyUrl, coolifyToken } = await c.req.json<Record<string, any>>();
    if (!coolifyUrl || !coolifyToken)
      return c.json({ error: 'Coolify URL and Token are required' }, 400);
    const safe = resolveOutboundBase(coolifyUrl.trim());
    if (!safe.ok) return c.json({ error: 'Invalid or blocked Coolify URL' }, 400);
    const url = safe.base.replace(/\/$/, '');
    const res = await fetch(`${url}/api/v1/version`, {
      headers: { Authorization: `Bearer ${coolifyToken.trim()}` },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return c.json({ success: true });
    return c.json({ error: `Connection failed with status ${res.status}` }, 400);
  } catch (err: any) {
    return c.json({ error: err.message || 'Connection failed' }, 500);
  }
});

// Config Staging & Approval Gate
adminOpsRouter.get('/api/admin/config-staging', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  const staged = loadStagedConfig();
  return c.json({
    success: true,
    hasStaged: staged !== null,
    staged: staged || null,
    current: {
      devFlags: loadDevFlags(),
      tierFeatures: loadTierFeatures(),
      prompts: loadPrompts(),
    },
    updatedAt: staged?.stagedAt || null,
  });
});

adminOpsRouter.post('/api/admin/config-staging/stage', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { devFlags, tierFeatures, prompts, notes } = await c.req.json<Record<string, any>>();
    const stagedPayload = {
      stagedBy: user.email,
      stagedAt: new Date().toISOString(),
      notes: notes || 'Admin staged configuration draft',
      devFlags: devFlags || null,
      tierFeatures: tierFeatures || null,
      prompts: prompts || null,
    };
    saveStagedConfig(stagedPayload);
    return c.json({ success: true, staged: stagedPayload });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.post('/api/admin/config-staging/approve', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const staged = loadStagedConfig();
    if (!staged) return c.json({ error: 'No staged configuration found to approve' }, 400);
    if (staged.devFlags) {
      const currentFlags = loadDevFlags();
      saveDevFlags({
        global: { ...currentFlags.global, ...staged.devFlags.global },
        free: { ...currentFlags.free, ...staged.devFlags.free },
        team: { ...currentFlags.team, ...staged.devFlags.team },
      });
    }
    if (staged.tierFeatures) {
      const currentFeatures = loadTierFeatures();
      saveTierFeatures({
        free: { ...currentFeatures.free, ...staged.tierFeatures.free },
        pro: { ...currentFeatures.pro, ...staged.tierFeatures.pro },
        team: { ...currentFeatures.team, ...staged.tierFeatures.team },
      });
    }
    if (staged.prompts) {
      savePrompts({ ...loadPrompts(), ...staged.prompts });
    }
    clearStagedConfig();
    try {
      await logSystemEvent({
        level: 'info',
        source: 'server',
        message: `Admin config staging approved and applied by ${user.email}`,
        userId: user.id,
      });
    } catch {
      // non-fatal
    }
    return c.json({
      success: true,
      message: 'Staged configuration approved and applied successfully',
    });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});

adminOpsRouter.post('/api/admin/config-staging/discard', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  clearStagedConfig();
  return c.json({ success: true, message: 'Staged configuration discarded' });
});

// Internal Admin Changelog
adminOpsRouter.get('/api/admin/changelog/internal', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  return c.json({ success: true, changelog: loadInternalChangelog() });
});

adminOpsRouter.post('/api/admin/changelog/internal', authMiddleware, async (c) => {
  const user = c.get('user');
  if (!isSuperAdminUser(user)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const { version, title, summary, highlights, status } = await c.req.json<Record<string, any>>();
    if (!version || !title) return c.json({ error: 'Version and Title are required' }, 400);
    const currentList = loadInternalChangelog();
    const newEntry = {
      version,
      status: status || 'current',
      date: new Date().toISOString().split('T')[0],
      title,
      summary: summary || '',
      highlights: Array.isArray(highlights) ? highlights : [],
      author: user.email || 'Admin',
    };
    currentList.unshift(newEntry);
    saveInternalChangelog(currentList);
    return c.json({ success: true, entry: newEntry });
  } catch (err: any) {
    return c.json({ error: err.message }, 500);
  }
});
