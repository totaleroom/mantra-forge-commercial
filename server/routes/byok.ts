import { Hono } from 'hono';
import { callServerLLM, PROVIDER_BASES } from '../lib/serverLlm.js';
import { resolveOutboundBase } from '../lib/urlGuard.js';

export const byokRouter = new Hono();

function inferProviderId(providerId?: string, baseUrl?: string): string {
  const p = String(providerId || '')
    .trim()
    .toLowerCase();
  if (p) return p;
  const b = String(baseUrl || '').toLowerCase();
  if (b.includes('anthropic')) return 'anthropic';
  if (b.includes('generativelanguage.googleapis')) return 'gemini';
  if (b.includes('openrouter')) return 'openrouter';
  if (b.includes('groq')) return 'groq';
  if (b.includes('deepseek')) return 'deepseek';
  if (b.includes('mistral')) return 'mistral';
  if (b.includes('together')) return 'together';
  if (b.includes('perplexity')) return 'perplexity';
  if (b.includes('sumopod')) return 'sumopod';
  if (b.includes('genfity')) return 'genfity';
  if (b.includes('opencode')) return 'opencode';
  if (b.includes('commandcode')) return 'commandcode';
  if (b.includes('openai')) return 'openai';
  return baseUrl ? 'custom' : 'openai';
}

/**
 * POST /api/byok/test
 * Executes a real minimal inference call against the user's selected provider, API key, and model.
 */
byokRouter.post('/api/byok/test', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const providerId = inferProviderId(body.providerId, body.baseUrl);
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const model = typeof body.model === 'string' ? body.model.trim() : '';
    const rawBaseUrl = typeof body.baseUrl === 'string' ? body.baseUrl.trim() : '';

    if (!apiKey) {
      return c.json({ ok: false, error: 'API Key wajib diisi untuk menguji koneksi AI.' }, 400);
    }
    if (!model) {
      return c.json(
        { ok: false, error: 'Model AI wajib dipilih atau diisi untuk pengujian.' },
        400
      );
    }

    if (rawBaseUrl) {
      const safe = resolveOutboundBase(rawBaseUrl);
      if (!safe.ok) {
        return c.json(
          { ok: false, error: 'Base URL tidak diizinkan atau mengarah ke jaringan privat.' },
          400
        );
      }
    }

    const reply = await callServerLLM({
      providerId,
      customBase: rawBaseUrl || undefined,
      apiKey,
      model,
      systemPrompt: 'You are a connectivity verification probe. Reply briefly with OK.',
      userPrompt: 'Respond with OK.',
      maxTokens: 64,
      temperature: 0,
      timeoutMs: 25000,
    });

    const latencyMs = Date.now() - startedAt;
    return c.json({
      ok: true,
      providerId,
      model,
      latencyMs,
      reply: String(reply || 'OK')
        .trim()
        .slice(0, 120),
      verifiedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const latencyMs = Date.now() - startedAt;
    const msg = err instanceof Error ? err.message : String(err);
    const status = /401|403|invalid.*key|authentication/i.test(msg) ? 401 : 400;
    return c.json(
      {
        ok: false,
        error: msg,
        latencyMs,
      },
      status
    );
  }
});

/**
 * POST /api/byok/models
 * Queries the provider's live model catalog endpoint (no hardcoded fake models).
 */
byokRouter.post('/api/byok/models', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const providerId = inferProviderId(body.providerId, body.baseUrl);
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    const rawBaseUrl =
      typeof body.baseUrl === 'string' ? body.baseUrl.trim().replace(/\/+$/, '') : '';

    let base = rawBaseUrl || PROVIDER_BASES[providerId] || '';
    if (providerId === 'anthropic' && !base) base = 'https://api.anthropic.com/v1';
    if (providerId === 'gemini' && !base) base = 'https://generativelanguage.googleapis.com/v1beta';

    if (!base) {
      return c.json({ ok: false, error: 'Base URL atau Provider ID wajib diisi.' }, 400);
    }

    const safe = resolveOutboundBase(base);
    if (!safe.ok) {
      return c.json(
        { ok: false, error: 'Base URL tidak diizinkan atau mengarah ke jaringan privat.' },
        400
      );
    }
    base = safe.base.replace(/\/+$/, '');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    try {
      const endsWithApiVersion = /\/(v1|v1beta|v2)$/i.test(base);
      let targetUrl = endsWithApiVersion ? `${base}/models` : `${base}/v1/models`;
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'Mantra-Forge-BYOK/1.0',
      };
      if (providerId === 'openrouter' || base.includes('openrouter.ai')) {
        headers['HTTP-Referer'] = 'https://mantraroom.my.id';
        headers['X-Title'] = 'Mantra Forge';
      }

      if (providerId === 'anthropic') {
        targetUrl = `${base}/models`;
        if (!apiKey) {
          return c.json(
            { ok: false, error: 'API Key Anthropic diperlukan untuk mengambil daftar model.' },
            400
          );
        }
        headers['x-api-key'] = apiKey;
        headers['anthropic-version'] = '2023-06-01';
      } else if (providerId === 'gemini') {
        if (!apiKey) {
          return c.json(
            { ok: false, error: 'API Key Gemini diperlukan untuk mengambil daftar model.' },
            400
          );
        }
        targetUrl = `${base}/models?key=${encodeURIComponent(apiKey)}`;
      } else if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }

      let resp = await fetch(targetUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      if (
        resp.status === 404 &&
        !endsWithApiVersion &&
        providerId !== 'anthropic' &&
        providerId !== 'gemini'
      ) {
        resp = await fetch(`${base}/models`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
      }

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        return c.json(
          {
            ok: false,
            error: `Gagal mengambil daftar model (HTTP ${resp.status}): ${errText.slice(0, 200)}`,
          },
          resp.status === 401 || resp.status === 403 ? 401 : 400
        );
      }

      const data: any = await resp.json().catch(() => ({}));
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.models)
            ? data.models
            : [];

      const models = Array.from(
        new Set(
          rawList
            .map((m: any) => {
              const id = typeof m === 'string' ? m : m?.id || m?.name || '';
              return String(id)
                .replace(/^models\//, '')
                .trim();
            })
            .filter(Boolean)
        )
      );

      return c.json({
        ok: true,
        providerId,
        count: models.length,
        models,
        latencyMs: Date.now() - startedAt,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg }, 400);
  }
});
