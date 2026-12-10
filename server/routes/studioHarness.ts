import { Hono, type Context } from 'hono';
import { streamSSE } from 'hono/streaming';
import { callServerLLM } from '../lib/serverLlm.js';
import { auth } from '../auth.js';
import { saveActivePackForUser } from '../lib/activePackStore.js';
import {
  extractJsonObject,
  parseStrictJsonWithRepair,
  runAgenticGrillMe,
  runAgenticStackAndPrd,
  type ByokPayload,
  type TraceEmitter,
  type VerboseTraceEvent,
} from '../lib/agenticReasoningEngine.js';
import {
  FORGE_META_SYS,
  EXPERT_PROMPTS,
  FORGE_ENGINEER_BASE,
  buildMetaPrompt,
  buildFilePrompt,
} from '../../src/lib/forgeEngine.js';
import { buildProjectIR, pluralizeKebab } from '../../src/lib/projectIR.js';
import { buildScaffoldBatch, getScaffoldFilePath } from '../../src/lib/scaffoldEngine.js';
import { validatePack, getValidationSummary } from '../../src/lib/validator.js';
import { checkIRConsistency } from '../../src/lib/irConsistency.js';
import { FMAP } from '../../src/data/configConstants.js';
import { buildLiveMockupHtmlFromIR } from '../lib/liveMockupBuilder.js';
import {
  MAX_PREVIEW_GZIP_BYTES,
  buildPreviewBundleFiles,
  createPreviewTarGzBuffer,
  toSafePreviewSlug,
} from '../lib/instaboxBridge.js';
import { exportToGitHub } from '../lib/agentic/githubExportEngine.js';
import {
  runDemoGrillMe,
  runDemoInitialQuestions,
  runDemoOrHybridPatch,
  runDemoStackAndPrd,
  runDemoSynthesizeBundle,
} from '../lib/studioGenerator.js';

export { extractJsonObject, type ByokPayload };

export const studioHarnessRouter = new Hono();

function makeTrace(
  phase: VerboseTraceEvent['phase'],
  title: string,
  detail: string,
  extra: Partial<VerboseTraceEvent> = {}
): VerboseTraceEvent {
  return {
    id: `ev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    phase,
    title,
    detail,
    ...extra,
  };
}

function extractByokOrFail(
  body: any
): { ok: true; byok: ByokPayload } | { ok: false; error: string } {
  const b = body?.byok || body || {};
  const apiKey = typeof b.apiKey === 'string' ? b.apiKey.trim() : '';
  const model = typeof b.model === 'string' ? b.model.trim() : '';
  const baseUrl = typeof b.baseUrl === 'string' ? b.baseUrl.trim() : '';
  let providerId = typeof b.providerId === 'string' ? b.providerId.trim().toLowerCase() : '';

  if (!providerId && baseUrl) {
    const low = baseUrl.toLowerCase();
    if (low.includes('anthropic')) providerId = 'anthropic';
    else if (low.includes('generativelanguage.googleapis')) providerId = 'gemini';
    else if (low.includes('openrouter')) providerId = 'openrouter';
    else if (low.includes('groq')) providerId = 'groq';
    else if (low.includes('deepseek')) providerId = 'deepseek';
    else if (low.includes('openai')) providerId = 'openai';
    else providerId = 'custom';
  }
  if (!providerId) providerId = 'openai';

  if (!apiKey || !model) {
    return {
      ok: false,
      error: 'Konfigurasi dan verifikasi API Key serta model AI BYOK terlebih dahulu.',
    };
  }

  return {
    ok: true,
    byok: {
      providerId,
      baseUrl: baseUrl || undefined,
      apiKey,
      model,
    },
  };
}

/**
 * Helper to execute an async pipeline over Server-Sent Events (SSE) with 4-second keep-alive heartbeats
 * so reverse proxies never drop long thinking/loop runs and the client sees live verbose traces.
 */
function streamVerbosePipeline(
  c: Context,
  runner: (emit: TraceEmitter) => Promise<Record<string, any>>
) {
  c.header('Cache-Control', 'no-cache, no-transform');
  c.header('X-Accel-Buffering', 'no');

  return streamSSE(c, async (stream) => {
    let closed = false;
    let writeChain = Promise.resolve();

    const safeWrite = (event: string, data: unknown) => {
      if (closed) return;
      writeChain = writeChain
        .then(() =>
          stream.writeSSE({
            event,
            data: JSON.stringify(data),
          })
        )
        .catch(() => {
          closed = true;
        });
    };

    const heartbeat = setInterval(() => {
      if (closed) return;
      safeWrite('heartbeat', { ts: new Date().toISOString() });
    }, 4000);

    try {
      const result = await runner((ev) => {
        safeWrite('trace', ev);
      });
      await writeChain;
      safeWrite('done', result);
      await writeChain;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      safeWrite('trace', makeTrace('error', 'Proses berhenti dengan error', msg));
      safeWrite('error', { ok: false, error: msg });
      await writeChain;
    } finally {
      clearInterval(heartbeat);
      closed = true;
    }
  });
}

function buildFallbackLivingDoc(
  key: string,
  meta: any,
  ir: any,
  ideaExcerpt = '',
  decisionsText = ''
): string {
  const name = meta?.projectName || 'MantraProject';
  const entities = (ir?.entities || []).map((e: any) => e.modelName).join(', ') || 'CoreRecord';
  const endpoints =
    (ir?.endpoints || [])
      .map((ep: any) => `- \`${ep.method} ${ep.path}\` (${ep.entity})`)
      .join('\n') || '- `GET /api/health`';
  const stack = meta?.techStack || {};

  switch (key) {
    case 'prd':
      return `---\ntitle: ${name} PRD\narchetype: ${meta?.appType || 'Fullstack Application'}\n---\n\n# ${name} Product Requirements Document\n\n## 1. Executive Summary\n${meta?.oneLiner || ideaExcerpt}\n\n## 2. Architectural Decisions & Edge-Case Mitigations\n${decisionsText || `- Tenancy isolation: ${ir?.tenancy || 'user'}`}\n\n## 3. Core Entities\n${entities}\n\n## 4. API Surface\n${endpoints}\n`;
    case 'arch_stack':
      return `# Technology Stack (${name})\n\n- Frontend: ${stack.framework || 'React + Vite'}\n- Backend: ${stack.backend || 'Hono'}\n- Database: ${stack.database || 'SQLite + Prisma'}\n- Auth: ${stack.auth || 'Better Auth'}\n- Tenancy: ${ir?.tenancy || 'user'}\n`;
    case 'arch_dataflow':
      return `# Data Flow (${name})\n\n1. Client authenticates via ${stack.auth || 'Better Auth'} session cookie.\n2. Requests enter ${stack.backend || 'Hono'} API gateway with workspace/user scoping (${ir?.tenancy || 'user'}).\n3. Validated payloads persist to ${stack.database || 'SQLite + Prisma'} for entities: ${entities}.\n`;
    case 'api_conventions':
      return `# Internal API Conventions (${name})\n\n- Content-Type: \`application/json\`\n- Tenancy guard: \`${ir?.tenancy || 'user'}\`\n- Endpoints:\n${endpoints}\n`;
    case 'design_tokens':
      return `# Design Tokens (${name})\n\n- Surface Background: \`#fcf9f8\`\n- Surface Container: \`#f6f3f2\`\n- Ink Primary: \`#1c1b1b\`\n- Primary Accent: \`#FF4400\`\n- Border Hairline: \`#eae7e7\`\n`;
    case 'domain_glossary':
      return `# Domain Glossary (${name})\n\n- Entities: ${entities}\n- Roles: ${(meta?.roles || ['admin', 'member']).join(', ')}\n- Core Flows: ${(meta?.keyFlows || []).join(', ') || 'Standard CRUD'}\n`;
    case 'adr_001':
      return `# ADR-001: Pragmatic Stack & Tenancy (${name})\n\n- Status: Accepted\n- Decision: Use ${stack.backend || 'Hono'} + ${stack.database || 'SQLite + Prisma'} with \`${ir?.tenancy || 'user'}\` tenancy isolation.\n- Rationale: Fast local/VPS execution, strict type contracts via OpenAPI 3.1, and clean agent handoff.\n`;
    default:
      return `# ${key} (${name})\n\nGrounded in Project IR entities: ${entities}.\n`;
  }
}

function buildBlueprintFromIR(ir: any, meta: any) {
  const entities = (ir?.entities || []).map((e: any) => ({
    name: e.modelName,
    description: e.description || '',
    fields: (e.fields || []).map((f: any) => ({
      name: f.name,
      type: f.prismaType,
      required: !f.optional,
    })),
  }));

  const endpoints: Array<{ method: string; path: string; entity: string; auth: boolean }> = [];
  for (const e of ir?.entities || []) {
    const slug = pluralizeKebab(e.modelName);
    endpoints.push(
      { method: 'GET', path: `/api/${slug}`, entity: e.modelName, auth: true },
      { method: 'POST', path: `/api/${slug}`, entity: e.modelName, auth: true },
      { method: 'PATCH', path: `/api/${slug}/:id`, entity: e.modelName, auth: true },
      { method: 'DELETE', path: `/api/${slug}/:id`, entity: e.modelName, auth: true }
    );
  }

  const stack = meta?.techStack || {};
  const nodes = [
    {
      id: 'node-client',
      type: 'frontend',
      label: stack.framework || 'Web Frontend',
      tech: stack.framework || 'React + Vite',
      role: 'UI views & state client',
      endpoints: (ir?.views || []).slice(0, 4).map((v: any) => v.route),
    },
    {
      id: 'node-gateway',
      type: 'backend',
      label: stack.backend || 'API Gateway',
      tech: stack.backend || 'Hono REST',
      role: 'Validated API handlers',
      endpoints: endpoints.slice(0, 4).map((ep) => `${ep.method} ${ep.path}`),
    },
    {
      id: 'node-auth',
      type: 'auth',
      label: stack.auth || 'Auth Guard',
      tech: stack.auth || 'Better Auth',
      role: `Tenancy isolation (${ir?.tenancy || 'user'})`,
      endpoints: ['/api/auth/session', '/api/auth/sign-in'],
    },
    {
      id: 'node-db',
      type: 'database',
      label: ir?.provider === 'postgresql' ? 'PostgreSQL' : 'SQLite WAL',
      tech: `${ir?.provider || 'sqlite'} + Prisma`,
      role: `${entities.length} relational entities`,
      endpoints: (ir?.entities || []).map((e: any) => e.modelName),
    },
  ];

  const edges = [
    {
      id: 'e-client-api',
      source: 'node-client',
      target: 'node-gateway',
      type: 'calls',
      label: 'HTTP / JSON',
    },
    {
      id: 'e-api-auth',
      source: 'node-gateway',
      target: 'node-auth',
      type: 'authenticates',
      label: ir?.tenancy || 'RBAC',
    },
    {
      id: 'e-api-db',
      source: 'node-gateway',
      target: 'node-db',
      type: 'queries',
      label: 'Prisma Client',
    },
  ];

  return {
    id: `bp_${Date.now()}`,
    appName: meta?.projectName || ir?.projectName || 'Project',
    floorplan: { nodes, edges },
    contract: {
      entities,
      endpoints,
      uiComponents: (ir?.views || []).map((v: any) => ({
        name: v.name,
        route: v.route,
        entity: v.entity,
      })),
    },
  };
}

function buildCompletenessReport(
  fileMap: Record<string, string>,
  validationSummary: any,
  irConsistency: any
) {
  const checks = [
    {
      id: 'prd',
      label: 'Product Requirements (PRD)',
      ready: Boolean(fileMap.prd && fileMap.prd.length > 80),
    },
    {
      id: 'schema',
      label: 'Database Schema & Project IR (Prisma + schema.md)',
      ready: Boolean(fileMap.prisma_schema && fileMap.schema_md && irConsistency?.valid !== false),
    },
    {
      id: 'openapi',
      label: 'OpenAPI 3.1 & API Conventions',
      ready: Boolean(fileMap.openapi_yaml && fileMap.api_conventions),
    },
    {
      id: 'architecture',
      label: 'System Architecture & Data Flow',
      ready: Boolean(fileMap.arch_stack && fileMap.arch_dataflow && fileMap.adr_001),
    },
    {
      id: 'rules',
      label: 'Agent Rules & Build Order (AGENTS.md / CLAUDE.md / 00..03)',
      ready: Boolean(fileMap.agents_md && fileMap.claude_md && fileMap.bo_00 && fileMap.bo_03),
    },
    {
      id: 'handoff',
      label: 'Agent Handoff & Knowledge Index',
      ready: Boolean(fileMap.agent_handoff && fileMap.agent_index),
    },
  ];
  const passed = checks.filter((c) => c.ready).length;
  const score = Math.round((passed / checks.length) * 100);
  return {
    score,
    passed,
    total: checks.length,
    validationScore: validationSummary?.score ?? 0,
    checks,
  };
}

function deriveTasksFromSynthesis(
  meta: any,
  ir: any,
  fileMap: Record<string, string>,
  completeness: any
) {
  const entities = (ir?.entities || []).map((e: any) => e.modelName);
  const endpoints = ir?.endpoints || [];
  const flows = Array.isArray(meta?.keyFlows) ? meta.keyFlows : [];

  return [
    {
      id: 'task-bootstrap',
      phase: 0,
      layer: 'bootstrap',
      title: `Bootstrap ${meta?.projectName || 'Project'} & Environment`,
      status: fileMap.package_json && fileMap.env_example ? 'done' : 'todo',
      desc: 'Siapkan dependensi runtime, .env, dan konfigurasi skrip sinkronisasi agen.',
    },
    {
      id: 'task-schema',
      phase: 1,
      layer: 'database',
      title: `Database Schema (${entities.length} Entitas + Relasi IR)`,
      status: fileMap.prisma_schema && fileMap.schema_md ? 'done' : 'todo',
      desc: `Model relasional: ${entities.join(', ') || 'Domain entities'} dengan isolasi ${ir?.tenancy || 'user'}.`,
    },
    {
      id: 'task-api',
      phase: 2,
      layer: 'backend',
      title: `OpenAPI 3.1 & ${endpoints.length} Resource Endpoint`,
      status: fileMap.openapi_yaml && fileMap.api_conventions ? 'done' : 'todo',
      desc: flows.length
        ? `Alur utama: ${flows.slice(0, 3).join(', ')}.`
        : 'Kontrak API CRUD dengan validasi Zod.',
    },
    {
      id: 'task-frontend',
      phase: 3,
      layer: 'frontend',
      title: `UI Views (${(ir?.views || []).length} Halaman) & Design Tokens`,
      status: fileMap.design_tokens ? 'done' : 'todo',
      desc: `Komponen UI selaras dengan .agent/design-system/tokens.md dan skema API.`,
    },
    {
      id: 'task-handoff',
      phase: 4,
      layer: 'handoff',
      title: `Verifikasi Handoff Pack (${completeness.score}% Lengkap)`,
      status: completeness.score >= 85 ? 'done' : 'todo',
      desc: 'Koneksikan coding agent melalui MCP Streamable HTTP (/mcp) atau ACP (/api/acp).',
    },
  ];
}

/**
 * Shared Full Agent Bundle synthesis runner (used by both JSON and SSE streaming endpoints).
 */
async function executeFullBundleSynthesis(body: any, reqHeaders: Headers, onEvent?: TraceEmitter) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const byokRes = extractByokOrFail(body);
  if (!byokRes.ok) {
    throw new Error(byokRes.error);
  }
  const { byok } = byokRes;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 15) {
    throw new Error('Deskripsi ide minimal 15 karakter untuk sintesis handoff.');
  }

  const mode = body.mode === 'agent' ? 'agent' : 'app';
  const stackPreferences =
    body.stackPreferences && typeof body.stackPreferences === 'object' ? body.stackPreferences : {};
  const prdInput = typeof body.prd === 'string' ? body.prd.trim() : '';
  const socraticAnswers =
    body.socraticAnswers && typeof body.socraticAnswers === 'object' ? body.socraticAnswers : {};

  emit(
    makeTrace(
      'init',
      'Memulai Sintesis Full Agent Bundle (15+ File)',
      `Model ${byok.model} (${byok.providerId}) · Membangun Project IR, Prisma Schema, OpenAPI 3.1, Rules, Living Docs, & Live Preview.`
    )
  );

  const tags = {
    frontend: stackPreferences.frontend
      ? [stackPreferences.frontend]
      : ['TanStack Start + React 19'],
    backend: stackPreferences.backend ? [stackPreferences.backend] : ['Bun + Hono + oRPC'],
    database:
      Array.isArray(stackPreferences.databases) && stackPreferences.databases.length
        ? stackPreferences.databases
        : ['SQLite', 'Drizzle ORM'],
    auth: stackPreferences.auth ? [stackPreferences.auth] : ['Better Auth'],
    appType: stackPreferences.appType ? [stackPreferences.appType] : ['Fullstack SaaS'],
    scale: stackPreferences.scale ? [stackPreferences.scale] : ['100–1k'],
  };

  const enrichedIdea = [
    prompt,
    Object.keys(socraticAnswers).length
      ? `\n\nArchitecture Decisions:\n${Object.entries(socraticAnswers)
          .map(([k, v]) => `- ${k}: ${String(v)}`)
          .join('\n')}`
      : '',
    prdInput ? `\n\nApproved PRD Excerpt:\n${prdInput.slice(0, 2200)}` : '',
  ].join('');

  // Stage 1: Synthesize ProjectMeta via BYOK LLM
  emit(
    makeTrace(
      'thinking',
      `Thinking — Mengekstrak Metadata & Entitas Domain (${byok.model})`,
      'Memetakan entitas, peran RBAC, alur bisnis utama, dan batasan teknis ke JSON terstruktur...',
      { iteration: 1 }
    )
  );

  const tMeta = Date.now();
  const metaUserPrompt = buildMetaPrompt(enrichedIdea, mode, tags);
  const rawMeta = await callServerLLM({
    providerId: byok.providerId,
    customBase: byok.baseUrl,
    apiKey: byok.apiKey,
    model: byok.model,
    systemPrompt: FORGE_META_SYS,
    userPrompt: metaUserPrompt,
    maxTokens: 6144,
    temperature: 0.2,
    jsonMode: true,
    timeoutMs: 90000,
  });

  const parsedMeta = await parseStrictJsonWithRepair<any>(
    rawMeta,
    byok,
    { systemPrompt: FORGE_META_SYS, userPrompt: metaUserPrompt },
    emit
  );

  const meta: any = {
    projectName:
      typeof body.projectName === 'string' && body.projectName.trim()
        ? body.projectName.trim()
        : parsedMeta.projectName || 'Project',
    oneLiner: parsedMeta.oneLiner || prompt.slice(0, 120),
    appType: parsedMeta.appType || tags.appType[0],
    tenancy: parsedMeta.tenancy,
    isMultiTenant: parsedMeta.isMultiTenant ?? parsedMeta.tenancy === 'workspace',
    isAgent: mode === 'agent',
    techStack: {
      framework: tags.frontend[0],
      backend: tags.backend[0],
      database: tags.database[0],
      auth: tags.auth[0],
      apiProto: 'REST',
      ...parsedMeta.techStack,
    },
    entities: Array.isArray(parsedMeta.entities) ? parsedMeta.entities : [],
    roles:
      Array.isArray(parsedMeta.roles) && parsedMeta.roles.length
        ? parsedMeta.roles
        : ['admin', 'member'],
    coreFeatures: Array.isArray(parsedMeta.coreFeatures) ? parsedMeta.coreFeatures : [],
    keyFlows: Array.isArray(parsedMeta.keyFlows) ? parsedMeta.keyFlows : [],
    constraints: Array.isArray(parsedMeta.constraints) ? parsedMeta.constraints : [],
    tags,
  };

  // Stage 2: Build Project IR + Deterministic Handoff Scaffold
  meta.projectIR = buildProjectIR(meta, tags);
  emit(
    makeTrace(
      'tool',
      'Tool: build_project_ir & scaffold_engine',
      `IR dibangun: ${meta.projectIR.entities.length} entitas, ${meta.projectIR.endpoints.length} endpoint REST, isolasi "${meta.projectIR.tenancy}". Menyusun 29 berkas scaffold deterministik...`,
      { toolName: 'build_project_ir', durationMs: Date.now() - tMeta }
    )
  );

  const scaffoldKeys = [
    'spec_md',
    'design_md',
    'handoff_md',
    'agent_handoff',
    'knowledge_handover',
    'agent_index',
    'drizzle_schema',
    'drizzle_config',
    'prisma_schema',
    'schema_md',
    'openapi_yaml',
    'bo_00',
    'bo_01',
    'bo_02',
    'bo_03',
    'agents_md',
    'claude_md',
    'cursor_mdc',
    'cursorrules',
    'windsurf_rules',
    'clinerules',
    'copilot_instructions',
    'gemini_md',
    'package_json',
    'tsconfig_json',
    'env_example',
    'git_ignore',
    'sync_script',
    'mcp_server',
    'server_routes_resource',
    'api_client',
    'src_resource_list',
    'ci_workflow',
    'vitest_smoke',
  ];

  const fileMap: Record<string, string> = {
    ...(buildScaffoldBatch(scaffoldKeys, meta, tags, enrichedIdea) as Record<string, string>),
  };
  if (prdInput) {
    fileMap.prd = prdInput;
  }

  // Stage 3: Generate core living docs via BYOK AI grounded in ProjectIR
  const llmDocSpecs = [
    ...(prdInput ? [] : [{ key: 'prd', role: 'docs', maxT: 2400, label: 'PRD.md' }]),
    { key: 'arch_stack', role: 'docs', maxT: 1800, label: 'Architecture Stack' },
    { key: 'arch_dataflow', role: 'docs', maxT: 2000, label: 'Data Flow' },
    { key: 'api_conventions', role: 'api', maxT: 2200, label: 'API Conventions' },
    { key: 'design_tokens', role: 'ui', maxT: 1800, label: 'Design Tokens' },
    { key: 'domain_glossary', role: 'docs', maxT: 1800, label: 'Domain Glossary' },
    { key: 'adr_001', role: 'docs', maxT: 1800, label: 'ADR-001' },
  ];

  emit(
    makeTrace(
      'thinking',
      `Menyintesis ${llmDocSpecs.length} Dokumen Arsitektur Hidup (${byok.model})`,
      `Mengisi ${llmDocSpecs.map((s) => s.label).join(', ')} berbasis kontrak Prisma & OpenAPI 3.1...`
    )
  );

  const docWarnings: string[] = [];
  const tDocs = Date.now();
  const settled = await Promise.allSettled(
    llmDocSpecs.map(async (spec) => {
      const content = await callServerLLM({
        providerId: byok.providerId,
        customBase: byok.baseUrl,
        apiKey: byok.apiKey,
        model: byok.model,
        systemPrompt:
          EXPERT_PROMPTS[spec.role as keyof typeof EXPERT_PROMPTS] || FORGE_ENGINEER_BASE,
        userPrompt: buildFilePrompt(spec.key, meta, enrichedIdea, tags, null, {
          schema_md: fileMap.schema_md,
          openapi_yaml: fileMap.openapi_yaml,
        }),
        maxTokens: Math.max(spec.maxT, 3200),
        temperature: 0.2,
        timeoutMs: 45000,
      });
      if (content && content.trim().length > 40) {
        fileMap[spec.key] = content;
        emit(
          makeTrace(
            'tool',
            `Dokumen selesai: ${spec.label}`,
            `${content.length.toLocaleString('id-ID')} karakter tersintesis dari ${byok.model}.`,
            { toolName: `doc_${spec.key}` }
          )
        );
      } else {
        fileMap[spec.key] = buildFallbackLivingDoc(spec.key, meta, meta.projectIR, enrichedIdea);
        docWarnings.push(`${spec.key}: menggunakan fallback IR (respons model kosong)`);
      }
      return spec.key;
    })
  );

  settled.forEach((res, idx) => {
    if (res.status === 'rejected') {
      const failedKey = llmDocSpecs[idx]?.key || 'doc';
      const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
      fileMap[failedKey] = buildFallbackLivingDoc(failedKey, meta, meta.projectIR, enrichedIdea);
      docWarnings.push(`${failedKey}: fallback IR (${reason})`);
    }
  });

  // Re-compile IDE rules now that full living docs exist
  Object.assign(
    fileMap,
    buildScaffoldBatch(
      ['agents_md', 'claude_md', 'cursor_mdc', 'windsurf_rules', 'clinerules'],
      meta,
      tags,
      enrichedIdea,
      fileMap
    )
  );

  emit(
    makeTrace(
      'tool',
      'Tool: compile_agent_rules & root_handoff_pack',
      `Menyusun ulang AGENTS.md, CLAUDE.md, .cursorrules, .clinerules, DESIGN.md, ARCHITECTURE.md, API_CONTRACT.md, BUILD_ORDER.md, TESTING_PLAN.md, DEPLOYMENT.md, & HANDOFF.md.`,
      { toolName: 'compile_agent_rules', durationMs: Date.now() - tDocs }
    )
  );

  const grillQuestions = Array.isArray(body.grillQuestions) ? body.grillQuestions : [];
  const stackRationale =
    body.stackRationale && typeof body.stackRationale === 'object' ? body.stackRationale : {};

  const questionLookup = new Map<string, any>();
  for (const q of grillQuestions) {
    if (q?.id) questionLookup.set(String(q.id), q);
  }

  const decisionsSummaryMd = Object.entries(socraticAnswers)
    .filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => {
      const q = questionLookup.get(k);
      return q?.question
        ? `| ${q.affects || q.category || k} | ${q.question} | ${String(v)} | ${q.edgeCaseRisk || 'Validated'} |`
        : `| ${k} | Keputusan Arsitektur | ${String(v)} | Validated |`;
    })
    .join('\n');

  // Stage 4: Build explicit root-level Agent Handoff Pack artifacts
  const designMd = [
    `# DESIGN.md — ${meta.projectName}`,
    ``,
    `> Dokumen sistem desain untuk AI coding agent (adaptif domain, tipografi terukur, hierarki visual bersih).`,
    ``,
    fileMap.design_tokens ||
      buildFallbackLivingDoc('design_tokens', meta, meta.projectIR, enrichedIdea),
    ``,
    `## Guardrails Desain & UI`,
    `- Hindari dekorasi generik berlebihan, warna neon acak, atau badge pil statis untuk metadata sekunder.`,
    `- Gunakan skala tipografi tegas, angka tabular (\`tabular-nums\`) untuk metrik/nominal/durasi, dan 1px hairline border.`,
    `- Pastikan responsif penuh pada Desktop (1440px) dan Mobile (390px) tanpa overflow horizontal.`,
  ].join('\n');

  const architectureMd = [
    `# ARCHITECTURE.md — ${meta.projectName}`,
    ``,
    `## 1. Stack Pilihan & Rasional`,
    ...Object.entries(meta.techStack || {}).map(([layer, tech]) => {
      const reason = stackRationale?.rationaleByLayer?.[layer] || '';
      return `- **${layer}**: ${String(tech)}${reason ? ` — ${reason}` : ''}`;
    }),
    stackRationale?.tradeOffSummary
      ? `\n**Ringkasan Trade-off:** ${stackRationale.tradeOffSummary}`
      : '',
    ``,
    `## 2. Stack & Alur Data`,
    fileMap.arch_stack || '',
    ``,
    fileMap.arch_dataflow || '',
    ``,
    `## 3. Keputusan Grill-Me (Architecture Decision Log)`,
    decisionsSummaryMd
      ? `| Area | Pertanyaan Kritis | Keputusan Final | Risiko Termitigasi |\n| --- | --- | --- | --- |\n${decisionsSummaryMd}`
      : `- Isolasi tenancy: \`${meta.projectIR.tenancy}\``,
    ``,
    fileMap.adr_001 || '',
  ].join('\n');

  const apiContractMd = [
    `# API_CONTRACT.md — ${meta.projectName}`,
    ``,
    `Kontrak OpenAPI 3.1 lengkap tersedia di \`.agent/api/openapi.yaml\`.`,
    ``,
    fileMap.api_conventions || '',
    ``,
    `## Endpoint Matrix`,
    `| Method | Path | Entity | Auth |`,
    `| --- | --- | --- | --- |`,
    ...(meta.projectIR.endpoints || []).map(
      (ep: any) =>
        `| \`${ep.method}\` | \`${ep.path}\` | ${ep.entity} | ${ep.auth === false ? 'Public' : 'Required'} |`
    ),
  ].join('\n');

  const buildOrderMd = [
    `# BUILD_ORDER.md — ${meta.projectName}`,
    ``,
    `Ikuti urutan eksekusi bertahap ini agar AI coding agent membangun dari fondasi tanpa konflik kontrak:`,
    ``,
    fileMap.bo_00 || '',
    ``,
    fileMap.bo_01 || '',
    ``,
    fileMap.bo_02 || '',
    ``,
    fileMap.bo_03 || '',
  ].join('\n');

  const testingPlanMd = [
    `# TESTING_PLAN.md — ${meta.projectName}`,
    ``,
    `## 1. Unit & Contract Validation`,
    `- Validasi seluruh schema input API (Zod) dan isolasi tenancy (\`${meta.projectIR.tenancy}\`).`,
    `- Uji seluruh entitas inti: ${(meta.projectIR.entities || []).map((e: any) => e.modelName).join(', ') || 'Core entities'}.`,
    ``,
    `## 2. Mitigasi Edge Case dari Sesi Grill-Me`,
    ...(Array.isArray(stackRationale?.keyRisksMitigated) && stackRationale.keyRisksMitigated.length
      ? stackRationale.keyRisksMitigated.map((r: string) => `- [ ] Verifikasi: ${r}`)
      : [
          `- [ ] Verifikasi isolasi data antar workspace/user`,
          `- [ ] Verifikasi penanganan error & retry idempoten`,
        ]),
    ``,
    `## 3. Verification Gate Sebelum Release`,
    `\`\`\`bash`,
    `bun run check && bun run build`,
    `\`\`\``,
  ].join('\n');

  const deploymentMd = [
    `# DEPLOYMENT.md — ${meta.projectName}`,
    ``,
    `## 1. Self-Hosted 24h Preview (/p/:slug)`,
    `- Preview file: \`preview/index.html\` (tar+gzip <= 900 KB) published to \`POST /api/previews/publish\`.`,
    ``,
    `## 2. Production VPS (Debian + Bun + Docker Compose)`,
    `- Siapkan environment variable dari \`.env.example\`.`,
    `- Jalankan push skema database (\`bun run db:push\`).`,
    `- Build aplikasi (\`bun run build\`) dan arahkan healthcheck ke \`GET /api/health\`.`,
  ].join('\n');

  const handoffMd = [
    `# HANDOFF.md — AI Coding Agent Master Entry (${meta.projectName})`,
    ``,
    `Dokumen ini adalah titik masuk utama untuk Cursor, Claude Code, Codex, Windsurf, atau Cline.`,
    ``,
    `## Urutan Baca Wajib Agent`,
    `1. \`AGENTS.md\` & \`CLAUDE.md\` — aturan ketat repository & larangan regresi`,
    `2. \`PRD.md\` — kebutuhan produk & keputusan Grill-Me`,
    `3. \`DESIGN.md\` — sistem desain, palet warna, tipografi, dan aturan UI`,
    `4. \`ARCHITECTURE.md\` — stack terpilih, rasional, dan alur data`,
    `5. \`prisma/schema.prisma\` & \`.agent/api/openapi.yaml\` — kontrak data & API tunggal`,
    `6. \`BUILD_ORDER.md\` — urutan implementasi fase demi fase`,
    `7. \`TESTING_PLAN.md\` & \`DEPLOYMENT.md\` — gerbang verifikasi & rilis`,
    `8. \`preview/index.html\` — prototipe interaktif multi-view untuk validasi visual`,
    ``,
    `---`,
    ``,
    fileMap.agent_handoff || '',
  ].join('\n');

  // Stage 5: Validate contracts, compute completeness, build IR-driven Live Mockup & derive tasks
  const validation = validatePack(fileMap, meta);
  const validationSummary = getValidationSummary(validation);
  const irConsistency = checkIRConsistency(fileMap, meta, tags);
  const completeness = buildCompletenessReport(fileMap, validationSummary, irConsistency);
  const blueprint = buildBlueprintFromIR(meta.projectIR, meta);
  const tasks = deriveTasksFromSynthesis(meta, meta.projectIR, fileMap, completeness);
  const mockupHtml = buildLiveMockupHtmlFromIR(
    meta,
    meta.projectIR,
    fileMap.prd || prdInput,
    prompt
  );

  let previewGzipBytes: number;
  try {
    const packed = createPreviewTarGzBuffer(
      buildPreviewBundleFiles({
        projectName: meta.projectName,
        slug: toSafePreviewSlug(meta.projectName),
        mockupHtml,
        stack: meta.techStack,
        fileCount: Object.keys(fileMap).length + 8,
      })
    );
    previewGzipBytes = packed.sizeBytes;
  } catch {
    previewGzipBytes = Buffer.byteLength(mockupHtml, 'utf8');
  }

  emit(
    makeTrace(
      'validate',
      `Validasi Kontrak & Live Preview Selesai (Skor ${completeness.score}%)`,
      `IR Consistency: ${irConsistency?.valid !== false ? 'Valid' : 'Perlu cek'} · Live Preview ${Math.ceil(previewGzipBytes / 1024)} KB gzipped (batas 900 KB).`,
      { toolName: 'validate_pack_and_ir', score: completeness.score }
    )
  );

  // Sync active pack for authenticated user so MCP & ACP immediately reflect this pack
  try {
    const session = await auth.api.getSession({ headers: reqHeaders });
    if (session?.user?.id) {
      saveActivePackForUser(session.user.id, {
        projectName: meta.projectName,
        idea: prompt,
        meta: { ...meta, tags },
        files: {
          ...fileMap,
          design_md: designMd,
          architecture_md: architectureMd,
          handoff_md: handoffMd,
        },
      });
    }
  } catch {
    // Optional sync for guest users
  }

  const valMap = validation as Record<string, any>;
  const valSummary = validationSummary as any;

  const categorizeFilePath = (filePath: string): string => {
    const low = filePath.toLowerCase();
    if (low.startsWith('preview/') || low.startsWith('mockup/')) return 'preview';
    if (
      low === 'agents.md' ||
      low === 'claude.md' ||
      low === 'gemini.md' ||
      low === 'handoff.md' ||
      low.includes('cursor') ||
      low.includes('windsurf') ||
      low.includes('cline') ||
      low.includes('copilot') ||
      low.includes('handoff')
    ) {
      return 'agent-rules';
    }
    if (
      low === 'prd.md' ||
      low === 'design.md' ||
      low === 'build_order.md' ||
      low === 'testing_plan.md' ||
      low === 'deployment.md' ||
      low.includes('design-system') ||
      low.includes('prd') ||
      low.includes('glossary')
    ) {
      return 'spec-design';
    }
    if (
      low === 'architecture.md' ||
      low === 'api_contract.md' ||
      low.includes('prisma') ||
      low.includes('openapi') ||
      low.includes('schema') ||
      low.includes('adr') ||
      low.includes('architecture')
    ) {
      return 'architecture-schema';
    }
    return 'starter-code';
  };

  const existingPaths = new Set<string>();
  const baseFiles = Object.entries(fileMap).map(([key, content]) => {
    const filePath = getScaffoldFilePath(key, meta, tags) || FMAP[key]?.fn || key;
    existingPaths.add(filePath);
    const name = filePath.split('/').pop() || filePath;
    const type =
      filePath.endsWith('.md') || filePath.endsWith('.mdc')
        ? 'markdown'
        : filePath.endsWith('.json')
          ? 'json'
          : 'code';
    return {
      key,
      path: filePath,
      name,
      type,
      category: categorizeFilePath(filePath),
      content,
      validationStatus: valMap[key]?.status || 'pass',
    };
  });

  const guaranteedRootFiles = [
    {
      key: 'root_spec_md',
      path: 'SPEC.md',
      type: 'markdown',
      content: fileMap.spec_md || handoffMd,
    },
    {
      key: 'root_handoff_md',
      path: 'HANDOFF.md',
      type: 'markdown',
      content: fileMap.handoff_md || handoffMd,
    },
    { key: 'root_prd_md', path: 'PRD.md', type: 'markdown', content: fileMap.prd || prdInput },
    {
      key: 'root_design_md',
      path: 'DESIGN.md',
      type: 'markdown',
      content: fileMap.design_md || designMd,
    },
    {
      key: 'root_architecture_md',
      path: 'ARCHITECTURE.md',
      type: 'markdown',
      content: architectureMd,
    },
    {
      key: 'root_api_contract_md',
      path: 'API_CONTRACT.md',
      type: 'markdown',
      content: apiContractMd,
    },
    { key: 'root_build_order_md', path: 'BUILD_ORDER.md', type: 'markdown', content: buildOrderMd },
    {
      key: 'root_testing_plan_md',
      path: 'TESTING_PLAN.md',
      type: 'markdown',
      content: testingPlanMd,
    },
    { key: 'root_deployment_md', path: 'DEPLOYMENT.md', type: 'markdown', content: deploymentMd },
    { key: 'preview_index_html', path: 'preview/index.html', type: 'code', content: mockupHtml },
    { key: 'mockup_html', path: 'mockup/index.html', type: 'code', content: mockupHtml },
  ]
    .filter((f) => !existingPaths.has(f.path))
    .map((f) => ({
      key: f.key,
      path: f.path,
      name: f.path.split('/').pop() || f.path,
      type: f.type,
      category: categorizeFilePath(f.path),
      content: f.content,
      validationStatus: 'pass',
    }));

  const files = [...guaranteedRootFiles, ...baseFiles];
  const durationMs = Date.now() - startedAt;

  emit(
    makeTrace(
      'done',
      `Full Agent Bundle "${meta.projectName}" Selesai (${files.length} berkas)`,
      `Skor kelengkapan ${completeness.score}% · ${(durationMs / 1000).toFixed(1)} detik.`,
      { score: completeness.score, durationMs }
    )
  );

  const logs = [
    `[BYOK Harness] Model ${byok.model} synthesized ${meta.projectName} (${meta.projectIR.entities.length} IR entities, tenancy=${meta.projectIR.tenancy}).`,
    `[Full Agent Pack] Generated ${files.length} files including HANDOFF.md, PRD.md, DESIGN.md, ARCHITECTURE.md, prisma/schema.prisma, and .agent/api/openapi.yaml.`,
    `[Live Preview] Interactive HTML5 bundle ready (${Math.ceil(previewGzipBytes / 1024)} KB / ${Math.floor(MAX_PREVIEW_GZIP_BYTES / 1024)} KB gzipped for InstaBox).`,
    `[Validator] Quality score ${valSummary.score ?? valSummary.passRate ?? 0}% (${valSummary.passed}/${valSummary.total} pass) | Handoff completeness ${completeness.score}%.`,
    ...(docWarnings.length ? [`[Partial Warning] ${docWarnings.join(' | ')}`] : []),
  ];

  return {
    ok: true,
    projectName: meta.projectName,
    detectedArchetype: meta.appType,
    meta,
    projectIR: meta.projectIR,
    blueprint,
    mockupHtml,
    previewGzipBytes,
    maxPreviewGzipBytes: MAX_PREVIEW_GZIP_BYTES,
    files,
    fileMap,
    validation,
    validationSummary,
    irConsistency,
    completeness,
    tasks,
    logs,
    trace,
    durationMs,
  };
}

/**
 * POST /api/studio/initial-questions
 * Uses the user's BYOK AI model to determine opening discovery questions dynamically.
 */
studioHarnessRouter.post('/api/studio/initial-questions', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    if (body.demoMode === true) {
      return c.json(
        runDemoInitialQuestions({
          idea: typeof body.idea === 'string' ? body.idea : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          focus: typeof body.focus === 'string' ? body.focus : '',
        })
      );
    }
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const { byok } = byokRes;
    const idea = typeof body.idea === 'string' ? body.idea.trim() : '';
    const focus = typeof body.focus === 'string' ? body.focus.trim() : '';

    const sysPrompt = `You are a Principal Software Architect running Grill-Me initial discovery inside a general-purpose BYOK Specification & Agent Handoff Harness.
Identify the 4 highest-leverage unresolved assumptions (Target User & Pain, Core Data Entities, Auth/Tenancy Boundary, Primary Workflow & Failure Mode) in clear Indonesian.
Return ONLY valid raw JSON with this exact shape:
{
  "headline": "Short tailored headline in Indonesian",
  "subheadline": "1 sentence explanation of why these questions matter for complete specs",
  "detectedDomain": "Detected domain or Custom Software",
  "questions": [
    {
      "id": "target_user",
      "label": "Short badge (2-3 words)",
      "question": "Clear targeted question in Indonesian",
      "placeholder": "Concrete example answer",
      "recommendedOption": "Option A",
      "suggestedAnswers": ["Option A", "Option B", "Option C"]
    }
  ]
}
Include 4 distinct, non-generic questions. Keep internal reasoning ultra-brief and return ONLY compact valid JSON.`;

    const userPrompt = idea
      ? `User initial idea draft:\n"${idea}"\n${focus ? `Focus: ${focus}\n` : ''}Generate 4 tailored discovery questions grounded in this exact domain.`
      : `The user is starting a new software specification from scratch.${focus ? ` Focus area: ${focus}.` : ''} Generate 4 high-leverage discovery questions to extract problem, users, core data entities, and workflow.`;

    const raw = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 4096,
      temperature: 0.3,
      jsonMode: true,
    });

    const parsed = await parseStrictJsonWithRepair<{
      headline?: string;
      subheadline?: string;
      detectedDomain?: string;
      questions?: any[];
    }>(raw, byok, { systemPrompt: sysPrompt, userPrompt });

    const questions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 6) : [];
    if (questions.length === 0) {
      throw new Error('Model BYOK tidak menghasilkan pertanyaan awal.');
    }

    return c.json({
      ok: true,
      headline: parsed.headline || 'Rumuskan Spesifikasi Aplikasi Anda',
      subheadline:
        parsed.subheadline || 'Pertanyaan awal dihasilkan dinamis oleh model BYOK aktif.',
      detectedDomain: parsed.detectedDomain || 'Custom Architecture',
      questions,
      model: byok.model,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/socratic
 * JSON endpoint for Deep Grill Me (powered by Agentic Tool + Thinking + Audit Loop).
 */
studioHarnessRouter.post('/api/studio/socratic', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    if (body.demoMode === true) {
      return c.json(
        await runDemoGrillMe({
          prompt: typeof body.prompt === 'string' ? body.prompt : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          round: Number(body.round) === 2 ? 2 : 1,
        })
      );
    }
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 15) {
      return c.json({ ok: false, error: 'Deskripsi ide minimal 15 karakter.' }, 400);
    }

    const result = await runAgenticGrillMe({
      prompt,
      round: Number(body.round) === 2 ? 2 : 1,
      initialAnswers:
        body.initialAnswers && typeof body.initialAnswers === 'object' ? body.initialAnswers : {},
      previousAnswers:
        body.previousAnswers && typeof body.previousAnswers === 'object'
          ? body.previousAnswers
          : {},
      byok: byokRes.byok,
    });

    return c.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/socratic-stream
 * Verbose SSE streaming endpoint for Deep Grill Me (Tool -> Thinking -> Audit -> Loop).
 */
studioHarnessRouter.post('/api/studio/socratic-stream', async (c) => {
  const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
  if (body.demoMode === true) {
    return streamVerbosePipeline(c, (emit) =>
      runDemoGrillMe(
        {
          prompt: typeof body.prompt === 'string' ? body.prompt : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          round: Number(body.round) === 2 ? 2 : 1,
        },
        emit
      )
    );
  }
  const byokRes = extractByokOrFail(body);
  if (!byokRes.ok) {
    return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 15) {
    return c.json({ ok: false, error: 'Deskripsi ide minimal 15 karakter.' }, 400);
  }

  return streamVerbosePipeline(c, (emit) =>
    runAgenticGrillMe(
      {
        prompt,
        round: Number(body.round) === 2 ? 2 : 1,
        initialAnswers:
          body.initialAnswers && typeof body.initialAnswers === 'object' ? body.initialAnswers : {},
        previousAnswers:
          body.previousAnswers && typeof body.previousAnswers === 'object'
            ? body.previousAnswers
            : {},
        byok: byokRes.byok,
      },
      emit
    )
  );
});

/**
 * POST /api/studio/stack-prd
 * Unified sequential JSON endpoint: Tools -> Stack Thinking & Audit Loop -> Stack-Aware PRD Thinking & Audit Loop.
 */
studioHarnessRouter.post('/api/studio/stack-prd', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    if (body.demoMode === true) {
      return c.json(
        await runDemoStackAndPrd({
          prompt: typeof body.prompt === 'string' ? body.prompt : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          projectName: typeof body.projectName === 'string' ? body.projectName : '',
          stack: body.stack && typeof body.stack === 'object' ? body.stack : undefined,
          socraticAnswers:
            body.socraticAnswers && typeof body.socraticAnswers === 'object'
              ? body.socraticAnswers
              : {},
        })
      );
    }
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 15) {
      return c.json({ ok: false, error: 'Deskripsi ide minimal 15 karakter.' }, 400);
    }

    const result = await runAgenticStackAndPrd({
      prompt,
      projectName: typeof body.projectName === 'string' ? body.projectName : '',
      detectedArchetype: typeof body.detectedArchetype === 'string' ? body.detectedArchetype : '',
      grillQuestions: Array.isArray(body.grillQuestions) ? body.grillQuestions : [],
      socraticAnswers:
        body.socraticAnswers && typeof body.socraticAnswers === 'object'
          ? body.socraticAnswers
          : {},
      byok: byokRes.byok,
    });

    return c.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/stack-prd-stream
 * Verbose SSE streaming endpoint for unified AI Pick Stack + Comprehensive PRD.
 */
studioHarnessRouter.post('/api/studio/stack-prd-stream', async (c) => {
  const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
  if (body.demoMode === true) {
    return streamVerbosePipeline(c, (emit) =>
      runDemoStackAndPrd(
        {
          prompt: typeof body.prompt === 'string' ? body.prompt : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          projectName: typeof body.projectName === 'string' ? body.projectName : '',
          stack: body.stack && typeof body.stack === 'object' ? body.stack : undefined,
          socraticAnswers:
            body.socraticAnswers && typeof body.socraticAnswers === 'object'
              ? body.socraticAnswers
              : {},
        },
        emit
      )
    );
  }
  const byokRes = extractByokOrFail(body);
  if (!byokRes.ok) {
    return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 15) {
    return c.json({ ok: false, error: 'Deskripsi ide minimal 15 karakter.' }, 400);
  }

  return streamVerbosePipeline(c, (emit) =>
    runAgenticStackAndPrd(
      {
        prompt,
        projectName: typeof body.projectName === 'string' ? body.projectName : '',
        detectedArchetype: typeof body.detectedArchetype === 'string' ? body.detectedArchetype : '',
        grillQuestions: Array.isArray(body.grillQuestions) ? body.grillQuestions : [],
        socraticAnswers:
          body.socraticAnswers && typeof body.socraticAnswers === 'object'
            ? body.socraticAnswers
            : {},
        byok: byokRes.byok,
      },
      emit
    )
  );
});

/**
 * POST /api/studio/stack (Backward-compatible endpoint upgraded with Agentic Engine)
 */
studioHarnessRouter.post('/api/studio/stack', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 15) {
      return c.json({ ok: false, error: 'Deskripsi ide minimal 15 karakter.' }, 400);
    }

    const combined = await runAgenticStackAndPrd({
      prompt,
      projectName: typeof body.projectName === 'string' ? body.projectName : '',
      detectedArchetype: typeof body.detectedArchetype === 'string' ? body.detectedArchetype : '',
      grillQuestions: Array.isArray(body.grillQuestions) ? body.grillQuestions : [],
      socraticAnswers:
        body.socraticAnswers && typeof body.socraticAnswers === 'object'
          ? body.socraticAnswers
          : {},
      byok: byokRes.byok,
    });

    return c.json({
      ok: true,
      stack: combined.stack,
      rationaleByLayer: combined.rationaleByLayer,
      tradeOffSummary: combined.tradeOffSummary,
      keyRisksMitigated: combined.keyRisksMitigated,
      qualityReport: combined.qualityReport,
      trace: combined.trace,
      model: combined.model,
      latencyMs: combined.latencyMs,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/prd (Backward-compatible endpoint upgraded with Agentic Engine)
 */
studioHarnessRouter.post('/api/studio/prd', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return c.json({ ok: false, error: 'Prompt ide proyek wajib diisi.' }, 400);
    }

    const combined = await runAgenticStackAndPrd({
      prompt,
      projectName: typeof body.projectName === 'string' ? body.projectName : '',
      detectedArchetype: typeof body.detectedArchetype === 'string' ? body.detectedArchetype : '',
      grillQuestions: Array.isArray(body.grillQuestions) ? body.grillQuestions : [],
      socraticAnswers: {
        ...(body.initialAnswers && typeof body.initialAnswers === 'object'
          ? body.initialAnswers
          : {}),
        ...(body.socraticAnswers && typeof body.socraticAnswers === 'object'
          ? body.socraticAnswers
          : {}),
      },
      byok: byokRes.byok,
    });

    return c.json({
      ok: true,
      prd: combined.prd,
      qualityReport: combined.qualityReport,
      trace: combined.trace,
      model: combined.model,
      latencyMs: combined.latencyMs,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/synthesize
 * JSON endpoint for Full Agent Bundle synthesis.
 */
studioHarnessRouter.post('/api/studio/synthesize', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    if (body.demoMode === true) {
      const result = await runDemoSynthesizeBundle({
        prompt: typeof body.prompt === 'string' ? body.prompt : '',
        scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
        projectName: typeof body.projectName === 'string' ? body.projectName : '',
        stack: body.stack && typeof body.stack === 'object' ? body.stack : undefined,
        socraticAnswers:
          body.socraticAnswers && typeof body.socraticAnswers === 'object'
            ? body.socraticAnswers
            : {},
      });
      return c.json(result);
    }
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt.length < 15) {
      return c.json(
        { ok: false, error: 'Deskripsi ide minimal 15 karakter untuk sintesis handoff.' },
        400
      );
    }

    const result = await executeFullBundleSynthesis(body, c.req.raw.headers);
    return c.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, durationMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/synthesize-stream
 * Verbose SSE streaming endpoint for Full Agent Bundle synthesis.
 */
studioHarnessRouter.post('/api/studio/synthesize-stream', async (c) => {
  const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
  if (body.demoMode === true) {
    return streamVerbosePipeline(c, (emit) =>
      runDemoSynthesizeBundle(
        {
          prompt: typeof body.prompt === 'string' ? body.prompt : '',
          scenarioId: typeof body.scenarioId === 'string' ? body.scenarioId : 'saas-crm',
          projectName: typeof body.projectName === 'string' ? body.projectName : '',
          stack: body.stack && typeof body.stack === 'object' ? body.stack : undefined,
          socraticAnswers:
            body.socraticAnswers && typeof body.socraticAnswers === 'object'
              ? body.socraticAnswers
              : {},
        },
        emit
      )
    );
  }
  const byokRes = extractByokOrFail(body);
  if (!byokRes.ok) {
    return c.json({ ok: false, code: 'BYOK_REQUIRED', error: byokRes.error }, 400);
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length < 15) {
    return c.json(
      { ok: false, error: 'Deskripsi ide minimal 15 karakter untuk sintesis handoff.' },
      400
    );
  }

  return streamVerbosePipeline(c, (emit) =>
    executeFullBundleSynthesis(body, c.req.raw.headers, emit)
  );
});

/**
 * POST /api/studio/mockup
 * Generates or refreshes an interactive HTML5 live mockup grounded in the project's IR/blueprint.
 */
studioHarnessRouter.post('/api/studio/mockup', async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const projectName =
      typeof body.projectName === 'string' && body.projectName.trim()
        ? body.projectName.trim()
        : 'Mantra Project';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const blueprint = body.blueprint && typeof body.blueprint === 'object' ? body.blueprint : {};
    const prd = typeof body.prd === 'string' ? body.prd : '';

    const entities = Array.isArray(blueprint?.contract?.entities)
      ? blueprint.contract.entities.map((e: any) => ({
          modelName: e.name || e.modelName,
          description: e.description || '',
          fields: (e.fields || []).map((f: any) => ({
            name: f.name,
            prismaType: f.type || f.prismaType || 'String',
            optional: f.required === false,
          })),
        }))
      : [];
    const endpoints = Array.isArray(blueprint?.contract?.endpoints)
      ? blueprint.contract.endpoints
      : [];

    const mockupHtml = buildLiveMockupHtmlFromIR(
      {
        projectName,
        oneLiner: prompt.slice(0, 140) || 'Interactive Live Prototype',
        appType: body.archetype || 'Fullstack Application',
        roles: ['admin', 'member'],
      },
      {
        tenancy: 'user',
        entities,
        endpoints,
        views: entities.map((e: any) => ({
          name: e.modelName,
          route: `/${String(e.modelName || '').toLowerCase()}`,
        })),
      },
      prd,
      prompt
    );

    return c.json({
      ok: true,
      mockupHtml,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/patch
 * Applies surgical changes or demo patches across bundle files.
 */
studioHarnessRouter.post('/api/studio/patch', async (c) => {
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
    const activePath = typeof body.activePath === 'string' ? body.activePath : 'PRD.md';
    const files = Array.isArray(body.files) ? body.files : [];
    const result = await runDemoOrHybridPatch({ instruction, activePath, files });
    return c.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg }, 400);
  }
});

/**
 * POST /api/studio/export-github
 * Exports bundle directly to GitHub using the caller's temporary PAT (never stored).
 */
studioHarnessRouter.post('/api/studio/export-github', async (c) => {
  try {
    const body = await c.req.json<Record<string, any>>().catch(() => ({}) as Record<string, any>);
    const token = typeof body.token === 'string' ? body.token : '';
    const repoName = typeof body.repoName === 'string' ? body.repoName : '';
    const isPrivate = Boolean(body.isPrivate);
    const description = typeof body.description === 'string' ? body.description : undefined;
    const files = Array.isArray(body.files) ? body.files : [];
    if (!token || !repoName || files.length === 0) {
      return c.json(
        { ok: false, error: 'Token GitHub, nama repo, dan daftar file wajib diisi.' },
        400
      );
    }
    const result = await exportToGitHub({ token, repoName, isPrivate, description, files });
    return c.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg }, 400);
  }
});
