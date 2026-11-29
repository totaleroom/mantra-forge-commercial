import { Hono } from "hono";
import { callServerLLM } from "../lib/serverLlm.js";
import { auth } from "../auth.js";
import { saveActivePackForUser } from "../lib/activePackStore.js";
import {
  FORGE_META_SYS,
  EXPERT_PROMPTS,
  FORGE_ENGINEER_BASE,
  buildMetaPrompt,
  buildFilePrompt,
} from "../../src/lib/forgeEngine.js";
import {
  buildProjectIR,
  pluralizeKebab,
} from "../../src/lib/projectIR.js";
import {
  buildScaffoldBatch,
  getScaffoldFilePath,
} from "../../src/lib/scaffoldEngine.js";
import { validatePack, getValidationSummary } from "../../src/lib/validator.js";
import { checkIRConsistency } from "../../src/lib/irConsistency.js";
import { FMAP } from "../../src/data/configConstants.js";
import { buildLiveMockupHtmlFromIR } from "../lib/liveMockupBuilder.js";

export const studioHarnessRouter = new Hono();

export interface ByokPayload {
  providerId: string;
  baseUrl?: string;
  apiKey: string;
  model: string;
}

function extractByokOrFail(body: any): { ok: true; byok: ByokPayload } | { ok: false; error: string } {
  const b = body?.byok || body || {};
  const apiKey = typeof b.apiKey === "string" ? b.apiKey.trim() : "";
  const model = typeof b.model === "string" ? b.model.trim() : "";
  const baseUrl = typeof b.baseUrl === "string" ? b.baseUrl.trim() : "";
  let providerId = typeof b.providerId === "string" ? b.providerId.trim().toLowerCase() : "";

  if (!providerId && baseUrl) {
    const low = baseUrl.toLowerCase();
    if (low.includes("anthropic")) providerId = "anthropic";
    else if (low.includes("generativelanguage.googleapis")) providerId = "gemini";
    else if (low.includes("openrouter")) providerId = "openrouter";
    else if (low.includes("groq")) providerId = "groq";
    else if (low.includes("deepseek")) providerId = "deepseek";
    else if (low.includes("openai")) providerId = "openai";
    else providerId = "custom";
  }
  if (!providerId) providerId = "openai";

  if (!apiKey || !model) {
    return {
      ok: false,
      error: "Konfigurasi dan verifikasi API Key serta model AI BYOK terlebih dahulu.",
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
 * Extracts the first valid JSON object from arbitrary LLM output,
 * handling <think> blocks, markdown fences, surrounding prose, and trailing commas.
 */
export function extractJsonObject<T = any>(rawText: string): T | null {
  const withoutThink = String(rawText || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<think>[\s\S]*$/gi, "")
    .trim();

  if (!withoutThink) return null;

  const tryDirect = (candidate: string): T | null => {
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === "object" ? (parsed as T) : null;
    } catch {
      try {
        const noTrailingCommas = trimmed.replace(/,(\s*[}\]])/g, "$1");
        const parsed = JSON.parse(noTrailingCommas);
        return parsed && typeof parsed === "object" ? (parsed as T) : null;
      } catch {
        return null;
      }
    }
  };

  // 1. Direct parse
  const direct = tryDirect(withoutThink);
  if (direct) return direct;

  // 2. Markdown code fences
  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null;
  while ((fenceMatch = fenceRegex.exec(withoutThink)) !== null) {
    const parsed = tryDirect(fenceMatch[1]);
    if (parsed) return parsed;
  }

  // 3. Balanced-brace scanner (quote- and escape-aware)
  let inString = false;
  let escaped = false;
  let depth = 0;
  let startIdx = -1;

  for (let i = 0; i < withoutThink.length; i++) {
    const ch = withoutThink[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) startIdx = i;
      depth++;
    } else if (ch === "}") {
      if (depth > 0) {
        depth--;
        if (depth === 0 && startIdx !== -1) {
          const parsed = tryDirect(withoutThink.slice(startIdx, i + 1));
          if (parsed) return parsed;
          startIdx = -1;
        }
      }
    }
  }

  return null;
}

async function parseStrictJson<T>(
  rawText: string,
  byok: ByokPayload,
  retryContext?: { systemPrompt: string; userPrompt: string },
): Promise<T> {
  const first = extractJsonObject<T>(rawText);
  if (first) return first;

  const trimmed = String(rawText || "").trim();
  if (trimmed.includes("{")) {
    const repaired = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt:
        "You are a strict JSON repair formatter. Return ONLY valid raw JSON with no markdown fences or commentary.",
      userPrompt: `Convert or repair this output into valid raw JSON:\n\n${trimmed.slice(0, 6000)}`,
      maxTokens: 6144,
      temperature: 0,
      jsonMode: true,
    });

    const second = extractJsonObject<T>(repaired);
    if (second) return second;
  }

  if (retryContext) {
    const retried = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt: `CRITICAL: Do NOT explain or write long reasoning. Start immediately with { and output ONLY compact valid JSON.\n\n${retryContext.systemPrompt}`,
      userPrompt: retryContext.userPrompt,
      maxTokens: 8192,
      temperature: 0,
      jsonMode: true,
    });
    const third = extractJsonObject<T>(retried);
    if (third) return third;
  }

  const preview = trimmed.replace(/\s+/g, " ").slice(0, 140);
  throw new Error(
    `Model BYOK (${byok.model}) mengembalikan format JSON yang tidak valid.${preview ? ` Cuplikan respons: "${preview}"` : " Respons model kosong atau terpotong saat reasoning."}`,
  );
}

function buildFallbackLivingDoc(
  key: string,
  meta: any,
  ir: any,
  ideaExcerpt = "",
  decisionsText = "",
): string {
  const name = meta?.projectName || "MantraProject";
  const entities = (ir?.entities || []).map((e: any) => e.modelName).join(", ") || "CoreRecord";
  const endpoints = (ir?.endpoints || []).map((ep: any) => `- \`${ep.method} ${ep.path}\` (${ep.entity})`).join("\n") || "- `GET /api/health`";
  const stack = meta?.techStack || {};

  switch (key) {
    case "prd":
      return `---\ntitle: ${name} PRD\narchetype: ${meta?.appType || "Fullstack Application"}\n---\n\n# ${name} Product Requirements Document\n\n## 1. Executive Summary\n${meta?.oneLiner || ideaExcerpt}\n\n## 2. Architectural Decisions & Edge-Case Mitigations\n${decisionsText || `- Tenancy isolation: ${ir?.tenancy || "user"}`}\n\n## 3. Core Entities\n${entities}\n\n## 4. API Surface\n${endpoints}\n`;
    case "arch_stack":
      return `# Technology Stack (${name})\n\n- Frontend: ${stack.framework || "React + Vite"}\n- Backend: ${stack.backend || "Hono"}\n- Database: ${stack.database || "SQLite + Prisma"}\n- Auth: ${stack.auth || "Better Auth"}\n- Tenancy: ${ir?.tenancy || "user"}\n`;
    case "arch_dataflow":
      return `# Data Flow (${name})\n\n1. Client authenticates via ${stack.auth || "Better Auth"} session cookie.\n2. Requests enter ${stack.backend || "Hono"} API gateway with workspace/user scoping (${ir?.tenancy || "user"}).\n3. Validated payloads persist to ${stack.database || "SQLite + Prisma"} for entities: ${entities}.\n`;
    case "api_conventions":
      return `# Internal API Conventions (${name})\n\n- Content-Type: \`application/json\`\n- Tenancy guard: \`${ir?.tenancy || "user"}\`\n- Endpoints:\n${endpoints}\n`;
    case "design_tokens":
      return `# Design Tokens (${name})\n\n- Surface Background: \`#fcf9f8\`\n- Surface Container: \`#f6f3f2\`\n- Ink Primary: \`#1c1b1b\`\n- Primary Accent: \`#FF4400\`\n- Border Museum Gray: \`#eae7e7\`\n`;
    case "domain_glossary":
      return `# Domain Glossary (${name})\n\n- Entities: ${entities}\n- Roles: ${(meta?.roles || ["admin", "member"]).join(", ")}\n- Core Flows: ${(meta?.keyFlows || []).join(", ") || "Standard CRUD"}\n`;
    case "adr_001":
      return `# ADR-001: Pragmatic Stack & Tenancy (${name})\n\n- Status: Accepted\n- Decision: Use ${stack.backend || "Hono"} + ${stack.database || "SQLite + Prisma"} with \`${ir?.tenancy || "user"}\` tenancy isolation.\n- Rationale: Fast local/VPS execution, strict type contracts via OpenAPI 3.1, and clean agent handoff.\n`;
    default:
      return `# ${key} (${name})\n\nGrounded in Project IR entities: ${entities}.\n`;
  }
}

function buildBlueprintFromIR(ir: any, meta: any) {
  const entities = (ir?.entities || []).map((e: any) => ({
    name: e.modelName,
    description: e.description || "",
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
      { method: "GET", path: `/api/${slug}`, entity: e.modelName, auth: true },
      { method: "POST", path: `/api/${slug}`, entity: e.modelName, auth: true },
      { method: "PATCH", path: `/api/${slug}/:id`, entity: e.modelName, auth: true },
      { method: "DELETE", path: `/api/${slug}/:id`, entity: e.modelName, auth: true },
    );
  }

  const stack = meta?.techStack || {};
  const nodes = [
    {
      id: "node-client",
      type: "frontend",
      label: stack.framework || "Web Frontend",
      tech: stack.framework || "React + Vite",
      role: "UI views & state client",
      endpoints: (ir?.views || []).slice(0, 4).map((v: any) => v.route),
    },
    {
      id: "node-gateway",
      type: "backend",
      label: stack.backend || "API Gateway",
      tech: stack.backend || "Hono REST",
      role: "Validated API handlers",
      endpoints: endpoints.slice(0, 4).map((ep) => `${ep.method} ${ep.path}`),
    },
    {
      id: "node-auth",
      type: "auth",
      label: stack.auth || "Auth Guard",
      tech: stack.auth || "Better Auth",
      role: `Tenancy isolation (${ir?.tenancy || "user"})`,
      endpoints: ["/api/auth/session", "/api/auth/sign-in"],
    },
    {
      id: "node-db",
      type: "database",
      label: ir?.provider === "postgresql" ? "PostgreSQL" : "SQLite WAL",
      tech: `${ir?.provider || "sqlite"} + Prisma`,
      role: `${entities.length} relational entities`,
      endpoints: (ir?.entities || []).map((e: any) => e.modelName),
    },
  ];

  const edges = [
    { id: "e-client-api", source: "node-client", target: "node-gateway", type: "calls", label: "HTTP / JSON" },
    { id: "e-api-auth", source: "node-gateway", target: "node-auth", type: "authenticates", label: ir?.tenancy || "RBAC" },
    { id: "e-api-db", source: "node-gateway", target: "node-db", type: "queries", label: "Prisma Client" },
  ];

  return {
    id: `bp_${Date.now()}`,
    appName: meta?.projectName || ir?.projectName || "Project",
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

function buildCompletenessReport(fileMap: Record<string, string>, validationSummary: any, irConsistency: any) {
  const checks = [
    { id: "prd", label: "Product Requirements (PRD)", ready: Boolean(fileMap.prd && fileMap.prd.length > 80) },
    { id: "schema", label: "Database Schema & Project IR (Prisma + schema.md)", ready: Boolean(fileMap.prisma_schema && fileMap.schema_md && irConsistency?.valid !== false) },
    { id: "openapi", label: "OpenAPI 3.1 & API Conventions", ready: Boolean(fileMap.openapi_yaml && fileMap.api_conventions) },
    { id: "architecture", label: "System Architecture & Data Flow", ready: Boolean(fileMap.arch_stack && fileMap.arch_dataflow && fileMap.adr_001) },
    { id: "rules", label: "Agent Rules & Build Order (AGENTS.md / CLAUDE.md / 00..03)", ready: Boolean(fileMap.agents_md && fileMap.claude_md && fileMap.bo_00 && fileMap.bo_03) },
    { id: "handoff", label: "Agent Handoff & Knowledge Index", ready: Boolean(fileMap.agent_handoff && fileMap.agent_index) },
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

function deriveTasksFromSynthesis(meta: any, ir: any, fileMap: Record<string, string>, completeness: any) {
  const entities = (ir?.entities || []).map((e: any) => e.modelName);
  const endpoints = ir?.endpoints || [];
  const flows = Array.isArray(meta?.keyFlows) ? meta.keyFlows : [];

  return [
    {
      id: "task-bootstrap",
      phase: 0,
      layer: "bootstrap",
      title: `Bootstrap ${meta?.projectName || "Project"} & Environment`,
      status: fileMap.package_json && fileMap.env_example ? "done" : "todo",
      desc: "Siapkan dependensi runtime, .env, dan konfigurasi skrip sinkronisasi agen.",
    },
    {
      id: "task-schema",
      phase: 1,
      layer: "database",
      title: `Database Schema (${entities.length} Entitas + Relasi IR)`,
      status: fileMap.prisma_schema && fileMap.schema_md ? "done" : "todo",
      desc: `Model relasional: ${entities.join(", ") || "Domain entities"} dengan isolasi ${ir?.tenancy || "user"}.`,
    },
    {
      id: "task-api",
      phase: 2,
      layer: "backend",
      title: `OpenAPI 3.1 & ${endpoints.length} Resource Endpoint`,
      status: fileMap.openapi_yaml && fileMap.api_conventions ? "done" : "todo",
      desc: flows.length ? `Alur utama: ${flows.slice(0, 3).join(", ")}.` : "Kontrak API CRUD dengan validasi Zod.",
    },
    {
      id: "task-frontend",
      phase: 3,
      layer: "frontend",
      title: `UI Views (${(ir?.views || []).length} Halaman) & Design Tokens`,
      status: fileMap.design_tokens ? "done" : "todo",
      desc: `Komponen UI selaras dengan .agent/design-system/tokens.md dan skema API.`,
    },
    {
      id: "task-handoff",
      phase: 4,
      layer: "handoff",
      title: `Verifikasi Handoff Pack (${completeness.score}% Lengkap)`,
      status: completeness.score >= 85 ? "done" : "todo",
      desc: "Koneksikan coding agent melalui MCP Streamable HTTP (/mcp) atau ACP (/api/acp).",
    },
  ];
}

/**
 * POST /api/studio/initial-questions
 * Uses the user's BYOK AI model to determine opening discovery questions dynamically.
 */
studioHarnessRouter.post("/api/studio/initial-questions", async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: "BYOK_REQUIRED", error: byokRes.error }, 400);
    }
    const { byok } = byokRes;
    const idea = typeof body.idea === "string" ? body.idea.trim() : "";
    const focus = typeof body.focus === "string" ? body.focus.trim() : "";

    const sysPrompt = `You are a Principal Software Architect running Grill-Me initial discovery inside a commercial BYOK Specification & Agent Handoff Harness.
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
      ? `User initial idea draft:\n"${idea}"\n${focus ? `Focus: ${focus}\n` : ""}Generate 4 tailored discovery questions grounded in this exact domain.`
      : `The user is starting a new software specification from scratch.${focus ? ` Focus area: ${focus}.` : ""} Generate 4 high-leverage discovery questions to extract problem, users, core data entities, and workflow.`;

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

    const parsed = await parseStrictJson<{
      headline?: string;
      subheadline?: string;
      detectedDomain?: string;
      questions?: any[];
    }>(raw, byok, { systemPrompt: sysPrompt, userPrompt });

    const questions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 6) : [];
    if (questions.length === 0) {
      throw new Error("Model BYOK tidak menghasilkan pertanyaan awal.");
    }

    return c.json({
      ok: true,
      headline: parsed.headline || "Rumuskan Spesifikasi Aplikasi Anda",
      subheadline: parsed.subheadline || "Pertanyaan awal dihasilkan dinamis oleh model BYOK aktif.",
      detectedDomain: parsed.detectedDomain || "Custom Architecture",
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
 * Uses BYOK AI model to analyze the user's idea + initial answers and generate deep Socratic deliberation questions.
 */
studioHarnessRouter.post("/api/studio/socratic", async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: "BYOK_REQUIRED", error: byokRes.error }, 400);
    }
    const { byok } = byokRes;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < 15) {
      return c.json({ ok: false, error: "Deskripsi ide minimal 15 karakter." }, 400);
    }

    const round = Number(body.round) === 2 ? 2 : 1;
    const initialAnswers = body.initialAnswers && typeof body.initialAnswers === "object"
      ? body.initialAnswers
      : {};
    const previousAnswers = body.previousAnswers && typeof body.previousAnswers === "object"
      ? body.previousAnswers
      : {};
    const answersStr = Object.entries({ ...initialAnswers, ...previousAnswers })
      .filter(([, v]) => String(v || "").trim())
      .map(([k, v]) => `- ${k}: ${v}`)
      .join("\n");

    const sysPrompt = `You are a Principal Systems Architect conducting a relentless Grill-Me Architectural Interrogation (Round ${round}).
Walk down every unresolved branch of the architecture tree (Data/Schema, Auth/Tenancy, State/Concurrency, Failure Modes & Edge Cases, MVP Scope).
For EVERY question:
- Specify "affects" (which layer/artifact it changes, e.g. "Prisma Schema & Tenancy").
- Specify "edgeCaseRisk" (what breaks in production if decided carelessly).
- Provide 3 concrete options where EXACTLY ONE option has "recommended": true (your recommended default with trade-off rationale).
${round === 2 ? "Because this is Round 2, do NOT repeat questions already answered; drill strictly deeper into edge cases, concurrency, error recovery, and authorization boundaries." : ""}
Return ONLY valid raw JSON:
{
  "projectName": "Concise PascalCase or clean product name",
  "detectedArchetype": "Specific domain classification",
  "refinedIntent": "Crisp 2-4 sentence architectural specification preserving user intent",
  "recommendedStack": {
    "framework": "React + Vite",
    "backend": "Hono",
    "database": "SQLite",
    "auth": "Better Auth"
  },
  "questions": [
    {
      "id": "${round === 2 ? "q_r2_1" : "q_1"}",
      "category": "architecture | storage | auth | scale | ai",
      "affects": "Schema, API & Tenancy",
      "question": "Specific architectural trade-off question in Indonesian",
      "explanation": "Why this decision changes schema, API, or deployment",
      "edgeCaseRisk": "Concrete production failure mode if left ambiguous",
      "options": [
        { "label": "Option 1", "value": "opt_1", "description": "Concrete trade-off", "recommended": true },
        { "label": "Option 2", "value": "opt_2", "description": "Concrete trade-off", "recommended": false },
        { "label": "Option 3", "value": "opt_3", "description": "Concrete trade-off", "recommended": false }
      ]
    }
  ]
}
Generate ${round === 2 ? "3 to 4" : "4 to 5"} sharp, concise questions tailored strictly to this user's domain. Keep internal reasoning ultra-brief and return ONLY compact valid JSON.`;

    const userPrompt = `IDEA:\n${prompt}\n\n${round === 2 ? "PRIOR GRILL DECISIONS" : "DISCOVERY ANSWERS"}:\n${answersStr || "None"}`;
    const raw = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 6144,
      temperature: 0.25,
      jsonMode: true,
    });

    const parsed = await parseStrictJson<{
      projectName?: string;
      detectedArchetype?: string;
      refinedIntent?: string;
      recommendedStack?: Record<string, string>;
      questions?: any[];
    }>(raw, byok, { systemPrompt: sysPrompt, userPrompt });

    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
    if (questions.length === 0) {
      throw new Error("Model BYOK gagal menghasilkan daftar pertanyaan Socratic.");
    }

    return c.json({
      ok: true,
      round,
      projectName: parsed.projectName || "MantraProject",
      detectedArchetype: parsed.detectedArchetype || "Custom Fullstack System",
      refinedIntent: parsed.refinedIntent || prompt,
      recommendedStack: parsed.recommendedStack || {},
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
 * POST /api/studio/prd
 * Synthesizes a project-specific Markdown PRD using the user's BYOK AI model.
 */
studioHarnessRouter.post("/api/studio/prd", async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: "BYOK_REQUIRED", error: byokRes.error }, 400);
    }
    const { byok } = byokRes;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) {
      return c.json({ ok: false, error: "Prompt ide proyek wajib diisi." }, 400);
    }

    const initialAnswers = body.initialAnswers && typeof body.initialAnswers === "object"
      ? body.initialAnswers
      : {};
    const socraticAnswers = body.socraticAnswers && typeof body.socraticAnswers === "object"
      ? body.socraticAnswers
      : {};
    const grillQuestions = Array.isArray(body.grillQuestions) ? body.grillQuestions : [];
    const projectName = typeof body.projectName === "string" && body.projectName.trim()
      ? body.projectName.trim()
      : "Project";
    const archetype = typeof body.detectedArchetype === "string" && body.detectedArchetype.trim()
      ? body.detectedArchetype.trim()
      : "Fullstack Application";

    const questionLookup = new Map<string, any>();
    for (const q of grillQuestions) {
      if (q?.id) questionLookup.set(String(q.id), q);
    }

    const answersText = Object.entries({ ...initialAnswers, ...socraticAnswers })
      .filter(([, v]) => String(v || "").trim())
      .map(([k, v]) => {
        const q = questionLookup.get(k);
        return q?.question
          ? `- [${q.affects || q.category || k}] ${q.question} => Decision: ${v}${q.edgeCaseRisk ? ` (Risk mitigated: ${q.edgeCaseRisk})` : ""}`
          : `- ${k}: ${v}`;
      })
      .join("\n");

    const prdMarkdown = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt: EXPERT_PROMPTS.docs,
      userPrompt: `Write a complete, ship-ready Product Requirements Document (PRD) in Markdown with YAML frontmatter for:
Project Name: ${projectName}
Domain Archetype: ${archetype}
Idea: ${prompt}
Grill-Me Architecture Deliberation Decisions:
${answersText || "- Use best-practice pragmatic architecture matching the domain."}

Include:
1. Executive Summary & Target Personas
2. Architectural Decisions & Edge-Case Mitigations (Markdown table referencing the Grill-Me decisions above)
3. Core Entities & Domain Boundaries
4. MVP Functional Requirements (P0/P1/P2)
5. Non-Functional, Auth/Tenancy & Security Requirements
6. Acceptance & Handoff Exit Criteria`,
      maxTokens: 4096,
      temperature: 0.25,
    });

    const finalPrd =
      prdMarkdown && prdMarkdown.trim().length > 40
        ? prdMarkdown
        : buildFallbackLivingDoc(
            "prd",
            {
              projectName,
              appType: archetype,
              oneLiner: prompt,
              techStack: {},
            },
            { tenancy: "user", entities: [], endpoints: [] },
            prompt,
            answersText,
          );

    return c.json({
      ok: true,
      prd: finalPrd,
      model: byok.model,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, latencyMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/synthesize
 * Full BYOK Documentation & Agent Handoff Harness:
 * Meta JSON -> ProjectIR -> Deterministic Scaffold + OpenAPI 3.1 -> Living Docs -> Cross-file Validation + Completeness + Active Pack Sync.
 */
studioHarnessRouter.post("/api/studio/synthesize", async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const byokRes = extractByokOrFail(body);
    if (!byokRes.ok) {
      return c.json({ ok: false, code: "BYOK_REQUIRED", error: byokRes.error }, 400);
    }
    const { byok } = byokRes;
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < 15) {
      return c.json({ ok: false, error: "Deskripsi ide minimal 15 karakter untuk sintesis handoff." }, 400);
    }

    const mode = body.mode === "agent" ? "agent" : "app";
    const stackPreferences = body.stackPreferences && typeof body.stackPreferences === "object"
      ? body.stackPreferences
      : {};
    const prdInput = typeof body.prd === "string" ? body.prd.trim() : "";
    const socraticAnswers = body.socraticAnswers && typeof body.socraticAnswers === "object"
      ? body.socraticAnswers
      : {};

    const tags = {
      frontend: stackPreferences.frontend ? [stackPreferences.frontend] : ["React + Vite"],
      backend: stackPreferences.backend ? [stackPreferences.backend] : ["Hono"],
      database: Array.isArray(stackPreferences.databases) && stackPreferences.databases.length
        ? stackPreferences.databases
        : ["SQLite", "Prisma"],
      auth: stackPreferences.auth ? [stackPreferences.auth] : ["Better Auth"],
      appType: stackPreferences.appType ? [stackPreferences.appType] : ["SaaS"],
      scale: stackPreferences.scale ? [stackPreferences.scale] : ["100–1k"],
    };

    const enrichedIdea = [
      prompt,
      Object.keys(socraticAnswers).length
        ? `\n\nArchitecture Decisions:\n${Object.entries(socraticAnswers).map(([k, v]) => `- ${k}: ${v}`).join("\n")}`
        : "",
      prdInput ? `\n\nApproved PRD Excerpt:\n${prdInput.slice(0, 1800)}` : "",
    ].join("");

    // Stage 1: Synthesize ProjectMeta via BYOK LLM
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
    });

    const parsedMeta = await parseStrictJson<any>(rawMeta, byok, {
      systemPrompt: FORGE_META_SYS,
      userPrompt: metaUserPrompt,
    });
    const meta: any = {
      projectName: typeof body.projectName === "string" && body.projectName.trim()
        ? body.projectName.trim()
        : parsedMeta.projectName || "Project",
      oneLiner: parsedMeta.oneLiner || prompt.slice(0, 120),
      appType: parsedMeta.appType || tags.appType[0],
      tenancy: parsedMeta.tenancy,
      isMultiTenant: parsedMeta.isMultiTenant ?? (parsedMeta.tenancy === "workspace"),
      isAgent: mode === "agent",
      techStack: {
        framework: tags.frontend[0],
        backend: tags.backend[0],
        database: tags.database[0],
        auth: tags.auth[0],
        apiProto: "REST",
        ...(parsedMeta.techStack || {}),
      },
      entities: Array.isArray(parsedMeta.entities) ? parsedMeta.entities : [],
      roles: Array.isArray(parsedMeta.roles) && parsedMeta.roles.length ? parsedMeta.roles : ["admin", "member"],
      coreFeatures: Array.isArray(parsedMeta.coreFeatures) ? parsedMeta.coreFeatures : [],
      keyFlows: Array.isArray(parsedMeta.keyFlows) ? parsedMeta.keyFlows : [],
      constraints: Array.isArray(parsedMeta.constraints) ? parsedMeta.constraints : [],
      tags,
    };

    // Stage 2: Build Project IR + Deterministic Handoff Scaffold
    meta.projectIR = buildProjectIR(meta, tags);

    const scaffoldKeys = [
      "agent_handoff",
      "knowledge_handover",
      "agent_index",
      "prisma_schema",
      "schema_md",
      "openapi_yaml",
      "bo_00",
      "bo_01",
      "bo_02",
      "bo_03",
      "agents_md",
      "claude_md",
      "cursor_mdc",
      "cursorrules",
      "windsurf_rules",
      "clinerules",
      "copilot_instructions",
      "gemini_md",
      "package_json",
      "tsconfig_json",
      "env_example",
      "git_ignore",
      "sync_script",
      "mcp_server",
      "server_routes_resource",
      "api_client",
      "src_resource_list",
      "ci_workflow",
      "vitest_smoke",
    ];

    const fileMap: Record<string, string> = {
      ...(buildScaffoldBatch(scaffoldKeys, meta, tags, enrichedIdea) as Record<string, string>),
    };
    if (prdInput) {
      fileMap.prd = prdInput;
    }

    // Stage 3: Generate core living docs via BYOK AI grounded in ProjectIR
    const llmDocSpecs = [
      ...(prdInput ? [] : [{ key: "prd", role: "docs", maxT: 2200 }]),
      { key: "arch_stack", role: "docs", maxT: 1800 },
      { key: "arch_dataflow", role: "docs", maxT: 2000 },
      { key: "api_conventions", role: "api", maxT: 2200 },
      { key: "design_tokens", role: "ui", maxT: 1800 },
      { key: "domain_glossary", role: "docs", maxT: 1800 },
      { key: "adr_001", role: "docs", maxT: 1800 },
    ];

    const docWarnings: string[] = [];
    // Run Stage 3 living docs in parallel with bounded timeout + deterministic IR fallback
    // so slow reasoning models never trigger gateway 504 timeouts or incomplete packs.
    const settled = await Promise.allSettled(
      llmDocSpecs.map(async (spec) => {
        const content = await callServerLLM({
          providerId: byok.providerId,
          customBase: byok.baseUrl,
          apiKey: byok.apiKey,
          model: byok.model,
          systemPrompt: EXPERT_PROMPTS[spec.role as keyof typeof EXPERT_PROMPTS] || FORGE_ENGINEER_BASE,
          userPrompt: buildFilePrompt(spec.key, meta, enrichedIdea, tags, null, {
            schema_md: fileMap.schema_md,
            openapi_yaml: fileMap.openapi_yaml,
          }),
          maxTokens: Math.max(spec.maxT, 3200),
          temperature: 0.2,
          timeoutMs: 28000,
        });
        if (content && content.trim().length > 40) {
          fileMap[spec.key] = content;
        } else {
          fileMap[spec.key] = buildFallbackLivingDoc(spec.key, meta, meta.projectIR, enrichedIdea);
          docWarnings.push(`${spec.key}: menggunakan fallback IR (respons model kosong)`);
        }
        return spec.key;
      }),
    );

    settled.forEach((res, idx) => {
      if (res.status === "rejected") {
        const failedKey = llmDocSpecs[idx]?.key || "doc";
        const reason = res.reason instanceof Error ? res.reason.message : String(res.reason);
        fileMap[failedKey] = buildFallbackLivingDoc(failedKey, meta, meta.projectIR, enrichedIdea);
        docWarnings.push(`${failedKey}: fallback IR (${reason})`);
      }
    });

    // Re-compile IDE rules now that full living docs exist
    Object.assign(
      fileMap,
      buildScaffoldBatch(
        ["agents_md", "claude_md", "cursor_mdc", "windsurf_rules", "clinerules"],
        meta,
        tags,
        enrichedIdea,
        fileMap,
      ),
    );

    // Stage 4: Validate contracts, compute completeness, build IR-driven Live Mockup & derive tasks
    const validation = validatePack(fileMap, meta);
    const validationSummary = getValidationSummary(validation);
    const irConsistency = checkIRConsistency(fileMap, meta, tags);
    const completeness = buildCompletenessReport(fileMap, validationSummary, irConsistency);
    const blueprint = buildBlueprintFromIR(meta.projectIR, meta);
    const tasks = deriveTasksFromSynthesis(meta, meta.projectIR, fileMap, completeness);
    const mockupHtml = buildLiveMockupHtmlFromIR(meta, meta.projectIR, fileMap.prd || prdInput);

    // Sync active pack for authenticated user so MCP & ACP immediately reflect this pack
    try {
      const session = await auth.api.getSession({ headers: c.req.raw.headers });
      if (session?.user?.id) {
        saveActivePackForUser(session.user.id, {
          projectName: meta.projectName,
          idea: prompt,
          meta: { ...meta, tags },
          files: fileMap,
        });
      }
    } catch {
      // Optional sync for guest users
    }

    const valMap = validation as Record<string, any>;
    const valSummary = validationSummary as any;

    const files = [
      ...Object.entries(fileMap).map(([key, content]) => {
        const filePath = getScaffoldFilePath(key, meta, tags) || FMAP[key]?.fn || key;
        const name = filePath.split("/").pop() || filePath;
        const type = filePath.endsWith(".md") || filePath.endsWith(".mdc")
          ? "markdown"
          : filePath.endsWith(".json")
          ? "json"
          : "code";
        return {
          key,
          path: filePath,
          name,
          type,
          content,
          validationStatus: valMap[key]?.status || "pass",
        };
      }),
      {
        key: "mockup_html",
        path: "mockup/index.html",
        name: "index.html",
        type: "code",
        content: mockupHtml,
        validationStatus: "pass",
      },
    ];

    const durationMs = Date.now() - startedAt;
    const logs = [
      `[BYOK Harness] Model ${byok.model} synthesized ${meta.projectName} (${meta.projectIR.entities.length} IR entities, tenancy=${meta.projectIR.tenancy}).`,
      `[Scaffold + OpenAPI] Generated ${files.length} files including prisma/schema.prisma and .agent/api/openapi.yaml.`,
      `[Live Mockup] Rendered interactive IR-grounded HTML5 prototype (${meta.projectIR.entities.length} data modules).`,
      `[Validator] Quality score ${valSummary.score ?? valSummary.passRate ?? 0}% (${valSummary.passed}/${valSummary.total} pass) | Handoff completeness ${completeness.score}%.`,
      ...(docWarnings.length ? [`[Partial Warning] ${docWarnings.join(" | ")}`] : []),
    ];

    return c.json({
      ok: true,
      projectName: meta.projectName,
      detectedArchetype: meta.appType,
      meta,
      projectIR: meta.projectIR,
      blueprint,
      mockupHtml,
      files,
      fileMap,
      validation,
      validationSummary,
      irConsistency,
      completeness,
      tasks,
      logs,
      durationMs,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return c.json({ ok: false, error: msg, durationMs: Date.now() - startedAt }, 400);
  }
});

/**
 * POST /api/studio/mockup
 * Generates or refreshes an interactive HTML5 live mockup grounded in the project's IR/blueprint.
 */
studioHarnessRouter.post("/api/studio/mockup", async (c) => {
  const startedAt = Date.now();
  try {
    const body = await c.req.json().catch(() => ({}));
    const projectName = typeof body.projectName === "string" && body.projectName.trim()
      ? body.projectName.trim()
      : "Mantra Project";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const blueprint = body.blueprint && typeof body.blueprint === "object" ? body.blueprint : {};
    const prd = typeof body.prd === "string" ? body.prd : "";

    const entities = Array.isArray(blueprint?.contract?.entities)
      ? blueprint.contract.entities.map((e: any) => ({
          modelName: e.name || e.modelName,
          description: e.description || "",
          fields: (e.fields || []).map((f: any) => ({
            name: f.name,
            prismaType: f.type || f.prismaType || "String",
            optional: f.required === false,
          })),
        }))
      : [];
    const endpoints = Array.isArray(blueprint?.contract?.endpoints) ? blueprint.contract.endpoints : [];

    const mockupHtml = buildLiveMockupHtmlFromIR(
      {
        projectName,
        oneLiner: prompt.slice(0, 140) || "Interactive Live Prototype",
        appType: body.archetype || "Fullstack Application",
        roles: ["admin", "member"],
      },
      {
        tenancy: "user",
        entities,
        endpoints,
        views: entities.map((e: any) => ({ name: e.modelName, route: `/${String(e.modelName || "").toLowerCase()}` })),
      },
      prd,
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
