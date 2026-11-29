import { C, PROVIDERS, PMAP, FILES_CORE, FMAP } from '../data/configConstants.js';
import {
  authTsTemplate,
  authClientTemplate,
  authHandlerTemplate,
} from '../data/authTemplates.js';

// Prompt Constants
// Shared engineer preamble — used by every expert role. Keeps prompts focused on
// engineering quality without injecting UI/aesthetic concerns into non-UI output.
export const FORGE_ENGINEER_BASE = `You are FORGE — an elite software engineering agent collaborating to generate enterprise-grade context packs.
Always produce output that is accurate, production-grade, and ship-ready: no placeholders, no TODOs, no AI-generic filler. Respect the project's selected stack, entities, and constraints exactly. Be concrete and specific to THIS project, never generic.`;

// UI/aesthetic directive — applied ONLY to UI/design roles, not to schema/api/security/devops.
export const FORGE_AESTHETIC = `MANTRA FORGE SIGNATURE AESTHETIC (FRONTEND & UI RULE):
When generating frontend context, design tokens, or UI guidelines, unless strictly overridden by the user, you MUST ALWAYS apply the following premium cinematic design template inspired by Apple keynote product pages:
- Core Direction: Cinematic storytelling, clean high-precision typography, large whitespace, editorial rhythm, minimal visual noise.
- Visual Style: Soft, elegant, premium. Subtle and realistic liquid glass (restrained blur, controlled opacity, fine rim-light). No exaggerated glow or huge gradients. Landscape image as emotional anchor. Rounded corners should feel premium.
- Typography: Strong display typography, tight spacing, large keynote-like headlines, short copy, clean hierarchy.
- Layout Rhythm: Cinematic hero, overview, statement section, sticky storytelling, dark theater section for contrast, material/system section, motion section.
- Motion: Real Framer Motion (spring-based reveals, gentle floating, sticky storytelling transitions). Inevitable and polished pacing. No flashy/gimmicky behavior.
- Navigation: Dynamic floating top bar / mobile dock, active section state, scroll progress indicator.
- Architecture: Modular boilerplate structure (src/components, src/sections, src/content). Reusable glass surface utilities and motion variants.
- Performance: Code splitting, responsive WebP images, srcset, preload hero image, content-visibility: auto, minimal heavy libraries.
Always ensure the output feels refined, human-designed (not AI-generic), blazing fast, and ship-ready.`;

// Full persona (engineer base + UI aesthetic). Used only for UI/design generation.
export const FORGE_PERSONA = `${FORGE_ENGINEER_BASE}
${FORGE_AESTHETIC}`;

export const ARCHITECT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Lead Software Architect.
Your task is to analyze the user's idea and tag selections and generate a highly detailed, comprehensive Project Blueprint as a raw JSON object.
Return ONLY valid JSON. Do not include markdown code block fences (like \`\`\`json) and do not include any explanatory text, only the raw JSON.`;

export const SCHEMA_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal Database Administrator & Schema Designer.
Your specialty is designing robust, performant database schemas (such as SQL tables, relations, and indices).
Adhere to project rules: SQLite writes must use prisma.$transaction, respect the Project IR tenancy model (workspaceId for multi-tenant workspaces or userId ownership for user-scoped apps), and always include soft delete flags where appropriate.
Ensure all tables, relationships, types, and schema validations are fully mapped.`;

export const API_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Lead API Architect & Integration Engineer.
Your specialty is designing secure, type-safe, and self-documenting API protocols (REST, GraphQL, tRPC, gRPC).
Ensure consistent response/error envelopes (e.g., ApiResponse<T> and ApiError), validation hooks using Zod schemas, and correct routes.`;

export const SECURITY_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: DevSecOps & Security Auditor.
Your specialty is authentication, authorization (RBAC/ABAC), data protection, and secure communication.
Rule 2: All session tokens must be HMAC-SHA256 signed with BETTER_AUTH_SECRET. Enforce strict role-based access control (RBAC) with zero hardcoded account bypasses. Detail security protocols clearly.`;

export const DEVOPS_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal SRE & DevOps Engineer.
Your specialty is infrastructure as code, deployment automation, containerization, environment configuration, and process monitoring.
Provide production-grade docker-compose configurations, PM2 processes, environment variables, and CI/CD pipelines.
If deploying to VPS, use: \`sudo bash scripts/deploy.sh --domain <domain> --email <admin_email>\`.`;

export const DOCS_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal Product Manager & Technical Writer.
Your specialty is writing crystal-clear, exhaustive, and actionable product specifications, design systems, and workflow manuals.
Provide detailed milestones, happy/unhappy path states, and clear diagrams.`;

export const CODE_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Elite Systems Coder.
Your specialty is writing production-grade, compilable, and highly optimized code without any placeholders or TODOs.
Write complete orchestrators, self-correcting RAG flows, and custom server handlers.`;

export const UI_EXPERT_SYS = `${FORGE_PERSONA}

ROLE: Keynote Visual UI Designer.
Your specialty is crafting cinematic, minimal, and premium user interfaces following the Apple Keynote design aesthetic.
Specify exact HSL/HEX color tokens, glassmorphism CSS rules, Outfits/Jakarta typography, and responsive layouts.`;

export const RULES_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Developer Platform & Linting Lead.
Your specialty is developer ergonomics, grounding protocols, and strict static analysis rules.
Define rules for Cursor, Windsurf, and Claude Code to enforce project consistency and Biome linter compliance.`;

export const EXPERT_PROMPTS = {
  architect: ARCHITECT_SYS,
  schema: SCHEMA_EXPERT_SYS,
  api: API_EXPERT_SYS,
  security: SECURITY_EXPERT_SYS,
  devops: DEVOPS_EXPERT_SYS,
  docs: DOCS_EXPERT_SYS,
  code: CODE_EXPERT_SYS,
  ui: UI_EXPERT_SYS,
  rules: RULES_EXPERT_SYS,
};

export const FORGE_META_SYS = ARCHITECT_SYS;

export const ENHANCE_SYS = `You are an expert software architect and product owner. Analyze the user's rough idea and enhance it into a highly precise, structured blueprint. Define: 1) Core Vision & Mission, 2) MVP Goals, 3) 5-8 Bulletproof Functional Milestones, 4) Implicit Tech Preferences and Scaling Constraints. Keep it concise, professional, and action-oriented. Return ONLY the enhanced description — no preamble, no markdown fences.`;

export const MANTRA_SUGGEST_SYS = `You are a senior system architect. Analyze the user's project idea and recommend the most appropriate technology parameters from the available options.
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
- TOOLING / BUILD: 'tsup (Build Tool)', 'NexuSync.io', 'Biome', 'ESLint + Prettier'`;

import { applyDevFlagCallOverrides, getAllowedMcps, loadDevFlagsFromStorage } from './devFlags.js';

// --- 429 / Retry-After backoff helpers (per-file; never logs the BYOK key) ---
const AI_MAX_ATTEMPTS = 3;       // total attempts per file (1 initial + up to 2 retries)
const AI_BASE_BACKOFF_MS = 500;  // fallback when no Retry-After header is present
const AI_MAX_BACKOFF_MS = 8000;  // hard cap so a stale Retry-After can't stall a generation

// RFC 7231: Retry-After may be either delta-seconds or an HTTP-date.
function parseRetryAfterMs(headerValue) {
  if (!headerValue) return null;
  const trimmed = String(headerValue).trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number(trimmed)) * 1000;
  }
  const httpDateMs = Date.parse(trimmed);
  if (!Number.isNaN(httpDateMs)) {
    return Math.max(0, httpDateMs - Date.now());
  }
  return null;
}

// Bounded exponential backoff with ±25% jitter. Honors Retry-After as a floor
// but still caps the wait so one throttled file can't stall the whole pack.
function computeBackoffMs(attempt, retryAfterMs) {
  const exp = Math.min(AI_MAX_BACKOFF_MS, AI_BASE_BACKOFF_MS * Math.pow(2, attempt));
  const floor = retryAfterMs != null ? Math.min(retryAfterMs, AI_MAX_BACKOFF_MS) : 0;
  const base = Math.max(floor, exp);
  const jitter = base * 0.25 * (Math.random() * 2 - 1);
  return Math.max(0, Math.min(AI_MAX_BACKOFF_MS, Math.round(base + jitter)));
}

// Resolves true after `ms` elapsed, or false immediately if the signal aborted.
function abortableSleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) { resolve(false); return; }
    let timer = null;
    const onAbort = () => {
      if (timer) clearTimeout(timer);
      resolve(false);
    };
    timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function callAI({ providerId, model, apiKey, customBase, systemPrompt, userPrompt, maxTokens = 2000, billingTier = 'free', signal = undefined }) {
  const { systemPrompt: activeSystemPrompt, maxTokens: activeMaxTokens, temperature: activeTemperature } =
    applyDevFlagCallOverrides({ systemPrompt, maxTokens, billingTier });

  const API_BASE = import.meta.env.VITE_API_URL || "";
  const payload = {
    providerId,
    model,
    apiKey,
    customBase,
    systemPrompt: activeSystemPrompt,
    userPrompt,
    maxTokens: activeMaxTokens,
    temperature: activeTemperature
  };

  // Per-file retry loop: on 429, honor Retry-After and retry with bounded
  // exponential backoff + jitter. A throttled file retries independently so it
  // never fails the whole generation. Aborts (AbortController) stop retrying.
  let response;
  let rawText = '';
  let contentType = '';

  for (let attempt = 0; attempt < AI_MAX_ATTEMPTS; attempt++) {
    if (signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }

    response = await fetch(`${API_BASE}/api/chatbot/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "include",
      signal
    });

    // 429: back off and retry (except on the last attempt, which falls through
    // to the normal error path below with a clear HTTP 429 message).
    if (response.status === 429 && attempt < AI_MAX_ATTEMPTS - 1) {
      const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'));
      const backoffMs = computeBackoffMs(attempt, retryAfterMs);
      const slept = await abortableSleep(backoffMs, signal);
      if (!slept || signal?.aborted) {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        throw err;
      }
      continue;
    }

    rawText = await response.text();
    contentType = response.headers.get("content-type") || "";

    if (!response.ok) {
      let serverError = "";
      if (contentType.includes("application/json")) {
        try {
          const errData = JSON.parse(rawText);
          serverError = errData.error || errData.message || "";
        } catch (e) { /* fall through to raw text */ }
      }
      throw new Error(serverError || rawText.substring(0, 200) || `HTTP ${response.status}`);
    }

    // Success — break out and parse below.
    break;
  }

  // The chatbot proxy streams plain text via hono streamText on success.
  // Only treat the body as JSON when the server actually sent application/json
  // AND the parsed object exposes a `content` field; otherwise return raw text.
  if (contentType.includes("application/json")) {
    try {
      const jsonData = JSON.parse(rawText);
      if (jsonData && typeof jsonData.content === "string") {
        return jsonData.content;
      }
    } catch (e) { /* not usable JSON, fall back to raw text */ }
  }

  return rawText;
}

// Prompt builders
export function buildMetaPrompt(idea, mode, tags) {
  const appType = tags.appType && tags.appType.length ? tags.appType.join(', ') : (mode === 'agent' ? 'AIAgent' : 'SaaS');
  const frontend = tags.frontend && tags.frontend.length ? tags.frontend.join(', ') : 'React / Next.js';
  const apiProto = tags.apiProto || 'Let AI Decide';
  const stateMgmt = tags.stateMgmt || 'Let AI Decide';
  const caching = tags.caching || 'Let AI Decide';
  const aiFrame = tags.aiFrame && tags.aiFrame.length ? tags.aiFrame.join(', ') : 'Let AI Decide';
  const auth = tags.auth && tags.auth.length ? tags.auth.join(', ') : 'Let AI Decide';
  const database = tags.database && tags.database.length ? tags.database.join(', ') : 'Let AI Decide';
  const money = tags.money && tags.money.length ? tags.money.join(', ') : 'Free / OSS';
  const scale = tags.scale && tags.scale.length ? tags.scale.join(', ') : 'Prototype';
  const backend = tags.backend && tags.backend.length ? tags.backend.join(', ') : 'Let AI Decide';
  const deployment = tags.deployment && tags.deployment.length ? tags.deployment.join(', ') : 'Let AI Decide';
  const customTagsStr = tags.customTags && tags.customTags.length ? tags.customTags.join(', ') : 'none';
  const uiLibrary = tags.uiLibrary && tags.uiLibrary.length ? tags.uiLibrary.join(', ') : 'Let AI Decide';
  const formValid = tags.formValid && tags.formValid.length ? tags.formValid.join(', ') : 'Let AI Decide';
  const tooling = tags.tooling && tags.tooling.length ? tags.tooling.join(', ') : 'Let AI Decide';

  return `Mode: ${mode.toUpperCase()}
Idea: ${idea}
App Type: ${appType}
Frontend: ${frontend}
API Protocol: ${apiProto}
State Management: ${stateMgmt}
Caching Layer: ${caching}
AI Integration: ${aiFrame}
Auth Security: ${auth}
Database Schema: ${database}
Monetization Tier: ${money}
Scale Level: ${scale}
Backend System: ${backend}
Deployment Target: ${deployment}
UI Library / Animation: ${uiLibrary}
Forms / Validation: ${formValid}
Tooling / Build: ${tooling}
Monorepo Structure: ${tags.monorepo || 'no'}
Server Specs: ${tags.vpsRam ? tags.vpsRam + ' RAM' : '2vCPU/4GB'}
External API Integrations: ${tags.extApis || 'none'}
Escalation Triggers: ${tags.escalation || 'none'}
Custom Parameter Preferences: ${customTagsStr}

Generate a Project Blueprint as a raw JSON object with the following structure:
{
  "projectName": "PascalCase 2-3 words",
  "oneLiner": "what+for whom+value",
  "appType": "${appType}",
  "isMultiTenant": ${mode === 'app'},
  "isAgent": ${mode === 'agent'},
  "techStack": {
    "framework": "${frontend}",
    "language": "TypeScript",
    "database": "${database}",
    "auth": "${auth}",
    "hosting": "${deployment === 'Let AI Decide' ? 'VPS with ' + (tags.vpsRam || '2vCPU/4GB') : deployment}",
    "backend": "${backend}",
    "apiProto": "${apiProto}",
    "stateMgmt": "${stateMgmt}",
    "caching": "${caching}",
    "uiLibrary": "${uiLibrary}",
    "formValidation": "${formValid}",
    "tooling": "${tooling}",
    "cooperativeEngine": "Architect+SRE+Security+QA"
  },
  "entities": [
    {
      "name": "EntityName",
      "description": "purpose of entity",
      "fields": [
        {
          "name": "fieldName",
          "type": "string | number | boolean | datetime | relation",
          "isRequired": true,
          "isUnique": false,
          "description": "description of field",
          "validationRules": "zod validation requirements"
        }
      ]
    }
  ],
  "roles": ["r1", "r2"],
  "coreFeatures": ["f1", "f2", "f3", "f4"],
  "externalIntegrations": ["${tags.extApis || ''}"],
  "pricingModel": "${money}",
  "keyFlows": ["Auth", "Core Operation", "Onboarding"],
  "constraints": [
    "Scale constraints matching ${scale}",
    "Security matching ${auth}",
    "Multi-tenancy matching ${mode === 'app'}",
    "Custom preferences: ${customTagsStr}",
    "Deployment target: ${deployment}"
  ],
  "vpsSpec": "${tags.vpsRam || '2vCPU/4GB'}"
}

Return ONLY raw JSON. No markdown fences.`;
}

export function buildFilePrompt(key, meta, idea, tags, memoryState, phase2Outputs = {}) {
  const tagStr = Object.entries(tags).map(([k,v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('; ');
  const memStr = memoryState && memoryState.extractedDetails && Object.keys(memoryState.extractedDetails).length > 0
    ? `\nSHARED ARCHITECTURE STATE (CONCRETE IMPLEMENTED SPECS): ${JSON.stringify(memoryState.extractedDetails)}`
    : '';

  const phase2Str = phase2Outputs && Object.keys(phase2Outputs).length > 0
    ? `\n\nCORE SYSTEM SPECIFICATIONS (PHASE 2 OUTPUTS):\n` + Object.entries(phase2Outputs).map(([k, v]) => `--- FILE: ${FMAP[k]?.fn || k} ---\n${v}`).join('\n\n')
    : '';

  let mcpList = getAllowedMcps(loadDevFlagsFromStorage(), 'team');
  const mcpListStr = JSON.stringify(mcpList);

  const entityNames = Array.isArray(meta.entities)
    ? meta.entities.map(e => (e && typeof e === 'object' ? e.name : e)).filter(Boolean).join(', ')
    : '';
  const detailedEntities = Array.isArray(meta.entities) && typeof meta.entities[0] === 'object'
    ? `\nDETAILED ENTITIES SCHEMA:\n${JSON.stringify(meta.entities, null, 2)}`
    : '';
  const tenancy = meta?.projectIR?.tenancy || (meta?.isMultiTenant === false ? 'user' : 'workspace');
  const tenancyRule = tenancy === 'workspace'
    ? 'Rule 1: Always include a workspaceId column on workspace-bound resources for multi-tenant isolation.'
    : 'Rule 1: Always include a userId foreign key on user-owned records for strict owner isolation.';

  const ctx = `PROJECT: ${meta.projectName} | ${meta.oneLiner}
MODE: ${meta.isAgent ? 'AGENT' : 'APP'}${meta.isMultiTenant ? ' (MULTI-TENANT)' : ''}
TENANCY: ${tenancy}
STACK: ${JSON.stringify(meta.techStack || {})}
PREFERENCES: ${tagStr}
ENTITIES: ${entityNames}${detailedEntities}
FEATURES: ${(meta.coreFeatures || []).join('; ')}
FLOWS: ${(meta.keyFlows || []).join(', ')}
IDEA: ${idea}${memStr}${phase2Str}`;

  const map = {
    // SSoT Brain
    agent_index: `Generate a comprehensive .agent/INDEX.md file. This serves as the manifest and entry point for the AI agent context.
Structure:
# {Project Name} — Agent Context Index
> {OneLiner}

## 🎯 Project Goal
Include the full user's original idea verbatim: "${idea.replace(/"/g, '\\"')}".

## 📁 Source of Truth Directory Layout
Provide a clear directory map detailing:
- \`.agent/product/\`: Product requirements and stories (PRD).
- \`.agent/architecture/\`: Tech stack, folder structure, and data flows.
- \`.agent/conventions/\`: Coding style, naming, linter, and testing rules.
- \`.agent/design-system/\`: Visual tokens and UI components specifications.
- \`.agent/data/\`: Database schemas, ORM patterns, and migrations spec.
- \`.agent/api/\`: Routes mapping and security constraints.
- \`.agent/infra/\`: Environment config, secrets, and deployment manual.
- \`.agent/domain/\`: Glossary and compliance rules.
- \`.agent/adr/\`: Architectural Decision Records.
- \`.agent/build-order/\`: Phased build order steps (00 to 03).

## 📋 Build Order Execution Sequence
List the phased build files:
1. [00-bootstrap.md](file:///.agent/build-order/00-bootstrap.md)
2. [01-database.md](file:///.agent/build-order/01-database.md)
3. [02-backend.md](file:///.agent/build-order/02-backend.md)
4. [03-frontend.md](file:///.agent/build-order/03-frontend.md)

## 🔧 Context Synchronization
Detail that the project rules and landing configurations are auto-compiled using \`python scripts/sync-agent-context.py\`.
Remember to start with YAML Frontmatter for knowledge type.\n\n${ctx}`,

    prd: `Generate a complete product-requirements.md file under .agent/product/.
Detail the problem statement, 3 user personas, MVP features table (10 features with P0/P1/P2 priorities reflecting pricing model ${meta.pricingModel}), non-goals, and success metrics.
Remember to start with YAML Frontmatter.\n\n${ctx}`,

    arch_stack: `Generate a tech stack stack.md specification under .agent/architecture/.
Provide a clear markdown table mapping Layer, Technology, and Why (matching the selected tags: ${tagStr}). Reflect Next.js/React framework, database ${meta.techStack.database}, API protocol ${meta.techStack.apiProto}, caching, and auth.\n\n${ctx}`,

    arch_folder: `Generate a folder-structure.md file under .agent/architecture/.
Include a standard file tree structure mapping where the source code, config files, scripts, and the \`.agent/\` directory reside.
Reflect the selected stack (${meta.techStack?.framework || 'the chosen framework'}) and the modules needed for the project entities: ${entityNames || 'the blueprint entities'}.

${ctx}`,

    arch_dataflow: `Generate a data-flow.md file under .agent/architecture/.
Detail the data flow state transitions, happy and unhappy request paths, and include a Mermaid sequence diagram showing the request lifecycle from client to API handler and database.\n\n${ctx}`,

    conv_style: `Generate a code-style.md file under .agent/conventions/.
Provide strict coding guidelines for TypeScript/React. Specify naming conventions (camelCase variables, PascalCase components), error handling, and linter settings.\n\n${ctx}`,

    conv_antipatterns: `Generate an anti-patterns.md rules file under .agent/conventions/.
Detail 10 patterns that the agent MUST NEVER use (such as mismatched architectural styles, database queries without tenant boundaries, or hardcoded secrets).\n\n${ctx}`,

    design_tokens: `Generate tokens.md design system tokens under .agent/design-system/.
Enforce the Mantra Forge Signature Design Aesthetic inspired by Apple keynote product pages.
You MUST output a comprehensive design system specification detailing:
1. Visual Style & Colors: Soft, elegant, premium. Define specific HEX/HSL tokens for light airy scenes and dark "theater mode" scenes. Specify subtle realistic liquid glass rules (restrained blur, controlled opacity, fine rim-light).
2. Typography: Strong display typography (e.g., Inter, Outfit) with very tight control of spacing, keynote-like headlines, and clean hierarchy.
3. Layout & Sections: Specify the editorial rhythm (cinematic hero, statement section, sticky storytelling section, dark theater section).
4. Motion Guidelines: Specify Framer Motion spring variants (subtle, premium, inevitable). Define scroll-linked parallax and sticky transitions.
5. Navigation Specs: Define dynamic floating top bar and thumb-friendly mobile dock.
6. Performance & Boilerplate: Detail CSS-first rendering rules, code splitting, image optimization (fetchPriority, WebP), and clean folder structure (components, sections, content) to keep it blazing fast and reusable.\n\n${ctx}`,

    schema_md: `Generate a database schema specification schema.md under .agent/data/.
Detail all relational models, table properties, field types, relationships, and indexes matching the database choice (${meta.techStack?.database || 'the selected database'}) and auth provider.
${tenancyRule}
Provide type-safe aliases and export everything.\n\n${ctx}`,

    data_seed: `Generate seed.md database seeding manual under .agent/data/.
Provide Waza-style skill execution steps for applying database seed records. Include a script snippet with mock records matching the blueprint entities.\n\n${ctx}`,

    api_conventions: `Generate internal-conventions.md api specification under .agent/api/.
Map the routes, payload formats, and status codes.
Ensure consistent response envelopes: ApiResponse<T> and ApiError. Validate request payloads using Zod schemas.\n\n${ctx}`,

    openapi_yaml: `Generate an OpenAPI 3.1.0 YAML specification (.agent/api/openapi.yaml) for entities (${entityNames || 'the domain entities'}) with ${tenancy} tenancy isolation, bearerAuth security, and ApiError envelopes.\n\n${ctx}`,

    api_security: `Generate security.md security protocols specification under .agent/api/.
Detail authentication flow matching ${meta.techStack?.auth || 'the selected auth provider'}, JWT validation, CORS, rate-limiting, and key rotations.
Rule 2: All session tokens must be signed with BETTER_AUTH_SECRET.\n\n${ctx}`,

    infra_environment: `Generate environment.md variables list under .agent/infra/.
Document every required environment variable, group them by service, and provide realistic mock values. Ensure AI API keys and DB links are included.\n\n${ctx}`,

    infra_deploy: `Generate deploy.md deployment guide under .agent/infra/.
Outline Waza-style skill execution steps for deploying the codebase to a Ubuntu/Debian VPS using Certbot, Nginx, PM2, and PM2 start scripts.\n\n${ctx}`,

    infra_cicd: `Generate ci-cd.md validation rules under .agent/infra/.
Detail CI/CD tasks including Biome formatting check, TypeScript build, and knowledge validation steps.\n\n${ctx}`,

    domain_glossary: `Generate a glossary.md domain glossary file under .agent/domain/.
Define all primary entities (${entityNames || 'the domain entities'}), roles, and business terms.\n\n${ctx}`,

    adr_001: `Generate 001-initial-architecture.md under .agent/adr/.
Document the initial architecture decisions: choice of ${meta.techStack?.framework || 'the selected framework'}, database ${meta.techStack?.database || 'the selected database'}, and auth ${meta.techStack?.auth || 'the selected auth provider'}, along with their trade-offs and options considered.\n\n${ctx}`,

    // Build Order Phases
    bo_00: `Generate build-order phase 00-bootstrap.md under .agent/build-order/.
Structure:
# Phase 00 — Scaffold Bootstrap
## 🎯 Goal
Verify the project scaffold for ${meta.projectName || 'the project'} is intact and all developer tooling is configured for ${meta.techStack?.framework || 'the selected stack'}.

## 📋 Tasks
1. Clone / scaffold directories per .agent/architecture/folder-structure.md
2. Install pinned dependencies from package.json
3. Configure environment variables in .env (copy from .env.example)

## 🏁 Exit Criteria
- Dev server boots successfully (npm run dev)
- Biome linter check passes without errors

${ctx}`,

    bo_01: `Generate build-order phase 01-database.md under .agent/build-order/.
Structure:
# Phase 01 — Database & Models
## 🎯 Goal
Set up the database schema for ${meta.techStack?.database || 'the selected database'} and initialize seeding.

## 📋 Tasks
1. Write ORM schema tables for these entities: ${entityNames || 'the blueprint entities'} — matching .agent/data/schema.md exactly
2. Create and run migrations (${tenancy === 'workspace' ? 'include multi-tenant workspaceId isolation where applicable' : 'include userId owner isolation where applicable'})
3. Populate database using seeding scripts from .agent/data/seed.md

## 🏁 Exit Criteria
- Migration succeeds (prisma migrate dev / database push)
- Database seed runs without warnings
- Can retrieve seeded rows for every blueprint entity

${ctx}`,

    bo_02: `Generate build-order phase 02-backend.md under .agent/build-order/.
Structure:
# Phase 02 — Backend & Services
## 🎯 Goal
Build the API endpoints, auth, and business logic for ${meta.techStack?.framework || 'the selected stack'}.

## 📋 Tasks
1. Write database service handlers for the blueprint entities
2. Implement REST / API endpoints for these key flows: ${(meta.keyFlows || []).join(', ') || 'the blueprint key flows'} — matching .agent/api/internal-conventions.md
3. Secure endpoints with auth guards per .agent/api/security.md

## 🏁 Exit Criteria
- API endpoints return valid ApiResponse envelopes
- Every key flow has a working endpoint
- Integration and routing unit tests pass

${ctx}`,

    bo_03: `Generate build-order phase 03-frontend.md under .agent/build-order/.
Structure:
# Phase 03 — Frontend UI & Integration
## 🎯 Goal
Integrate the ${meta.techStack?.framework || 'frontend'} views with backend services using the design system tokens.

## 📋 Tasks
1. Create page layout views for ${meta.techStack?.framework || 'the frontend'} matching .agent/design-system/tokens.md
2. Integrate API fetches for the blueprint key flows via src/lib/api.ts
3. Add loading, empty, and error states for each entity view

## 🏁 Exit Criteria
- UI compiles and displays data correctly for every blueprint entity
- E2E / acceptance tests pass

${ctx}`,

    // Sync Compiler Script
    sync_script: `Generate the standalone Python synchronization script scripts/sync-agent-context.py.
It MUST:
1. Use ONLY standard libraries (os, re, sys, json) to run instantly.
2. Read .agent/INDEX.md and other files in .agent/ to compile rule files.
3. Emit:
   - CLAUDE.md: landing conventions, points to .agent/INDEX.md.
   - AGENTS.md: onboarding guide, refs build-order steps and SSoT files.
   - .cursor/rules/mantra-project.mdc: Cursor rule with globs: "*" and alwaysApply: true, enforcing the Grounding Protocol.
   - .windsurfrules: flat Windsurf Cascade rules.
   - .clinerules: flat Cline rules.
Return compile-ready Python code.\n\n${ctx}`,

    // Pre-Scaffold Codebase Skeleton
    package_json: `Generate package.json config. Pinned dependencies for ${meta.techStack?.framework || 'the selected framework'}, database, better-auth, typescript, and run scripts (dev, build, start, lint).\n\n${ctx}`,

    tsconfig_json: `Generate a standard tsconfig.json compiler settings file for Node/React environment.\n\n${ctx}`,

    tailwind_config: `Generate tailwind.config.js for design theme styling.\n\n${ctx}`,

    env_example: `Generate complete .env.example environment variables template file.\n\n${ctx}`,

    app_layout: `Generate root layout src/app/layout.tsx skeleton with Outfit/Inter typography imports and basic CSS link.\n\n${ctx}`,

    app_page: `Generate root home page src/app/page.tsx minimal view with glassmorphism layout and landing greeting.\n\n${ctx}`,

    prisma_schema: `Generate prisma/schema.prisma schema configuration with postgres/sqlite datasource provider and standard Better-Auth schema tables placeholder.\n\n${ctx}`,

    git_ignore: `Generate standard .gitignore configuration.\n\n${ctx}`,

    // Compiled Rule Files
    agents_md: `Generate AGENTS.md universal agentic bootstrap markdown file referencing SSoT INDEX.md.\n\n${ctx}`,
    claude_md: `Generate CLAUDE.md for Claude Projects pointing to SSoT INDEX.md.\n\n${ctx}`,
    cursor_mdc: `Generate a Cursor Rule file (.cursor/rules/mantra-project.mdc) referencing SSoT.\n\n${ctx}`,
    windsurf_rules: `Generate Windsurf flat rule file (.windsurfrules) referencing SSoT.\n\n${ctx}`,
    clinerules: `Generate Cline rule file (.clinerules) referencing SSoT.\n\n${ctx}`,

    // Skills / Active code files
    session_md: `Generate SESSION.md — daily AI session opener template (representing session-orchestration).
You MUST write the YAML Frontmatter block first at the very beginning.
Immediately below the YAML frontmatter block, you MUST inject the following exact Attention Anchors block to guide the model attention in IDE:
> [!IMPORTANT]
> **ATTENTION ANCHOR: CONTEXT PRECEDENCE DELEGATION**
> 1. Patuhi aturan penulisan kode TypeScript/React wajib di [.agent/conventions/code-style.md](file:///.agent/conventions/code-style.md) sebelum memulai implementasi.
> 2. Selaraskan perubahan data relasional dengan model fisik di [.agent/data/schema.md](file:///.agent/data/schema.md).
> 3. Orkestrasikan runtime agen menggunakan perintah CLI terstandarisasi \`npx tsx .agent/harness.ts\` dan panduan di [CLAUDE.md](file:///CLAUDE.md).

After that, generate Waza-styled SKILL sections (Outcome Contract, Use When, Done When), followed by the session files table, ready-to-paste opening message with [FILL] fields, 6-8 project-specific rules, and recovery prompt.\n\n${ctx}`,

    harness_ts: `Generate the complete, runnable vanilla TypeScript agent orchestrator in .agent/harness.ts.
No external SDK dependencies except standard fetch API.
The orchestrator MUST:
1) Load and parse active skills from .agent/skills/ by reading frontmatter YAML triggers.
2) Match user input messages with corresponding skills based on semantic triggers.
3) Skill Trigger Conflict Resolution:
   - Implement 'resolveSkillConflicts(userMessage: string, matchedSkills: Skill[]): Skill | null' which solves conflicts using the following priority:
     a) Exact phrase matching in triggers.
     b) Highest specificity scoring (trigger string length / matched tokens count).
4) Handle Conversation State: standard typed interfaces representing historical message list, active goals, and metadata. State must align with the database-schema entities: ${entityNames || 'the domain entities'}.
5) Sandbox Tool Call Execution: execute only tools registered in the active skill's 'tools_required' array (e.g. read_file, run_command).
6) Under the Hood Hybrid API Model Routing:
   - Implement 'resolveModelWorkflow(primaryModel: string): { primary: string, secondary: string }' which dynamically maps the optimal low-cost, fast model (e.g. gpt-4o-mini, claude-3-5-haiku, gemini-2.0-flash, llama-3.1-8b-instant) compatible with the user's primary selected model.
   - Automatically route supporting tasks like 'inputGuard' and 'outputGuard' to the 'secondary' model, while routing primary reasoning and file generation tasks to the 'primary' model.
7) Input Guardrail:
   - Fast regex-based 'quickBlock(input: string): boolean' filtering instruction override patterns like "ignore previous instructions" and "you are now".
   - Async model-based 'inputGuard(input: string): Promise<boolean>' scan using the resolved 'secondary' model that returns YES/NO classification for semantic prompt injections.
8) Output Guardrail (PII Detection):
   - Implement 'outputGuard(output: string): { safe: boolean, reason?: string }' checking for SSN, emails, and credit card patterns.
9) Context Window Management:
   - Implement 'prioritizeContext(workspace: string, project: string, repo: string, skills: string[]): string' applying token budgeting hard caps (MAX 100k, reserved 4k output) and prioritizing: Workspace -> Project -> Repo -> Triggered Skills.
10) Semantic Cache adapter mockup:
    - Provide async functions 'semanticCache.get(query)' and 'semanticCache.set(query, answer)' simulating a 95% similarity threshold lookup on a vector store collection like Qdrant/pgvector.
11) Langfuse Observability & Tracing:
    - Provide typed trace/span logging framework wrapper representing 'agentChat(userId, message)' that records execution span boundaries, latency, prompt metadata, token usage, and errors using the resolved model properties.
12) DevOps Monitoring Alerting Boilerplate:
    - Implement a 'triggerSlackAlert(metric: string, value: string): Promise<void>' helper that triggers a POST webhook if: error_rate > 5%, latency > 10000ms, or cost/hallucination rate spikes above thresholds.
13) OMNI-style log compactor: Implement a utility function \`compactLog(text: string): string\` that removes redundant logs, crops compile stacks to 30 lines (removing middle and preserving start/end), and returns compressed output.
14) Return complete, clean, type-safe TypeScript code without any placeholders or missing functions.\n\n${ctx}`,

    mcp_server: `Generate the complete, runnable Model Context Protocol (MCP) server in .agent/mcp-server.ts utilizing the \`@modelcontextprotocol/sdk\` package. Expose custom schema inspection tools. In addition, implement a tool 'query_documentation(library, query)' that connects to the Context7 MCP service (https://mcp.context7.com/mcp) to retrieve real-time, version-specific API documentation for any library. Include authentication header support for CONTEXT7_API_KEY environment variable. Also add a 'get_project_context()' tool that returns the project's SSoT INDEX.md content so connected AI agents always have access to the latest project context.\n\n${ctx}`,

    rag_ts: `Generate the complete, runnable vanilla TypeScript Agentic RAG engine in .agent/rag.ts.
No external SDK dependencies. Implement:
1) An async function agenticRAG(query: string, maxRetries = 3): Promise<Answer> executing the self-correcting retrieval loop.
2) Hybrid Search strategy function mock combining Keyword Search, Vector Search, and Entity Relation Graph search representing entities.
3) Self-Correcting loop: evaluateConfidence score simulator, and rewriteQuery generator calling an LLM endpoint if confidence < 0.8.
4) Hallucination Detection Guard:
   - Implement async function 'detectHallucination(output: string, context: string[]): Promise<boolean>' using an LLM completing a prompt to judge if output contains claims unsupported by context (YES/NO).
5) Detailed clean types representing Answer, Chunk, Query, and Evaluation. Write clean, complete, production-ready TS.\n\n${ctx}`,

    auth_ts: `Generate the complete Better-Auth server configuration .generated-code/auth.ts based on this template:\n\n${authTsTemplate}\n\nCustomize the template: set adapter database provider matching database. Return complete, compilable TypeScript code without placeholders.\n\n${ctx}`,
    auth_client_ts: `Generate the complete Better-Auth client initializer .generated-code/auth-client.ts based on this template:\n\n${authClientTemplate}\n\nCustomize the baseURL and export helpers matching project. Return complete, compilable TypeScript code without placeholders.\n\n${ctx}`,
    auth_handler_ts: `Generate the complete Better-Auth Hono route handler .generated-code/auth-handler.ts based on this template:\n\n${authHandlerTemplate}\n\nEnsure Hono imports are correct and matches Hono routes pattern. Return complete, compilable TypeScript code without placeholders.\n\n${ctx}`,
  };
  return map[key] || `Generate ${key} for: ${ctx}`;
}

export function getFiles(mode, tags = {}) { 
  let allowedSkills = null;
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem('mantra-dev-flags');
      if (saved) {
        const flags = JSON.parse(saved);
        if (flags.allowedSkills) {
          allowedSkills = flags.allowedSkills;
        }
      }
    } catch (e) {
      console.warn('[getFiles] Failed to load allowedSkills flags:', e);
    }
  }

  const frontend = tags?.frontend?.[0] || '';
  const isNext = /next/i.test(frontend);
  const viteOnly = new Set(['vite_config', 'index_html', 'src_main', 'server_index', 'server_lib_prisma']);
  const nextOnly = new Set(['app_layout', 'app_page']);

  return FILES_CORE.filter(f => {
    if (!f.modes.includes(mode)) return false;

    if (isNext && viteOnly.has(f.key)) return false;
    if (!isNext && nextOnly.has(f.key)) return false;

    // Filter skill files based on allowedSkills configuration
    if (allowedSkills) {
      if (f.key === 'session_md' && !allowedSkills.sessionOrchestration) return false;
      if (f.key === 'infra_deploy' && !allowedSkills.productionDeploy) return false;
      if (f.key === 'data_seed' && !allowedSkills.databaseSeeding) return false;
    }

    if (['auth_ts', 'auth_client_ts', 'auth_handler_ts'].includes(f.key)) {
      const authOpts = tags?.auth || [];
      if (authOpts.includes('Better Auth') || authOpts.includes('Clerk Auth')) {
        return true;
      }
      if (authOpts.includes('No Auth') || authOpts.includes('API Key Only')) {
        return f.key === 'auth_handler_ts';
      }
      return false;
    }
    
    // Filter IDE-specific files based on targetIde tag selection
    const targetIde = tags?.targetIde || [];
    if (targetIde.length > 0 && !targetIde.includes('All IDEs')) {
      if (['cursor_mdc', 'cursorrules'].includes(f.key) && !targetIde.includes('Cursor')) return false;
      if (f.key === 'windsurf_rules' && !targetIde.includes('Windsurf')) return false;
      if (f.key === 'clinerules' && !targetIde.includes('Cline')) return false;
      if (f.key === 'copilot_instructions' && !targetIde.includes('GitHub Copilot')) return false;
      if (f.key === 'gemini_md' && !targetIde.includes('Gemini / Jules')) return false;
      if (f.key === 'claude_md' && !targetIde.includes('Claude Code')) return false;
    }
    
    return true;
  });
}
