import { analyzePromptIntent } from '../../src/lib/promptIntentAnalyzer.js';
import {
  applyDemoPatch,
  DEMO_SCENARIOS,
  generateDemoProject,
  pickSynergisticStack,
  resolveDemoScenario,
  type StudioGeneratedFile,
  type StudioStackSelection,
} from '../../src/lib/studioV3Engine.js';
import {
  extractDomainProfile,
  type TraceEmitter,
  type VerboseTraceEvent,
} from './agenticReasoningEngine.js';
import { applyChatPatch } from './agentic/patchEngine.js';
import { createPreviewTarGzBuffer, MAX_PREVIEW_GZIP_BYTES } from './instaboxBridge.js';

function traceEvent(
  phase: VerboseTraceEvent['phase'],
  title: string,
  detail: string,
  extra: Partial<VerboseTraceEvent> = {}
): VerboseTraceEvent {
  return {
    id: `demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    phase,
    title,
    detail,
    ...extra,
  };
}

export function runDemoInitialQuestions(params: {
  idea?: string;
  scenarioId?: string;
  focus?: string;
}) {
  const startedAt = Date.now();
  const idea = String(params.idea || '').trim();
  const demo = generateDemoProject({
    scenarioId: params.scenarioId || 'saas-crm',
    idea,
  });

  const questions = demo.socraticQuestions.map((q, idx) => ({
    id: q.id,
    label:
      ['Tenancy & Role', 'Core Workflow', 'Data & Exports', 'Integration'][idx] ||
      `Dimensi ${idx + 1}`,
    question: q.question,
    placeholder: q.defaultAnswer,
    recommendedOption: q.defaultAnswer,
    suggestedAnswers: [
      q.defaultAnswer,
      'Gunakan pendekatan minimal terlebih dahulu dan validasi lewat unit test.',
      'Tambahkan audit log dan kontrol akses per workspace secara ketat.',
    ],
  }));

  return {
    ok: true,
    isDemo: true,
    headline: `Rumuskan Spesifikasi ${demo.projectName}`,
    subheadline: `Mode Demo instan aktif — domain terdeteksi: ${demo.detectedDomain}.`,
    detectedDomain: demo.detectedDomain,
    questions,
    model: 'mantra-demo-v3',
    latencyMs: Date.now() - startedAt,
  };
}

export async function runDemoGrillMe(
  params: {
    prompt?: string;
    idea?: string;
    scenarioId?: string;
    round?: number;
    initialAnswers?: Record<string, string>;
    previousAnswers?: Record<string, string>;
  },
  onEvent?: TraceEmitter
) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const ideaText = String(params.prompt || params.idea || '').trim() || DEMO_SCENARIOS[0].idea;
  const profile = extractDomainProfile(ideaText);
  const demo = generateDemoProject({
    scenarioId: params.scenarioId || 'saas-crm',
    idea: ideaText,
  });

  emit(
    traceEvent(
      'init',
      'Mode Demo — Analisis Brief Produk',
      `Domain "${profile.domainCategory}" terdeteksi (${profile.detectedEntities.length} entitas awal).`
    )
  );
  emit(
    traceEvent(
      'tool',
      'extractDomainProfile()',
      `Tenancy: ${profile.tenancyHint} · Platform: ${profile.platforms.join(', ')}`,
      { toolName: 'extractDomainProfile' }
    )
  );

  const isRound2 = Number(params.round) === 2;
  const questions = demo.socraticQuestions.map((q, idx) => ({
    id: isRound2 ? `r2_${q.id}` : q.id,
    topic: isRound2
      ? 'Reliability & Edge Case'
      : ['Access Control', 'Domain Flow', 'Data Integrity', 'Ops'][idx] || 'Architecture',
    question: isRound2
      ? `[Lanjutan] Untuk "${demo.projectName}": bagaimana mitigasi kegagalan atau beban tinggi pada ${q.question.toLowerCase()}`
      : q.question,
    rationale:
      'Menentukan batas keamanan tenant, skema database Drizzle ORM, dan alur endpoint sejak awal.',
    impactArea: isRound2 ? 'Concurrency & Deployment' : 'Schema & API Contract',
    recommendedOption: q.defaultAnswer,
    options: [
      { label: 'Opsi A (Direkomendasikan)', detail: q.defaultAnswer },
      {
        label: 'Opsi B (Minimal)',
        detail: 'Sederhanakan ke alur dasar terlebih dahulu dengan validasi Zod ketat.',
      },
      {
        label: 'Opsi C (Enterprise)',
        detail: 'Tambahkan audit log immutable dan queue asinkron terpisah.',
      },
    ],
  }));

  emit(
    traceEvent(
      'done',
      `Grill-Me Demo Selesai (${questions.length} keputusan)`,
      'Semua asumsi inti siap diteruskan ke pemilihan Golden Stack 2026 & PRD.',
      { score: 94, durationMs: Date.now() - startedAt }
    )
  );

  return {
    ok: true,
    isDemo: true,
    round: isRound2 ? 2 : 1,
    domainProfile: profile,
    questions,
    summary: `Analisis Demo untuk ${demo.projectName} (${demo.archetype}) menyiapkan ${questions.length} keputusan arsitektur.`,
    trace,
    model: 'mantra-demo-v3',
    latencyMs: Date.now() - startedAt,
  };
}

export async function runDemoStackAndPrd(
  params: {
    prompt?: string;
    idea?: string;
    scenarioId?: string;
    projectName?: string;
    stack?: Partial<StudioStackSelection>;
    socraticAnswers?: Record<string, string>;
  },
  onEvent?: TraceEmitter
) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const ideaText = String(params.prompt || params.idea || '').trim() || DEMO_SCENARIOS[0].idea;
  const demo = generateDemoProject({
    scenarioId: params.scenarioId || 'saas-crm',
    idea: ideaText,
    projectName: params.projectName,
    stack: params.stack || null,
    socraticAnswers: params.socraticAnswers || null,
  });

  emit(
    traceEvent(
      'init',
      'Mode Demo — Menentukan 2026 Golden Stack & PRD',
      `Menyelaraskan stack ${demo.stack.frontend} + ${demo.stack.backend} + ${demo.stack.database}.`
    )
  );
  emit(
    traceEvent(
      'tool',
      'evaluateStackMatrix()',
      `Stack terpilih: ${demo.stack.frontend}, ${demo.stack.backend}, ${demo.stack.database}, ${demo.stack.auth}.`,
      { toolName: 'evaluateStackMatrix' }
    )
  );

  const rationaleByLayer = {
    frontend: `${demo.stack.frontend} memberi SSR cepat, routing type-safe, dan bundle klien minimal.`,
    backend: `${demo.stack.backend} menyatukan REST, SSE, dan oRPC OpenAPI 3.1 dalam runtime tunggal.`,
    database: `${demo.stack.database} menjaga skema dan query sepenuhnya type-safe tanpa overhead runtime berat.`,
    auth: `${demo.stack.auth} mengamankan sesi dengan cookie HttpOnly bertanda tangan HMAC.`,
    deploy: `${demo.stack.deploy} menyederhanakan isolasi container non-root pada Debian VPS.`,
  };

  emit(
    traceEvent(
      'done',
      `Stack & PRD "${demo.projectName}" Selesai`,
      `Quality score ${demo.validation.score}/100 dalam ${Date.now() - startedAt} ms.`,
      { score: demo.validation.score, durationMs: Date.now() - startedAt }
    )
  );

  return {
    ok: true,
    isDemo: true,
    projectName: demo.projectName,
    detectedArchetype: demo.archetype,
    stack: {
      ...demo.stack,
      mobile: 'Responsive Web PWA (Touch >=44px)',
    },
    rationaleByLayer,
    tradeOffSummary:
      'Memprioritaskan kesederhanaan Golden Stack 2026 (Bun + Drizzle + oRPC + TanStack Start) agar cepat dirakit agen AI namun tetap siap produksi.',
    keyRisksMitigated: [
      'Isolasi data antar tenant/pengguna melalui filter workspaceId/userId.',
      'Validasi payload end-to-end dengan Zod v4 di oRPC dan route API.',
      'Proteksi preview HTML dengan header Content-Security-Policy sandbox.',
    ],
    prd: demo.prdMarkdown,
    qualityReport: {
      score: demo.validation.score,
      passed: demo.validation.score >= 80,
      issues: [] as string[],
      strengths: demo.validation.checks.map((c) => c.label),
    },
    trace,
    model: 'mantra-demo-v3',
    latencyMs: Date.now() - startedAt,
  };
}

export async function runDemoSynthesizeBundle(
  params: {
    prompt?: string;
    idea?: string;
    scenarioId?: string;
    projectName?: string;
    stack?: Partial<StudioStackSelection>;
    socraticAnswers?: Record<string, string>;
  },
  onEvent?: TraceEmitter
) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const scenario = resolveDemoScenario(params.scenarioId || 'saas-crm');
  const ideaText = String(params.prompt || params.idea || '').trim() || scenario.idea;
  const analysis = analyzePromptIntent(ideaText);

  emit(
    traceEvent(
      'init',
      'Mode Demo — Menyintesis Cross-Builder Pack & Preview',
      'Membangun SPEC.md, DESIGN.md, HANDOFF.md, Drizzle ORM, OpenAPI 3.1, dan preview interaktif...'
    )
  );

  const suggestedStack = params.stack || pickSynergisticStack(ideaText);
  const demo = generateDemoProject({
    scenarioId: scenario.id,
    idea: ideaText,
    projectName: params.projectName,
    stack: suggestedStack,
    socraticAnswers: params.socraticAnswers || null,
  });

  const packed = createPreviewTarGzBuffer(
    [{ path: 'index.html', content: demo.mockupHtml }],
    MAX_PREVIEW_GZIP_BYTES
  );

  const files = demo.files.map((f) => ({
    key: f.path.replace(/[^a-z0-9]+/gi, '_').toLowerCase(),
    path: f.path,
    name: f.name,
    type: f.language,
    category: f.category,
    content: f.content,
    validationStatus: 'pass' as const,
  }));

  const fileMap = Object.fromEntries(files.map((f) => [f.path, f.content]));
  const durationMs = Date.now() - startedAt;

  emit(
    traceEvent(
      'done',
      `Full Demo Bundle "${demo.projectName}" Selesai (${files.length} berkas)`,
      `Skor kualitas ${demo.validation.score}% · Domain: ${analysis.domain} · Preview ${Math.ceil(packed.sizeBytes / 1024)} KB gzipped.`,
      { score: demo.validation.score, durationMs }
    )
  );

  return {
    ok: true,
    isDemo: true,
    projectName: demo.projectName,
    detectedArchetype: demo.archetype,
    meta: {
      projectName: demo.projectName,
      oneLiner: demo.oneLiner,
      appType: demo.archetype,
      techStack: demo.stack,
      entities: demo.contract.entities,
      keyFlows: demo.contract.endpoints.map((ep) => `${ep.method} ${ep.path}`),
    },
    blueprint: {
      floorplan: demo.floorplan,
      contract: demo.contract,
      architecture: demo.floorplan,
    },
    floorplan: demo.floorplan,
    contract: demo.contract,
    mockupHtml: demo.mockupHtml,
    previewGzipBytes: packed.sizeBytes,
    maxPreviewGzipBytes: MAX_PREVIEW_GZIP_BYTES,
    files,
    fileMap,
    validation: demo.validation,
    qualityReport: {
      score: demo.validation.score,
      passed: true,
      issues: [] as string[],
      strengths: demo.validation.checks.filter((c) => c.passed).map((c) => c.label),
    },
    tasks: demo.tasks,
    mcpConfig: demo.mcpConfig,
    logs: [
      `[Demo Engine] Synthesized ${demo.projectName} (${files.length} files, 0 BYOK tokens consumed).`,
      `[Cross-Builder] Includes SPEC.md, DESIGN.md, HANDOFF.md, .agent/api/openapi.yaml, and Drizzle schema.`,
      `[Preview] HTML5 sandbox bundle ready (${Math.ceil(packed.sizeBytes / 1024)} KB gzipped).`,
    ],
    trace,
    durationMs,
  };
}

export async function runDemoOrHybridPatch(params: {
  instruction: string;
  activePath?: string;
  files: StudioGeneratedFile[];
}) {
  const cleanInstruction = String(params.instruction || '').trim();
  if (!cleanInstruction) {
    throw new Error('Instruksi perubahan tidak boleh kosong.');
  }
  const filesInput = Array.isArray(params.files) ? params.files : [];
  if (filesInput.length === 0) {
    throw new Error('Tidak ada file di bundle untuk dimodifikasi.');
  }

  // First try surgical pattern patcher (handles Drizzle tables, Prisma models, UI tokens, new files)
  const surgical = await applyChatPatch(
    cleanInstruction,
    filesInput.map((f) => ({
      path: f.path,
      name: f.name,
      type: f.language || 'text',
      content: f.content,
    }))
  );

  if (surgical.patches.length > 0) {
    return {
      ok: true,
      summary: surgical.reply,
      patches: surgical.patches,
      updatedFiles: surgical.updatedFiles.map((f) => {
        const orig = filesInput.find((o) => o.path === f.path);
        return {
          path: f.path,
          name: f.name,
          language: orig?.language || (f.path.endsWith('.md') ? 'markdown' : 'typescript'),
          category: orig?.category || 'code',
          content: f.content,
        };
      }),
    };
  }

  // Fall back to deterministic target-file patch
  const fallback = applyDemoPatch(filesInput, cleanInstruction, params.activePath || 'PRD.md');
  return {
    ok: true,
    summary: fallback.summary,
    targetPath: fallback.targetPath,
    patches: [],
    updatedFiles: fallback.updatedFiles,
  };
}
