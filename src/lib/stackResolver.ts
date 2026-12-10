/**
 * Resolves a synergistic, 2026 Golden Stack from user tags + plain-language idea.
 */

const AI_DECIDE = 'Let AI Decide';

export type StackTagMap = Record<string, string[] | undefined>;

const DEFAULT_APP_STACK: Record<string, string[]> = {
  scale: ['< 100 users'],
  appType: ['SaaS'],
  money: ['Freemium'],
  targetIde: ['All IDEs'],
  database: ['SQLite', 'Drizzle ORM'],
  backend: ['Bun + Hono'],
  deployment: ['Docker / Container'],
  auth: ['Better Auth'],
  aiFrame: ['Direct API Call'],
  caching: ['None'],
  apiProto: ['oRPC + OpenAPI'],
  stateMgmt: ['TanStack Query'],
  frontend: ['TanStack Start + React 19'],
  uiLibrary: ['Base UI + Tailwind 4', 'Motion'],
  formValid: ['Zod'],
  tooling: ['Bun + Oxlint + Oxfmt'],
};

const DEFAULT_AGENT_STACK: Record<string, string[]> = {
  agentScale: ['Personal (Local)'],
  agentType: ['Single Agent'],
  targetIde: ['Cursor'],
  memory: ['SQLite WAL + FTS5'],
  orchestrator: ['Custom Bun/TS'],
  deployment: ['Local Terminal'],
  tools: ['File System Access', 'Terminal/CLI Execution'],
  llmProvider: ['Anthropic (Claude 4)'],
  language: ['TypeScript / Bun'],
  agentTooling: ['Zod (Validation)'],
};

function first(tags: StackTagMap, key: string, fallback: string): string {
  const v = tags?.[key];
  if (Array.isArray(v) && v.length > 0) return v[0];
  return fallback;
}

function hasAiDecide(tags: StackTagMap, key: string): boolean {
  const v = tags?.[key];
  return Array.isArray(v) && v.includes(AI_DECIDE);
}

function ideaSignals(idea: string) {
  const t = (idea || '').toLowerCase();
  return {
    saas: /saas|subscription|multi-tenant|workspace|billing/.test(t),
    mobile: /mobile|ios|android|expo|app store/.test(t),
    realtime: /realtime|live|collaborat|socket|chat|websocket/.test(t),
    ai: /ai|llm|agent|chatbot|rag|embedding|vector/.test(t),
    ecommerce: /shop|cart|payment|stripe|e-?commerce/.test(t),
    landing: /landing|marketing|portfolio|brochure/.test(t),
    enterprise: /enterprise|rbac|compliance|b2b/.test(t),
    edge: /edge|cloudflare|worker|serverless/.test(t),
  };
}

function resolveAppStack(rawTags: StackTagMap, idea: string): Record<string, string[]> {
  const tags: Record<string, string[]> = { ...DEFAULT_APP_STACK };
  for (const [k, v] of Object.entries(rawTags || {})) {
    if (Array.isArray(v) && v.length > 0) tags[k] = v;
  }
  const sig = ideaSignals(idea);

  if (hasAiDecide(tags, 'frontend') || !tags.frontend?.length) {
    if (sig.mobile) tags.frontend = ['Expo (Native)'];
    else if (sig.landing) tags.frontend = ['Astro 5 + Svelte 5'];
    else tags.frontend = ['TanStack Start + React 19'];
  }

  if (hasAiDecide(tags, 'database') || !tags.database?.length) {
    if (sig.edge) tags.database = ['Cloudflare D1', 'Drizzle ORM'];
    else if (sig.saas || sig.enterprise || sig.realtime)
      tags.database = ['PostgreSQL', 'Drizzle ORM'];
    else tags.database = ['SQLite', 'Drizzle ORM'];
  }

  if (hasAiDecide(tags, 'backend') || !tags.backend?.length) {
    const fe = first(tags, 'frontend', '');
    if (/next/i.test(fe)) tags.backend = ['Next.js API Routes'];
    else tags.backend = ['Bun + Hono'];
  }

  if (hasAiDecide(tags, 'apiProto') || !tags.apiProto?.length) {
    tags.apiProto = ['oRPC + OpenAPI'];
  }

  if (hasAiDecide(tags, 'auth') || !tags.auth?.length) {
    tags.auth = sig.enterprise ? ['Better Auth', 'CASL.js (RBAC)'] : ['Better Auth'];
  }

  if (hasAiDecide(tags, 'deployment') || !tags.deployment?.length) {
    if (sig.edge) tags.deployment = ['Cloudflare Pages/Workers'];
    else if (/next/i.test(first(tags, 'frontend', ''))) tags.deployment = ['Vercel'];
    else tags.deployment = ['Docker / Container'];
  }

  if (hasAiDecide(tags, 'stateMgmt') || !tags.stateMgmt?.length) {
    tags.stateMgmt = ['TanStack Query'];
  }

  if (hasAiDecide(tags, 'aiFrame') || !tags.aiFrame?.length) {
    tags.aiFrame = sig.ai ? ['Vercel AI SDK'] : ['Direct API Call'];
  }

  if (hasAiDecide(tags, 'caching') || !tags.caching?.length) {
    tags.caching = sig.realtime ? ['WebSockets (Native)'] : sig.saas ? ['Valkey'] : ['None'];
  }

  return tags;
}

function resolveAgentStack(rawTags: StackTagMap, idea: string): Record<string, string[]> {
  const tags: Record<string, string[]> = { ...DEFAULT_AGENT_STACK };
  for (const [k, v] of Object.entries(rawTags || {})) {
    if (Array.isArray(v) && v.length > 0) tags[k] = v;
  }
  const sig = ideaSignals(idea);

  if (hasAiDecide(tags, 'language') || !tags.language?.length) {
    tags.language = [sig.ai ? 'Python (uv)' : 'TypeScript / Bun'];
  }

  if (hasAiDecide(tags, 'memory') || !tags.memory?.length) {
    tags.memory = sig.ai ? ['ChromaDB'] : ['SQLite WAL + FTS5'];
  }

  if (hasAiDecide(tags, 'orchestrator') || !tags.orchestrator?.length) {
    tags.orchestrator = [sig.ai ? 'Custom Python (uv)' : 'Custom Bun/TS'];
  }

  if (hasAiDecide(tags, 'deployment') || !tags.deployment?.length) {
    tags.deployment = sig.saas ? ['Docker / Container'] : ['Local Terminal'];
  }

  return tags;
}

function buildSummary(mode: string, tags: Record<string, string[]>) {
  if (mode === 'agent') {
    return [
      {
        layer: 'Language',
        choice: first(tags, 'language', 'TypeScript / Bun'),
        reason: 'Agent runtime',
      },
      {
        layer: 'Memory',
        choice: first(tags, 'memory', 'SQLite WAL + FTS5'),
        reason: 'Context retention',
      },
      {
        layer: 'Orchestration',
        choice: first(tags, 'orchestrator', 'Custom Bun/TS'),
        reason: 'Agent loop',
      },
      {
        layer: 'Deployment',
        choice: first(tags, 'deployment', 'Local Terminal'),
        reason: 'Hosting target',
      },
    ];
  }
  return [
    {
      layer: 'Frontend',
      choice: first(tags, 'frontend', 'TanStack Start + React 19'),
      reason: 'UI layer',
    },
    {
      layer: 'API',
      choice: first(tags, 'apiProto', 'oRPC + OpenAPI'),
      reason: 'Typed client-server contract',
    },
    {
      layer: 'Backend',
      choice: first(tags, 'backend', 'Bun + Hono'),
      reason: 'Business logic & SSE',
    },
    {
      layer: 'Database',
      choice: (tags.database || []).slice(0, 2).join(' + ') || 'SQLite + Drizzle ORM',
      reason: 'Data model (synced with schema.md)',
    },
    { layer: 'Auth', choice: first(tags, 'auth', 'Better Auth'), reason: 'Security & sessions' },
    {
      layer: 'Deploy',
      choice: first(tags, 'deployment', 'Docker / Container'),
      reason: 'Commercial launch path',
    },
  ];
}

export function resolveStack(mode = 'app', rawTags: StackTagMap = {}, idea = '') {
  const tags = mode === 'agent' ? resolveAgentStack(rawTags, idea) : resolveAppStack(rawTags, idea);

  return {
    mode,
    tags,
    summary: buildSummary(mode, tags),
    resolvedAt: new Date().toISOString(),
  };
}

export function getFreePreviewStack(idea = '') {
  return resolveStack('app', {}, idea);
}

export const TIER_FILE_LIMITS = {
  free: {
    label: 'Free Preview',
    files: ['agent_handoff', 'agent_index', 'agents_md', 'prd', 'schema_md'],
    description: '5 IDE-openable files — upgrade to Team for full agentic pack',
  },
  team: {
    label: 'Team Pack',
    files: 'all',
    description:
      'Full cross-builder context pack (~30 files), MCP, IR-consistent Drizzle schema + OpenAPI',
  },
};
