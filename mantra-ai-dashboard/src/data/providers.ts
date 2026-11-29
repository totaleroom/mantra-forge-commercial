/**
 * BYOK provider registry — mirrors Mantra Forge `src/data/configConstants.js` PROVIDERS.
 */

export type ModelsEndpoint = {
  url: string;
  auth: 'bearer' | 'x-api-key' | 'query';
  path: string | null;
  field: string;
  transform?: (id: string) => string;
};

export type ProviderDef = {
  id: string;
  name: string;
  icon: string;
  color: string;
  needsKey: boolean;
  keyHint: string;
  keyPh: string;
  apiStyle: 'anthropic' | 'openai' | 'gemini';
  base: string;
  customBase?: boolean;
  modelsEp: ModelsEndpoint | null;
  pinned: Array<{ id: string; name: string }>;
  extraHeaders?: Record<string, string>;
};

export const PROVIDERS: ProviderDef[] = [
  {
    id: 'anthropic',
    name: 'Anthropic',
    icon: '◆',
    color: '#7B61FF',
    needsKey: false,
    keyHint: 'console.anthropic.com',
    keyPh: 'sk-ant-api03-...',
    apiStyle: 'anthropic',
    base: 'https://api.anthropic.com/v1',
    modelsEp: {
      url: 'https://api.anthropic.com/v1/models',
      auth: 'x-api-key',
      path: 'data',
      field: 'id',
    },
    pinned: [
      { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
      { id: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5' },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    icon: '⬡',
    color: '#34A853',
    needsKey: true,
    keyHint: 'platform.openai.com',
    keyPh: 'sk-proj-...',
    apiStyle: 'openai',
    base: 'https://api.openai.com/v1',
    modelsEp: {
      url: 'https://api.openai.com/v1/models',
      auth: 'bearer',
      path: 'data',
      field: 'id',
    },
    pinned: [
      { id: 'gpt-4o', name: 'GPT-4o' },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
    ],
  },
  {
    id: 'groq',
    name: 'Groq',
    icon: '▲',
    color: '#EA4335',
    needsKey: true,
    keyHint: 'console.groq.com',
    keyPh: 'gsk_...',
    apiStyle: 'openai',
    base: 'https://api.groq.com/openai/v1',
    modelsEp: {
      url: 'https://api.groq.com/openai/v1/models',
      auth: 'bearer',
      path: 'data',
      field: 'id',
    },
    pinned: [
      { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B' },
      { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B' },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    icon: '⊕',
    color: '#7B61FF',
    needsKey: true,
    keyHint: 'openrouter.ai/keys',
    keyPh: 'sk-or-v1-...',
    apiStyle: 'openai',
    base: 'https://openrouter.ai/api/v1',
    extraHeaders: { 'HTTP-Referer': 'https://mantra.app', 'X-Title': 'Mantra AI Dashboard' },
    modelsEp: {
      url: 'https://openrouter.ai/api/v1/models',
      auth: 'bearer',
      path: 'data',
      field: 'id',
    },
    pinned: [
      { id: 'anthropic/claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
      { id: 'openai/gpt-4o', name: 'GPT-4o' },
      { id: 'deepseek/deepseek-chat', name: 'DeepSeek V3' },
    ],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    icon: '✦',
    color: '#4285F4',
    needsKey: true,
    keyHint: 'aistudio.google.com',
    keyPh: 'AIzaSy...',
    apiStyle: 'gemini',
    base: 'https://generativelanguage.googleapis.com/v1beta',
    modelsEp: {
      url: 'https://generativelanguage.googleapis.com/v1beta/models',
      auth: 'query',
      path: 'models',
      field: 'name',
      transform: (id) => id.replace('models/', ''),
    },
    pinned: [
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
      { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro' },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral',
    icon: '🌀',
    color: '#FF9D66',
    needsKey: true,
    keyHint: 'console.mistral.ai',
    keyPh: '...',
    apiStyle: 'openai',
    base: 'https://api.mistral.ai/v1',
    modelsEp: {
      url: 'https://api.mistral.ai/v1/models',
      auth: 'bearer',
      path: 'data',
      field: 'id',
    },
    pinned: [
      { id: 'mistral-large-latest', name: 'Mistral Large' },
      { id: 'codestral-latest', name: 'Codestral' },
    ],
  },
  {
    id: 'together',
    name: 'Together AI',
    icon: '◎',
    color: '#008080',
    needsKey: true,
    keyHint: 'api.together.ai',
    keyPh: '...',
    apiStyle: 'openai',
    base: 'https://api.together.xyz/v1',
    modelsEp: {
      url: 'https://api.together.xyz/v1/models',
      auth: 'bearer',
      path: null,
      field: 'id',
    },
    pinned: [{ id: 'meta-llama/Llama-3-70b-chat-hf', name: 'Llama 3 70B' }],
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    icon: '◈',
    color: '#008080',
    needsKey: true,
    keyHint: 'perplexity.ai/settings/api',
    keyPh: 'pplx-...',
    apiStyle: 'openai',
    base: 'https://api.perplexity.ai',
    modelsEp: null,
    pinned: [{ id: 'llama-3.1-sonar-large-128k-online', name: 'Sonar Large (Online)' }],
  },
  {
    id: 'custom',
    name: 'Custom',
    icon: '⚙',
    color: '#747878',
    needsKey: true,
    keyHint: 'OpenAI-compatible endpoint',
    keyPh: 'your-key',
    apiStyle: 'openai',
    base: '',
    customBase: true,
    modelsEp: null,
    pinned: [{ id: '', name: 'Type model ID below' }],
  },
];

export const PMAP = Object.fromEntries(PROVIDERS.map((p) => [p.id, p]));

export type ProviderRuntimeConfig = {
  providerId: string;
  model: string;
  apiKey: string;
  customBase: string;
  customModel: string;
  providerKeys: Record<string, string>;
  providerModels: Record<string, string>;
  providerCustomModels: Record<string, string>;
  providerBases: Record<string, string>;
  providerFetchedModels: Record<string, Array<{ id: string; name: string }>>;
};

export const DEF_PROVIDER_CFG: ProviderRuntimeConfig = {
  providerId: 'openai',
  model: 'gpt-4o-mini',
  apiKey: '',
  customBase: '',
  customModel: '',
  providerKeys: {},
  providerModels: {},
  providerCustomModels: {},
  providerBases: {},
  providerFetchedModels: {},
};

export function effectiveModel(cfg: ProviderRuntimeConfig): string {
  return cfg.customModel || cfg.model;
}
