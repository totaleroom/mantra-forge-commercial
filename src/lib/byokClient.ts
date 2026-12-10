/**
 * Unified BYOK Client Persistence & Provider Helpers.
 */

export const BYOK_STORAGE_KEY = 'mantra_byok_config';

export interface ByokProviderDef {
  id: string;
  name: string;
  baseUrl: string;
  defaultModel: string;
  badge: string;
}

export interface ByokConfig {
  providerId: string;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  model?: string;
  models: string[];
  verified: boolean;
  verifiedAt: string | null;
  lastLatencyMs: number | null;
  updatedAt?: string;
}

export interface ByokPayload {
  providerId: string;
  baseUrl?: string;
  apiKey: string;
  model: string;
}

export const BYOK_PROVIDERS: ByokProviderDef[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    badge: 'OpenAI',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-20250514',
    badge: 'Claude',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    badge: 'Gemini',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    badge: 'Aggregator',
  },
  {
    id: 'groq',
    name: 'Groq Cloud',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    badge: 'Fast LPU',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    badge: 'DeepSeek',
  },
  {
    id: 'sumopod',
    name: 'Sumopod',
    baseUrl: 'https://ai.sumopod.com/v1',
    defaultModel: '',
    badge: 'Proxy',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-large-latest',
    badge: 'Mistral',
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    defaultModel: 'meta-llama/Llama-3-70b-chat-hf',
    badge: 'Together',
  },
  {
    id: 'custom',
    name: 'Custom Proxy / v1',
    baseUrl: '',
    defaultModel: '',
    badge: 'OpenAI-Compat',
  },
];

export function inferProviderId(providerId?: string | null, baseUrl = ''): string {
  if (providerId && BYOK_PROVIDERS.some((p) => p.id === providerId)) {
    return providerId;
  }
  const low = String(baseUrl || '').toLowerCase();
  if (low.includes('anthropic')) return 'anthropic';
  if (low.includes('generativelanguage.googleapis')) return 'gemini';
  if (low.includes('openrouter')) return 'openrouter';
  if (low.includes('groq')) return 'groq';
  if (low.includes('deepseek')) return 'deepseek';
  if (low.includes('mistral')) return 'mistral';
  if (low.includes('together')) return 'together';
  if (low.includes('sumopod')) return 'sumopod';
  if (low.includes('openai')) return 'openai';
  return baseUrl ? 'custom' : 'openai';
}

export function loadByokConfig(): ByokConfig | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ByokConfig> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      providerId: inferProviderId(parsed.providerId, parsed.baseUrl),
      baseUrl: String(parsed.baseUrl || '').trim(),
      apiKey: String(parsed.apiKey || '').trim(),
      selectedModel: String(parsed.selectedModel || parsed.model || '').trim(),
      models: Array.isArray(parsed.models) ? parsed.models : [],
      verified: Boolean(parsed.verified),
      verifiedAt: parsed.verifiedAt || null,
      lastLatencyMs: parsed.lastLatencyMs ?? null,
    };
  } catch {
    return null;
  }
}

export function saveByokConfig(cfg: Partial<ByokConfig> | null): ByokConfig | null {
  if (typeof localStorage === 'undefined') return cfg ? (cfg as ByokConfig) : null;
  try {
    if (!cfg) {
      localStorage.removeItem(BYOK_STORAGE_KEY);
      return null;
    }
    const normalized: ByokConfig = {
      providerId: inferProviderId(cfg.providerId, cfg.baseUrl),
      baseUrl: String(cfg.baseUrl || '').trim(),
      apiKey: String(cfg.apiKey || '').trim(),
      selectedModel: String(cfg.selectedModel || cfg.model || '').trim(),
      models: Array.isArray(cfg.models) ? cfg.models : [],
      verified: Boolean(cfg.verified),
      verifiedAt: cfg.verifiedAt || null,
      lastLatencyMs: cfg.lastLatencyMs ?? null,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    return (cfg as ByokConfig) ?? null;
  }
}

export function clearByokConfig(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isByokConfigured(cfg?: Partial<ByokConfig> | null): boolean {
  return Boolean(cfg?.apiKey && String(cfg.apiKey).trim() && (cfg.selectedModel || cfg.model));
}

export function toByokPayload(cfg?: Partial<ByokConfig> | null): ByokPayload | null {
  if (!isByokConfigured(cfg) || !cfg) return null;
  return {
    providerId: inferProviderId(cfg.providerId, cfg.baseUrl),
    baseUrl: cfg.baseUrl || undefined,
    apiKey: String(cfg.apiKey).trim(),
    model: String(cfg.selectedModel || cfg.model || '').trim(),
  };
}
