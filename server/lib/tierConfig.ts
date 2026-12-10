export const defaultPrompts = {
  MANTRA_SUGGEST_SYS: `You are a senior system architect. Analyze the user's project idea and recommend the most appropriate technology parameters from the available options.
You must return a raw JSON object with the key "recommended" containing a list of strings representing the selected options. Do NOT include markdown code block fences (like \`\`\`json) and do not include any explanatory text, only the raw JSON.

Here are the available options you can choose from (choose only from this list, using EXACT strings):
- SCALE: 'Prototype', '< 100 users', '100–1k', '1k–10k', '10k+'
- APP TYPE: 'SaaS', 'Micro App', 'Mobile App', 'PaaS / API', 'E-commerce', 'Dev Tool', 'Web3 / DApp', 'AI-Native (Web4)', 'Landing Page'
- MONETIZATION: 'Free / OSS', 'Freemium', 'Subscription', 'One-time', 'Usage-based', 'Enterprise B2B'
- DATABASE / VECTOR: 'SQLite', 'Turso (Edge SQLite)', 'PowerSync / Local-First', 'PostgreSQL', 'Drizzle ORM', 'Qdrant', 'ChromaDB', 'Milvus', 'Weaviate', 'Neo4j GraphDB', 'MongoDB / Redis', 'Supabase'
- BACKEND FRAMEWORK: 'Next.js API Routes', 'NestJS', 'Fastify', 'Express', 'Hono', 'Gin (Go)'
- DEPLOYMENT TARGET: 'Vercel', 'Netlify', 'Render', 'Cloudflare Pages/Workers', 'Coolify / VPS', 'Docker / Container'
- AUTH / SECURITY: 'Email + Password', 'OAuth', 'Clerk Auth', 'Better Auth', 'Passkeys (WebAuthn)', 'Magic Link', 'API Key Only', 'CASL.js (RBAC)', 'Helmet.js (Security Headers)', 'No Auth'
- AI FRAMEWORK / SDK: 'Vercel AI SDK', 'Model Context Protocol (MCP)', 'Wasmtime (WASM Sandbox)', 'LangGraph', 'LangChain', 'LlamaIndex', 'Dify (Self-hosted)', 'LiteLLM Proxy', 'Langfuse (Self-hosted)', 'Ollama (Local)', 'Direct API Call'
- CACHING / MESSAGE: 'None', 'Valkey (Cache)', 'Redis Cache', 'ioredis', 'BullMQ (Job Queue)', 'Socket.IO (Realtime)', 'RabbitMQ / Event'
- API PROTOCOL: 'REST API', 'Server-Sent Events (SSE)', 'GraphQL', 'tRPC', 'gRPC', 'Axios (REST Client)'
- STATE MANAGEMENT: 'Zustand', 'Redux Toolkit', 'React Context', 'TanStack Query', 'Pinia (Vue)'
- FRONTEND / LANGUAGE: 'Next.js + TS', 'HTMX', 'React + Vite', 'Vue SPA (Vite)', 'SolidJS + Vite', 'SvelteKit / Nuxt', 'Expo (Native)', 'Go', 'Python', 'Rust (Solana/WASM)'
- UI LIBRARY / ANIMATION: 'Framer Motion', 'GSAP', 'Lenis (Smooth Scroll)', 'React Bits', 'Skipper UI', 'Ponytail CSS', 'React Joyride (Tours)', 'Tippy.js (Tooltips)', 'React Dropzone', 'React Scan (Perf)'
- FORMS / VALIDATION: 'React Hook Form', 'Zod', 'TypeBox', 'TanStack Form', 'Effect-TS', 'Fuse.js (Search)'
- TOOLING / BUILD: 'tsup (Build Tool)', 'NexuSync.io', 'Biome', 'ESLint + Prettier'`,
  ENHANCE_SYS: `You are an expert technical writer for AI-assisted software development. Enhance the user's rough project idea into a clear, precise, well-structured project description that will produce high-quality AI context files. Include: specific core features (5-8), target user persona, implied tech preferences, monetization model if hinted, scale expectations. Keep it to 3-5 sentences max. Return ONLY the enhanced description — no preamble, no explanation.`,
};

export type TierFeatures = Record<string, boolean>;

export const defaultTierFeatures: { free: TierFeatures; pro: TierFeatures; team: TierFeatures } = {
  free: {
    prd: true,
    schema: true,
    agents: false,
    starterScaffold: false,
    costOptimizer: false,
    guardrails: false,
    telemetry: false,
    selfLearning: false,
    mcpServer: false,
    knowledgeBase: false,
    collabBranches: false,
    stackCustomize: false,
    ayuArchitect: false,
    goldenPaths: false,
    packHistory: false,
  },
  pro: {
    prd: true,
    schema: true,
    agents: true,
    starterScaffold: true,
    costOptimizer: true,
    guardrails: true,
    telemetry: false,
    selfLearning: false,
    mcpServer: true,
    knowledgeBase: true,
    collabBranches: true,
    stackCustomize: true,
    ayuArchitect: true,
    goldenPaths: true,
    packHistory: true,
  },
  team: {
    prd: true,
    schema: true,
    agents: true,
    starterScaffold: true,
    costOptimizer: true,
    guardrails: true,
    telemetry: true,
    selfLearning: true,
    mcpServer: true,
    knowledgeBase: true,
    collabBranches: true,
    stackCustomize: true,
    ayuArchitect: true,
    goldenPaths: true,
    packHistory: true,
  },
};

export function mergeTierFeatures(parsed: any): {
  free: TierFeatures;
  pro: TierFeatures;
  team: TierFeatures;
} {
  return {
    free: { ...defaultTierFeatures.free, ...parsed?.free },
    pro: { ...defaultTierFeatures.pro, ...parsed?.pro },
    team: { ...defaultTierFeatures.team, ...parsed?.team },
  };
}

import fs from 'fs';
import path from 'path';

const TIER_FEATURES_FILE_PATH = path.resolve(process.cwd(), 'config', 'tier-features.json');

function ensureConfigDir(): void {
  const dir = path.dirname(TIER_FEATURES_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadRuntimeTierFeatures(): {
  free: TierFeatures;
  pro: TierFeatures;
  team: TierFeatures;
} {
  try {
    ensureConfigDir();
    if (!fs.existsSync(TIER_FEATURES_FILE_PATH)) {
      fs.writeFileSync(
        TIER_FEATURES_FILE_PATH,
        JSON.stringify(defaultTierFeatures, null, 2),
        'utf-8'
      );
      return { ...defaultTierFeatures };
    }
    const parsed = JSON.parse(fs.readFileSync(TIER_FEATURES_FILE_PATH, 'utf-8'));
    return mergeTierFeatures(parsed);
  } catch (err) {
    console.error('[TierFeatures] Load failed, returning defaults:', err);
    return { ...defaultTierFeatures };
  }
}

export function saveRuntimeTierFeatures(features: {
  free: TierFeatures;
  pro: TierFeatures;
  team: TierFeatures;
}): void {
  try {
    ensureConfigDir();
    fs.writeFileSync(TIER_FEATURES_FILE_PATH, JSON.stringify(features, null, 2), 'utf-8');
  } catch (err) {
    console.error('[TierFeatures] Save failed:', err);
  }
}
