import { resolveOutboundBase } from './urlGuard.js';

export interface ServerLlmParams {
  providerId?: string;
  model?: string;
  apiKey?: string;
  customBase?: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export const PROVIDER_BASES: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
  together: 'https://api.together.xyz/v1',
  perplexity: 'https://api.perplexity.ai',
  opencode: 'https://opencode.ai/zen/go/v1',
  commandcode: 'https://api.commandcode.ai/provider/v1',
  genfity: 'https://api.genfity.com/v1',
  sumopod: 'https://ai.sumopod.com/v1',
};

/**
 * Node-safe LLM caller for MCP, ACP, and Studio BYOK Harness.
 */
export async function callServerLLM(params: ServerLlmParams): Promise<string> {
  const providerId = String(params.providerId || 'openai').toLowerCase();
  const model = params.model || 'gpt-4o';
  const maxTokens = params.jsonMode
    ? Math.max(params.maxTokens || 4096, 6144)
    : params.maxTokens || 4096;
  const timeoutMs = params.timeoutMs || 90000;
  const temp =
    typeof params.temperature === 'number' && Number.isFinite(params.temperature)
      ? Math.min(2, Math.max(0, params.temperature))
      : undefined;

  let base = (params.customBase || PROVIDER_BASES[providerId] || '').trim().replace(/\/+$/, '');
  if (base && !base.startsWith('http://') && !base.startsWith('https://')) {
    base = `https://${base}`;
  }
  if (params.customBase || providerId === 'custom') {
    const safe = resolveOutboundBase(base);
    if (!safe.ok) {
      throw new Error('Invalid or blocked custom API base URL');
    }
    base = safe.base.replace(/\/+$/, '');
  }

  const fetchWithTransientRetry = async (
    url: string,
    init: RequestInit,
    maxRetries = 2
  ): Promise<Response> => {
    let lastRes: Response | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const response = await fetch(url, init);
      lastRes = response;
      if (![429, 502, 503, 504].includes(response.status) || attempt === maxRetries) {
        return response;
      }
      const retryAfterSec = Number(response.headers.get('retry-after') || '0');
      const delayMs = Math.min(
        5000,
        Math.max(
          800 * Math.pow(2, attempt),
          Number.isFinite(retryAfterSec) ? retryAfterSec * 1000 : 0
        )
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    return lastRes!;
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      clearTimeout(timer);
      throw new Error('Request aborted');
    }
    params.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    if (providerId === 'anthropic') {
      const apiKey = params.apiKey || process.env.ANTHROPIC_API_KEY || '';
      if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY');
      const anthropicBase = base || 'https://api.anthropic.com/v1';
      const res = await fetchWithTransientRetry(`${anthropicBase}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          ...(temp !== undefined ? { temperature: temp } : {}),
          system: params.systemPrompt,
          messages: [{ role: 'user', content: params.userPrompt }],
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `Anthropic HTTP ${res.status}`);
      const blocks = Array.isArray(data.content) ? data.content : [];
      return blocks
        .filter((b: any) => b?.type === 'text' && typeof b?.text === 'string')
        .map((b: any) => b.text)
        .join('');
    }

    if (providerId === 'gemini') {
      const apiKey = params.apiKey || process.env.GEMINI_API_KEY || '';
      if (!apiKey) throw new Error('Missing GEMINI_API_KEY');
      const geminiBase = base || 'https://generativelanguage.googleapis.com/v1beta';
      const res = await fetchWithTransientRetry(
        `${geminiBase}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: params.systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
            generationConfig: {
              maxOutputTokens: maxTokens,
              ...(temp !== undefined ? { temperature: temp } : {}),
              ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        }
      );
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
      const parts = Array.isArray(data.candidates?.[0]?.content?.parts)
        ? data.candidates[0].content.parts
        : [];
      const nonThought = parts
        .filter((p: any) => !p?.thought && typeof p?.text === 'string')
        .map((p: any) => p.text)
        .join('');
      return nonThought || parts.map((p: any) => p?.text || '').join('');
    }

    const envKey = `${providerId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`;
    const apiKey = params.apiKey || process.env[envKey] || process.env.OPENAI_API_KEY || '';
    if (!apiKey) {
      throw new Error(`Missing API key for provider '${providerId}'`);
    }

    let openAiBase = (base || 'https://api.openai.com/v1').replace(/\/chat\/completions\/?$/i, '');
    try {
      const parsedUrl = new URL(openAiBase);
      if (parsedUrl.pathname === '/' || parsedUrl.pathname === '') {
        openAiBase = `${openAiBase}/v1`;
      }
    } catch {
      // Keep original string if URL parsing fails
    }
    const endpoint = `${openAiBase}/chat/completions`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (providerId === 'openrouter' || openAiBase.includes('openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://mantraroom.my.id';
      headers['X-Title'] = 'Mantra Forge';
    }

    const isReasoningModel = /^(o1|o3|o4|gpt-5)/i.test(model);
    const buildPayload = (opts: {
      includeJsonMode: boolean;
      useMaxCompletion: boolean;
      includeTemp: boolean;
      overrideTokens?: number;
      overrideTemp?: number;
      extraSysHint?: string;
    }) => {
      const tokensToSend = opts.overrideTokens ?? maxTokens;
      const tempToSend = opts.overrideTemp !== undefined ? opts.overrideTemp : temp;
      const sysContent = opts.extraSysHint
        ? `${params.systemPrompt}\n\n${opts.extraSysHint}`
        : params.systemPrompt;
      return {
        model,
        ...(opts.useMaxCompletion
          ? { max_completion_tokens: tokensToSend }
          : { max_tokens: tokensToSend }),
        ...(opts.includeTemp && tempToSend !== undefined ? { temperature: tempToSend } : {}),
        ...(opts.includeJsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: sysContent },
          { role: 'user', content: params.userPrompt },
        ],
      };
    };

    const extractOpenAiText = (choiceMsg: any): string => {
      const rawContent = choiceMsg?.content;
      let text = '';
      if (typeof rawContent === 'string') {
        text = rawContent;
      } else if (Array.isArray(rawContent)) {
        text = rawContent
          .map((part: any) => (typeof part === 'string' ? part : part?.text || ''))
          .join('');
      }
      return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
    };

    const opts = {
      includeJsonMode: Boolean(params.jsonMode),
      useMaxCompletion: isReasoningModel,
      includeTemp: !isReasoningModel,
    };

    let res = await fetchWithTransientRetry(endpoint, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify(buildPayload(opts)),
    });
    let data: any = await res.json().catch(() => ({}));

    if (!res.ok && res.status === 400) {
      const errMsg = String(data.error?.message || data.message || '');
      const needsRetry =
        /response_format|json_object|max_tokens|max_completion_tokens|temperature/i.test(errMsg);
      if (needsRetry) {
        if (/response_format|json_object/i.test(errMsg)) opts.includeJsonMode = false;
        if (/max_completion_tokens/i.test(errMsg) && /max_tokens/i.test(errMsg)) {
          opts.useMaxCompletion = !opts.useMaxCompletion;
        } else if (/unsupported.*max_tokens/i.test(errMsg)) {
          opts.useMaxCompletion = true;
        }
        if (/temperature/i.test(errMsg)) opts.includeTemp = false;

        res = await fetchWithTransientRetry(endpoint, {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify(buildPayload(opts)),
        });
        data = await res.json().catch(() => ({}));
      }
    }

    if (!res.ok) throw new Error(data.error?.message || data.message || `LLM HTTP ${res.status}`);

    const msg = data.choices?.[0]?.message;
    let text = extractOpenAiText(msg);

    // Reasoning/thinking models (e.g. hy4-flash, deepseek-r1) may exhaust tokens in
    // reasoning_content and leave message.content empty. Retry once with higher token
    // budget and strict brevity hint instead of returning raw thinking prose.
    if (!text && typeof msg?.reasoning_content === 'string' && msg.reasoning_content.trim()) {
      const reasoning = msg.reasoning_content.trim();
      const retryRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify(
          buildPayload({
            ...opts,
            overrideTokens: Math.max(maxTokens, 8192),
            overrideTemp: opts.includeTemp ? 0 : undefined,
            extraSysHint:
              'CRITICAL: Keep internal reasoning under 50 words and immediately output ONLY the final answer in message content.',
          })
        ),
      });
      const retryData: any = await retryRes.json().catch(() => ({}));
      if (retryRes.ok) {
        const retryMsg = retryData.choices?.[0]?.message;
        text = extractOpenAiText(retryMsg);
        if (!text && typeof retryMsg?.reasoning_content === 'string') {
          const r2 = retryMsg.reasoning_content.trim();
          if (r2.includes('{') && r2.includes('}')) {
            text = r2;
          }
        }
      } else if (reasoning.includes('{') && reasoning.includes('}')) {
        text = reasoning;
      }
    }

    return text;
  } finally {
    clearTimeout(timer);
    if (params.signal) {
      params.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
