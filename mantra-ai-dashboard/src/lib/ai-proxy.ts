import { PMAP } from '@/data/providers';
import type { ProviderRuntimeConfig } from '@/data/providers';
import { effectiveModel } from '@/data/providers';

const OPENAI_STYLE = [
  'openai',
  'groq',
  'openrouter',
  'mistral',
  'together',
  'perplexity',
  'custom',
];

const PROVIDER_BASES: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  mistral: 'https://api.mistral.ai/v1',
  together: 'https://api.together.xyz/v1',
  perplexity: 'https://api.perplexity.ai',
};

export type AiQueryInput = {
  providerCfg: ProviderRuntimeConfig;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
};

export async function queryLlm(input: AiQueryInput): Promise<string> {
  const { providerCfg, systemPrompt, userPrompt, maxTokens = 500, temperature = 0.5 } = input;
  const providerId = providerCfg.providerId;
  const model = effectiveModel(providerCfg);
  const apiKey = providerCfg.apiKey || providerCfg.providerKeys[providerId] || '';
  const provider = PMAP[providerId];

  if (!provider) {
    throw new Error(`Unsupported provider: ${providerId}`);
  }
  if (provider.needsKey && !apiKey) {
    throw new Error(`API key required for ${provider.name}`);
  }

  let base = providerCfg.customBase || PROVIDER_BASES[providerId] || provider.base || '';
  if (base && !base.startsWith('http://') && !base.startsWith('https://')) {
    base = `http://${base}`;
  }

  if (providerId === 'anthropic') {
    const anthropicBase = base || 'https://api.anthropic.com/v1';
    const res = await fetch(`${anthropicBase}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    const data = (await res.json()) as {
      error?: { message?: string };
      content?: Array<{ type: string; text?: string }>;
    };
    if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
    return data.content?.find((b) => b.type === 'text')?.text || '';
  }

  if (providerId === 'gemini') {
    const geminiBase = base || 'https://generativelanguage.googleapis.com/v1beta';
    const res = await fetch(
      `${geminiBase}/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { maxOutputTokens: maxTokens, temperature },
        }),
      }
    );
    const data = (await res.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  if (OPENAI_STYLE.includes(providerId) || base) {
    const openAiBase = base || 'https://api.openai.com/v1';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (providerId === 'openrouter') {
      headers['HTTP-Referer'] = 'https://mantra.app';
      headers['X-Title'] = 'Mantra AI Dashboard';
    }

    const res = await fetch(`${openAiBase}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`HTTP ${res.status} - ${errorText}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || '';
  }

  throw new Error(`Unsupported provider: ${providerId}`);
}
