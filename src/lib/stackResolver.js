/**
 * Resolves a synergistic, commercial-ready tech stack from user tags + plain-language idea.
 * Fills "Let AI Decide" slots with coherent defaults so DB, API, and UI stay aligned.
 */

const AI_DECIDE = 'Let AI Decide';

const DEFAULT_APP_STACK = {
  scale: ['< 100 users'],
  appType: ['SaaS'],
  money: ['Freemium'],
  targetIde: ['All IDEs'],
  database: ['SQLite', 'Prisma'],
  backend: ['Hono'],
  deployment: ['Render'],
  auth: ['Better Auth'],
  aiFrame: ['Direct API Call'],
  caching: ['None'],
  apiProto: ['REST API'],
  stateMgmt: ['Zustand'],
  frontend: ['React + Vite'],
  uiLibrary: ['Shadcn/UI'],
  formValid: ['Zod'],
  tooling: ['ESLint + Prettier'],
};

const DEFAULT_AGENT_STACK = {
  agentScale: ['Personal (Local)'],
  agentType: ['Single Agent'],
  targetIde: ['Cursor'],
  memory: ['Local File/JSON'],
  orchestrator: ['Custom Python/TS'],
  deployment: ['Local Terminal'],
  tools: ['File System Access', 'Terminal/CLI Execution'],
  llmProvider: ['Anthropic (Claude 3.5)'],
  language: ['TypeScript / Node.js'],
  agentTooling: ['Zod (Validation)'],
};

function first(tags, key, fallback) {
  const v = tags?.[key];
  if (Array.isArray(v) && v.length > 0) return v[0];
  return fallback;
}

function hasAiDecide(tags, key) {
  const v = tags?.[key];
  return Array.isArray(v) && v.includes(AI_DECIDE);
}

function ideaSignals(idea) {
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

function resolveAppStack(rawTags, idea) {
  const tags = { ...DEFAULT_APP_STACK, ...rawTags };
  const sig = ideaSignals(idea);

  if (hasAiDecide(tags, 'frontend') || !tags.frontend?.length) {
    if (sig.mobile) tags.frontend = ['Expo (Native)'];
    else if (sig.realtime && sig.saas) tags.frontend = ['Next.js + TS'];
    else if (sig.landing) tags.frontend = ['React + Vite'];
    else tags.frontend = ['React + Vite'];
  }

  if (hasAiDecide(tags, 'database') || !tags.database?.length) {
    if (sig.edge) tags.database = ['Cloudflare D1', 'SQLite-WASM'];
    else if (sig.saas || sig.enterprise) tags.database = ['PostgreSQL', 'Prisma'];
    else if (sig.realtime) tags.database = ['PostgreSQL', 'Drizzle ORM'];
    else tags.database = ['SQLite', 'Prisma'];
  }

  if (hasAiDecide(tags, 'backend') || !tags.backend?.length) {
    const fe = first(tags, 'frontend', '');
    if (/next/i.test(fe)) tags.backend = ['Next.js API Routes'];
    else if (sig.edge) tags.backend = ['Hono'];
    else tags.backend = ['Hono'];
  }

  if (hasAiDecide(tags, 'apiProto') || !tags.apiProto?.length) {
    tags.apiProto = /next/i.test(first(tags, 'frontend', '')) ? ['tRPC'] : ['REST API'];
  }

  if (hasAiDecide(tags, 'auth') || !tags.auth?.length) {
    tags.auth = sig.enterprise ? ['Better Auth', 'CASL.js (RBAC)'] : ['Better Auth'];
  }

  if (hasAiDecide(tags, 'deployment') || !tags.deployment?.length) {
    if (sig.edge) tags.deployment = ['Cloudflare Pages/Workers'];
    else if (/next/i.test(first(tags, 'frontend', ''))) tags.deployment = ['Vercel'];
    else tags.deployment = ['Render'];
  }

  if (hasAiDecide(tags, 'stateMgmt') || !tags.stateMgmt?.length) {
    tags.stateMgmt = ['Zustand'];
  }

  if (hasAiDecide(tags, 'aiFrame') || !tags.aiFrame?.length) {
    tags.aiFrame = sig.ai ? ['Vercel AI SDK'] : ['Direct API Call'];
  }

  if (hasAiDecide(tags, 'caching') || !tags.caching?.length) {
    tags.caching = sig.realtime ? ['Socket.IO (Realtime)'] : sig.saas ? ['Redis Cache'] : ['None'];
  }

  return tags;
}

function resolveAgentStack(rawTags, idea) {
  const tags = { ...DEFAULT_AGENT_STACK, ...rawTags };
  const sig = ideaSignals(idea);

  if (hasAiDecide(tags, 'language') || !tags.language?.length) {
    tags.language = [sig.ai ? 'Python' : 'TypeScript / Node.js'];
  }

  if (hasAiDecide(tags, 'memory') || !tags.memory?.length) {
    tags.memory = sig.ai ? ['ChromaDB'] : ['Local File/JSON'];
  }

  if (hasAiDecide(tags, 'orchestrator') || !tags.orchestrator?.length) {
    tags.orchestrator = ['Custom Python/TS'];
  }

  if (hasAiDecide(tags, 'deployment') || !tags.deployment?.length) {
    tags.deployment = sig.saas ? ['Docker / Container'] : ['Local Terminal'];
  }

  return tags;
}

function buildSummary(mode, tags) {
  if (mode === 'agent') {
    return [
      { layer: 'Language', choice: first(tags, 'language', 'TypeScript'), reason: 'Agent runtime' },
      { layer: 'Memory', choice: first(tags, 'memory', 'Local JSON'), reason: 'Context retention' },
      { layer: 'Orchestration', choice: first(tags, 'orchestrator', 'Custom'), reason: 'Agent loop' },
      { layer: 'Deployment', choice: first(tags, 'deployment', 'Local'), reason: 'Hosting target' },
    ];
  }
  return [
    { layer: 'Frontend', choice: first(tags, 'frontend', 'React + Vite'), reason: 'UI layer' },
    { layer: 'API', choice: first(tags, 'apiProto', 'REST'), reason: 'Client ↔ server contract' },
    { layer: 'Backend', choice: first(tags, 'backend', 'Hono'), reason: 'Business logic' },
    { layer: 'Database', choice: (tags.database || []).slice(0, 2).join(' + ') || 'SQLite', reason: 'Data model (synced with schema.md)' },
    { layer: 'Auth', choice: first(tags, 'auth', 'Better Auth'), reason: 'Security & sessions' },
    { layer: 'Deploy', choice: first(tags, 'deployment', 'Render'), reason: 'Commercial launch path' },
  ];
}

/**
 * @returns {{ tags: object, summary: Array, mode: string, resolvedAt: string }}
 */
export function resolveStack(mode, rawTags = {}, idea = '') {
  const tags =
    mode === 'agent' ? resolveAgentStack(rawTags, idea) : resolveAppStack(rawTags, idea);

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
    description: 'Full context pack (~25–35 files), harness, MCP, IR-consistent schema + Prisma',
  },
};
