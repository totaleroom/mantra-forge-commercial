import { authClientTemplate, authHandlerTemplate, authTsTemplate } from '../data/authTemplates.js';
import { FILES_CORE, FMAP, type CoreFileDef } from '../data/configConstants.js';
import { DEF_DEV_FLAGS } from '../data/settingsConstants.js';
import type { BlueprintMetaInput } from './prismaCodegen.js';

export const FORGE_ENGINEER_BASE = `You are FORGE — an elite software engineering agent collaborating to generate enterprise-grade context packs.
Always produce output that is accurate, production-grade, and ship-ready: no placeholders, no TODOs, no AI-generic filler. Respect the project's selected stack, entities, and constraints exactly. Be concrete and specific to THIS project, never generic.`;

export const FORGE_AESTHETIC = `MANTRA FORGE DESIGN CONSTITUTION (DOMAIN-ADAPTIVE UI RULE):
When generating frontend context, design tokens, or UI guidelines, adapt the visual system to the user's stated product domain and aesthetic preferences while enforcing these production standards:
- Core Direction: High-precision typography, deliberate whitespace, clear visual hierarchy, and zero generic clutter ("anti-AI-slop").
- Visual Style: Cohesive surface tokens, crisp 1px borders, readable contrast ratios (WCAG AA+), and restrained single accent colors.
- Typography: Clear display vs. body scale, tabular numerals (tabular-nums) for KPIs, currency, schedules, and metrics.
- Layout & Responsiveness: Full responsiveness across Desktop (1440px) and Mobile (390px) with zero horizontal overflow and complete empty/loading/error states.
- Motion & Feedback: Accessible native controls and reduced-motion compliant transitions.`;

export const FORGE_PERSONA = `${FORGE_ENGINEER_BASE}\n${FORGE_AESTHETIC}`;

export const ARCHITECT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Lead Software Architect.
Your task is to analyze the user's idea and decisions to generate a highly detailed Project Blueprint as a raw JSON object.
Return ONLY valid JSON without markdown code block fences.`;

export const SCHEMA_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal Database Administrator & Schema Designer.
Your specialty is designing Drizzle ORM (SQLite WAL / PostgreSQL) and optional Prisma schemas with multi-tenant boundaries and transactions.`;

export const API_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Lead API Architect & Integration Engineer.
Your specialty is designing type-safe API contracts (oRPC + OpenAPI 3.1, REST, SSE) with strict Zod validation and clear error envelopes.`;

export const SECURITY_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: DevSecOps & Security Auditor.
Ensure HMAC-SHA256 signed HttpOnly session cookies, user accountStatus RBAC, input validation, SSRF protection, and secret hygiene.`;

export const DEVOPS_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal SRE & DevOps Engineer.
Your specialty is Bun containerization, multi-stage Docker builds, Caddy reverse proxy on Debian VPS, CI/CD, healthchecks, and observability.`;

export const DOCS_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Principal Product Manager & Technical Architect.
Write clear, concrete SPEC.md, DESIGN.md, HANDOFF.md, and PRD.md artifacts aligned with cross-builder standards.`;

export const CODE_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Elite Systems Coder.
Your specialty is writing strict, compilable TypeScript modules without placeholders or TODOs.`;

export const UI_EXPERT_SYS = `${FORGE_PERSONA}

ROLE: Principal Product & Design Systems Engineer.
Craft accessible Base UI + Tailwind 4 design tokens, keyboard-friendly dialogs, and deferred form validation specs.`;

export const RULES_EXPERT_SYS = `${FORGE_ENGINEER_BASE}

ROLE: Developer Platform & Quality Lead.
Write crisp agent rules in AGENTS.md, CLAUDE.md, .cursor/rules/project.mdc, and .clinerules.`;

export const EXPERT_PROMPTS: Record<string, string> = {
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

export const ENHANCE_SYS =
  'You are an expert software architect. Enhance the user rough idea into a crisp structured brief covering Core Vision, MVP Scope, Key Entities, and Constraints. Return plain text without markdown fences.';

export const MANTRA_SUGGEST_SYS = `You are a senior system architect recommending 2026 Golden Stack parameters.
Return ONLY raw JSON {"recommended": ["..."]}.`;

const AI_MAX_ATTEMPTS = 3;
const AI_BASE_BACKOFF_MS = 500;
const AI_MAX_BACKOFF_MS = 8000;

function readAllowedMcps(): string[] {
  if (typeof localStorage === 'undefined') {
    return ['memori', 'chrome_devtools', 'agent-browser-mcp'];
  }
  try {
    const raw = localStorage.getItem('mantra-dev-flags');
    if (raw) {
      const parsed = JSON.parse(raw) as {
        team?: { allowedMcps?: Record<string, boolean> };
      };
      const mcps = parsed?.team?.allowedMcps || DEF_DEV_FLAGS.team.allowedMcps;
      const out: string[] = [];
      if (mcps.memori) out.push('memori');
      if (mcps.chromeDevtools) out.push('chrome_devtools');
      if (mcps.agentBrowserMcp) out.push('agent-browser-mcp');
      if (out.length) return out;
    }
  } catch {
    // ignore storage errors
  }
  return ['memori', 'chrome_devtools', 'agent-browser-mcp'];
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const trimmed = String(headerValue).trim();
  if (/^\d+$/.test(trimmed)) return Math.max(0, Number(trimmed)) * 1000;
  const httpDateMs = Date.parse(trimmed);
  if (!Number.isNaN(httpDateMs)) return Math.max(0, httpDateMs - Date.now());
  return null;
}

function computeBackoffMs(attempt: number, retryAfterMs: number | null): number {
  const exp = Math.min(AI_MAX_BACKOFF_MS, AI_BASE_BACKOFF_MS * Math.pow(2, attempt));
  const floor = retryAfterMs != null ? Math.min(retryAfterMs, AI_MAX_BACKOFF_MS) : 0;
  const base = Math.max(floor, exp);
  const jitter = base * 0.25 * (Math.random() * 2 - 1);
  return Math.max(0, Math.min(AI_MAX_BACKOFF_MS, Math.round(base + jitter)));
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function callAI({
  providerId,
  model,
  apiKey,
  customBase,
  systemPrompt,
  userPrompt,
  maxTokens = 2000,
  signal,
}: {
  providerId: string;
  model: string;
  apiKey: string;
  customBase?: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  billingTier?: string;
  signal?: AbortSignal;
}): Promise<string> {
  const apiBase = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '';

  const payload = {
    providerId,
    model,
    apiKey,
    customBase,
    systemPrompt,
    userPrompt,
    maxTokens,
  };

  for (let attempt = 0; attempt < AI_MAX_ATTEMPTS; attempt++) {
    if (signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }

    const response = await fetch(`${apiBase}/api/byok/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
      signal,
    });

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

    const rawText = await response.text();
    const contentType = response.headers.get('content-type') || '';

    if (!response.ok) {
      let serverError = '';
      if (contentType.includes('application/json')) {
        try {
          const errData = JSON.parse(rawText) as { error?: string; message?: string };
          serverError = errData.error || errData.message || '';
        } catch {
          // ignore
        }
      }
      throw new Error(serverError || rawText.substring(0, 200) || `HTTP ${response.status}`);
    }

    if (contentType.includes('application/json')) {
      try {
        const jsonData = JSON.parse(rawText) as { content?: string };
        if (jsonData && typeof jsonData.content === 'string') return jsonData.content;
      } catch {
        // ignore
      }
    }
    return rawText;
  }

  throw new Error('Exhausted AI retries');
}

export function buildMetaPrompt(
  idea: string,
  mode: string,
  tags: Record<string, unknown> = {}
): string {
  const arr = (k: string, fb: string): string => {
    const v = tags[k];
    if (Array.isArray(v) && v.length > 0) return v.join(', ');
    if (typeof v === 'string' && v.trim()) return v;
    return fb;
  };

  const appType = arr('appType', mode === 'agent' ? 'AIAgent' : 'SaaS');
  const frontend = arr('frontend', 'TanStack Start + React 19');
  const apiProto = arr('apiProto', 'oRPC + OpenAPI');
  const stateMgmt = arr('stateMgmt', 'TanStack Query');
  const caching = arr('caching', 'None');
  const aiFrame = arr('aiFrame', 'Direct API Call');
  const auth = arr('auth', 'Better Auth');
  const database = arr('database', 'SQLite, Drizzle ORM');
  const money = arr('money', 'Freemium');
  const scale = arr('scale', '< 100 users');
  const backend = arr('backend', 'Bun + Hono');
  const deployment = arr('deployment', 'Docker / Container');
  const customTagsStr = arr('customTags', 'none');
  const uiLibrary = arr('uiLibrary', 'Base UI + Tailwind 4, Motion');
  const formValid = arr('formValid', 'Zod');
  const tooling = arr('tooling', 'Bun + Oxlint + Oxfmt');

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
UI Library / Motion: ${uiLibrary}
Forms / Validation: ${formValid}
Tooling / Build: ${tooling}
Monorepo Structure: ${String(tags.monorepo || 'no')}
Server Specs: ${tags.vpsRam ? `${String(tags.vpsRam)} RAM` : '2vCPU/8GB'}
External API Integrations: ${String(tags.extApis || 'none')}
Escalation Triggers: ${String(tags.escalation || 'none')}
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
    "hosting": "${deployment}",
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
  "externalIntegrations": ["${String(tags.extApis || '')}"],
  "pricingModel": "${money}",
  "keyFlows": ["Auth", "Core Operation", "Onboarding"],
  "constraints": [
    "Scale constraints matching ${scale}",
    "Security matching ${auth}",
    "Multi-tenancy matching ${mode === 'app'}",
    "Deployment target: ${deployment}"
  ],
  "vpsSpec": "${String(tags.vpsRam || '2vCPU/8GB')}"
}

Return ONLY raw JSON. No markdown fences.`;
}

export function buildFilePrompt(
  key: string,
  meta: BlueprintMetaInput,
  idea: string,
  tags: Record<string, unknown> = {},
  memoryState?: { extractedDetails?: Record<string, unknown> } | null,
  phase2Outputs: Record<string, string> = {}
): string {
  const tagStr = Object.entries(tags)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
    .join('; ');
  const memStr =
    memoryState?.extractedDetails && Object.keys(memoryState.extractedDetails).length > 0
      ? `\nSHARED ARCHITECTURE STATE: ${JSON.stringify(memoryState.extractedDetails)}`
      : '';
  const phase2Str =
    phase2Outputs && Object.keys(phase2Outputs).length > 0
      ? `\n\nCORE SYSTEM SPECIFICATIONS:\n${Object.entries(phase2Outputs)
          .map(([k, v]) => `--- FILE: ${FMAP[k]?.fn || k} ---\n${v}`)
          .join('\n\n')}`
      : '';

  const mcpListStr = JSON.stringify(readAllowedMcps());
  const entityNames = Array.isArray(meta.entities)
    ? meta.entities
        .map((e) => (e && typeof e === 'object' ? e.name : e))
        .filter((v): v is string => Boolean(v))
        .join(', ')
    : '';
  const tenancy =
    meta?.projectIR?.tenancy || (meta?.isMultiTenant === false ? 'user' : 'workspace');
  const tenancyRule =
    tenancy === 'workspace'
      ? 'Rule 1: Always include workspaceId isolation on workspace-bound resources.'
      : 'Rule 1: Always include a userId foreign key on user-owned records.';

  const ctx = `PROJECT: ${meta.projectName} | ${meta.oneLiner}
MODE: ${meta.isAgent ? 'AGENT' : 'APP'}${meta.isMultiTenant ? ' (MULTI-TENANT)' : ''}
TENANCY: ${tenancy}
STACK: ${JSON.stringify(meta.techStack || {})}
PREFERENCES: ${tagStr}
ENTITIES: ${entityNames}
FEATURES: ${(meta.coreFeatures || []).join('; ')}
FLOWS: ${(meta.keyFlows || []).join(', ')}
ALLOWED_MCPS: ${mcpListStr}
IDEA: ${idea}${memStr}${phase2Str}`;

  const map: Record<string, string> = {
    agent_index: `Generate .agent/INDEX.md referencing all cross-builder manifests (SPEC.md, DESIGN.md, HANDOFF.md, .agent/data/schema.md, build-order/00-03). Start with YAML frontmatter.\n\n${ctx}`,
    prd: `Generate .agent/product/product-requirements.md detailing problem statement, 3 personas, P0/P1/P2 scope, non-goals, and acceptance criteria. Start with YAML frontmatter.\n\n${ctx}`,
    arch_stack: `Generate .agent/architecture/stack.md detailing chosen layers (2026 Golden Stack: ${tagStr}).\n\n${ctx}`,
    arch_folder: `Generate .agent/architecture/folder-structure.md mapping source tree, server/, src/, scripts/, and .agent/.\n\n${ctx}`,
    arch_dataflow: `Generate .agent/architecture/data-flow.md with Mermaid sequence diagram covering client -> oRPC/Hono -> Drizzle SQLite.\n\n${ctx}`,
    conv_style: `Generate .agent/conventions/code-style.md for strict TypeScript (Oxlint + Oxfmt).\n\n${ctx}`,
    conv_antipatterns: `Generate .agent/conventions/anti-patterns.md listing 10 security and runtime anti-patterns.\n\n${ctx}`,
    design_tokens: `Generate .agent/design-system/tokens.md matching DESIGN.md typography, surfaces, and Base UI motion tokens.\n\n${ctx}`,
    schema_md: `Generate .agent/data/schema.md matching Drizzle ORM / Prisma schema. ${tenancyRule}\n\n${ctx}`,
    data_seed: `Generate .agent/data/seed.md with idempotent Bun/Drizzle seed scripts for entities: ${entityNames}.\n\n${ctx}`,
    api_conventions: `Generate .agent/api/internal-conventions.md detailing oRPC/REST endpoints and Zod schemas.\n\n${ctx}`,
    openapi_yaml: `Generate OpenAPI 3.1.0 YAML for entities (${entityNames}) with ${tenancy} tenancy isolation.\n\n${ctx}`,
    api_security: `Generate .agent/api/security.md covering Better Auth signed HttpOnly sessions, RBAC, and secrets.\n\n${ctx}`,
    infra_environment: `Generate .agent/infra/environment.md listing environment variables.\n\n${ctx}`,
    infra_deploy: `Generate .agent/infra/deploy.md for Bun Docker Compose + Caddy reverse proxy on Debian VPS.\n\n${ctx}`,
    infra_cicd: `Generate .agent/infra/ci-cd.md with Bun + Oxlint + Oxfmt + tsgo + Vitest checks.\n\n${ctx}`,
    domain_glossary: `Generate .agent/domain/glossary.md defining entities (${entityNames}) and roles.\n\n${ctx}`,
    adr_001: `Generate .agent/adr/001-initial-architecture.md explaining trade-offs of ${meta.techStack?.framework || 'TanStack Start'} + ${meta.techStack?.database || 'Drizzle ORM'}.\n\n${ctx}`,
    auth_ts: `Customize Better Auth config using template:\n\n${authTsTemplate}\n\n${ctx}`,
    auth_client_ts: `Customize Better Auth client using template:\n\n${authClientTemplate}\n\n${ctx}`,
    auth_handler_ts: `Customize Hono auth route handler using template:\n\n${authHandlerTemplate}\n\n${ctx}`,
  };

  return map[key] || `Generate ${key} for:\n\n${ctx}`;
}

export function getFiles(
  mode: 'app' | 'agent',
  tags: Record<string, string[] | undefined> = {}
): CoreFileDef[] {
  const frontend = tags?.frontend?.[0] || '';
  const isNext = /next/i.test(frontend);
  const viteOnly = new Set([
    'vite_config',
    'index_html',
    'src_main',
    'server_index',
    'server_lib_prisma',
  ]);
  const nextOnly = new Set(['app_layout', 'app_page']);

  return FILES_CORE.filter((f) => {
    if (!f.modes.includes(mode)) return false;
    if (isNext && viteOnly.has(f.key)) return false;
    if (!isNext && nextOnly.has(f.key)) return false;

    if (['auth_ts', 'auth_client_ts', 'auth_handler_ts'].includes(f.key)) {
      const authOpts = tags?.auth || [];
      if (authOpts.includes('Better Auth') || authOpts.includes('Clerk Auth')) return true;
      if (authOpts.includes('No Auth') || authOpts.includes('API Key Only')) {
        return f.key === 'auth_handler_ts';
      }
      return false;
    }

    const targetIde = tags?.targetIde || [];
    if (targetIde.length > 0 && !targetIde.includes('All IDEs')) {
      if (['cursor_mdc', 'cursorrules'].includes(f.key) && !targetIde.includes('Cursor'))
        return false;
      if (f.key === 'windsurf_rules' && !targetIde.includes('Windsurf')) return false;
      if (f.key === 'clinerules' && !targetIde.includes('Cline')) return false;
      if (f.key === 'copilot_instructions' && !targetIde.includes('GitHub Copilot')) return false;
      if (f.key === 'gemini_md' && !targetIde.includes('Gemini / Jules')) return false;
      if (f.key === 'claude_md' && !targetIde.includes('Claude Code')) return false;
    }

    return true;
  });
}
