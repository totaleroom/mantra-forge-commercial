import { callServerLLM } from './serverLlm.js';
import { EXPERT_PROMPTS } from '../../src/lib/forgeEngine.js';

export interface ByokPayload {
  providerId: string;
  baseUrl?: string;
  apiKey: string;
  model: string;
}

export type TracePhase = 'init' | 'tool' | 'thinking' | 'loop' | 'validate' | 'done' | 'error';

export interface VerboseTraceEvent {
  id: string;
  ts: string;
  phase: TracePhase;
  title: string;
  detail: string;
  toolName?: string;
  iteration?: number;
  score?: number;
  durationMs?: number;
}

export type TraceEmitter = (event: VerboseTraceEvent) => void;

export interface DomainProfile {
  domainCategory: string;
  suggestedProjectName: string;
  platforms: string[];
  tenancyHint: 'workspace' | 'user';
  signals: {
    needsMobile: boolean;
    needsRealtime: boolean;
    needsOffline: boolean;
    needsPayments: boolean;
    needsFileImportExport: boolean;
    needsSchedulingOrCalendar: boolean;
    needsComplianceOrAudit: boolean;
    needsMultiTenant: boolean;
  };
  detectedEntities: string[];
  ambiguityHotspots: string[];
}

export interface StackMatrixToolOutput {
  recommendedBaseline: {
    frontend: string;
    backend: string;
    database: string;
    auth: string;
    mobile: string;
    deploy: string;
  };
  candidateOptions: Record<string, string[]>;
  constraintsSummary: string[];
}

export interface AuditReport {
  score: number;
  passed: boolean;
  issues: string[];
  strengths: string[];
}

function makeTraceEvent(
  phase: TracePhase,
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

/**
 * Extracts the first valid JSON object from arbitrary LLM output,
 * handling <think> blocks, markdown fences, surrounding prose, and trailing commas.
 */
export function extractJsonObject<T = any>(rawText: string): T | null {
  const withoutThink = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trim();

  if (!withoutThink) return null;

  const tryDirect = (candidate: string): T | null => {
    const trimmed = candidate.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' ? (parsed as T) : null;
    } catch {
      try {
        const noTrailingCommas = trimmed.replace(/,(\s*[}\]])/g, '$1');
        const parsed = JSON.parse(noTrailingCommas);
        return parsed && typeof parsed === 'object' ? (parsed as T) : null;
      } catch {
        return null;
      }
    }
  };

  const direct = tryDirect(withoutThink);
  if (direct) return direct;

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let fenceMatch: RegExpExecArray | null;
  while ((fenceMatch = fenceRegex.exec(withoutThink)) !== null) {
    const parsed = tryDirect(fenceMatch[1]);
    if (parsed) return parsed;
  }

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
    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') {
      if (depth === 0) startIdx = i;
      depth++;
    } else if (ch === '}') {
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

export async function parseStrictJsonWithRepair<T>(
  rawText: string,
  byok: ByokPayload,
  retryContext?: { systemPrompt: string; userPrompt: string },
  emit?: TraceEmitter
): Promise<T> {
  const first = extractJsonObject<T>(rawText);
  if (first) return first;

  const trimmed = String(rawText || '').trim();
  if (trimmed.includes('{')) {
    emit?.(
      makeTraceEvent(
        'tool',
        'Tool JSON Repair aktif',
        'Respons model memiliki format JSON tidak sempurna — menjalankan tool perbaikan otomatis.',
        { toolName: 'repair_json_schema' }
      )
    );
    const repaired = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt:
        'You are a strict JSON repair formatter. Return ONLY valid raw JSON with no markdown fences or commentary.',
      userPrompt: `Convert or repair this output into valid raw JSON:\n\n${trimmed.slice(0, 7000)}`,
      maxTokens: 6144,
      temperature: 0,
      jsonMode: true,
    });

    const second = extractJsonObject<T>(repaired);
    if (second) return second;
  }

  if (retryContext) {
    emit?.(
      makeTraceEvent(
        'loop',
        'Retry terstruktur untuk output JSON',
        'Meminta ulang model menghasilkan JSON ringkas tanpa blok reasoning panjang.',
        { iteration: 2 }
      )
    );
    const retried = await callServerLLM({
      providerId: byok.providerId,
      customBase: byok.baseUrl,
      apiKey: byok.apiKey,
      model: byok.model,
      systemPrompt: `CRITICAL: Do NOT write lengthy prose. Start immediately with { and output ONLY compact valid JSON.\n\n${retryContext.systemPrompt}`,
      userPrompt: retryContext.userPrompt,
      maxTokens: 8192,
      temperature: 0,
      jsonMode: true,
    });
    const third = extractJsonObject<T>(retried);
    if (third) return third;
  }

  const preview = trimmed.replace(/\s+/g, ' ').slice(0, 140);
  throw new Error(
    `Model BYOK (${byok.model}) mengembalikan format JSON yang tidak valid.${preview ? ` Cuplikan respons: "${preview}"` : ' Respons model kosong atau terpotong saat reasoning.'}`
  );
}

/**
 * TOOL 1: Deterministic general-purpose domain & constraint extractor.
 * Works across ANY software domain without hardcoding a single vertical.
 */
export function extractDomainProfile(
  prompt: string,
  answers: Record<string, string> = {},
  explicitProjectName = ''
): DomainProfile {
  const combined = `${prompt}\n${Object.values(answers || {}).join('\n')}`;
  const low = combined.toLowerCase();

  let domainCategory = 'General Fullstack SaaS';
  if (
    /(klinik|pasien|dokter|rekam medis|telemed|apotek|clinic|patient|hospital|health|vet|hewan)/i.test(
      low
    )
  ) {
    domainCategory = 'Healthcare & Clinic Management';
  } else if (
    /(kasir|pos\b|point of sale|kedai|restoran|cafe|kopi|stok|inventori|warehouse|gudang)/i.test(
      low
    )
  ) {
    domainCategory = 'Retail POS & Inventory Operations';
  } else if (
    /(e-commerce|ecommerce|marketplace|toko online|checkout|keranjang|cart|catalog|vendor|seller)/i.test(
      low
    )
  ) {
    domainCategory = 'E-Commerce & Marketplace';
  } else if (
    /(fintech|ledger|akuntansi|invoice|pembayaran|wallet|dompet|payroll|rekening|billing|subscription)/i.test(
      low
    )
  ) {
    domainCategory = 'Fintech & Billing Ledger';
  } else if (/(lms|kursus|course|siswa|student|quiz|kelas|sekolah|edtech|learning)/i.test(low)) {
    domainCategory = 'EdTech & Learning Platform';
  } else if (
    /(logistik|armada|fleet|pengiriman|kurir|shipment|delivery|tracking paket|rute)/i.test(low)
  ) {
    domainCategory = 'Logistics & Fleet Operations';
  } else if (/(booking|reservasi|jadwal|appointment|hotel|ruangan|salon|ticketing)/i.test(low)) {
    domainCategory = 'Booking & Scheduling Platform';
  } else if (
    /(gantt|predecessor|milestone|kanban|sprint|project management|project tracking|task tracker)/i.test(
      low
    )
  ) {
    domainCategory = 'Project Management & Scheduling';
  } else if (/(crm|lead|pipeline|sales|pelanggan|support ticket|helpdesk)/i.test(low)) {
    domainCategory = 'CRM & Customer Operations';
  } else if (
    /(ai agent|mcp|workflow automation|rag|chatbot|llm|developer tool|cli|sdk)/i.test(low)
  ) {
    domainCategory = 'AI & Developer Platform';
  }

  const needsMobile =
    /(android|ios|mobile|flutter|react native|expo|tablet|live activit|push notif|pwa)/i.test(low);
  const needsRealtime =
    /(realtime|real-time|live|websocket|chat|notif|kolaborasi|collaborat|sync|timer|countdown)/i.test(
      low
    );
  const needsOffline = /(offline|local-first|sync ketika online|tanpa internet|pwa)/i.test(low);
  const needsPayments =
    /(payment|bayar|qris|midtrans|xendit|mayar|stripe|polar|invoice|langganan|subscription|checkout)/i.test(
      low
    );
  const needsFileImportExport =
    /(import|export|csv|xlsx|excel|pdf|xml|mpp|backup|restore|upload)/i.test(low);
  const needsSchedulingOrCalendar =
    /(calendar|kalender|gantt|jadwal|booking|schedule|timeline|slot|shift)/i.test(low);
  const needsComplianceOrAudit =
    /(audit|log|rekam medis|encrypted|enkripsi|keuangan|ledger|rbac|role|permission|compliance)/i.test(
      low
    );
  const needsMultiTenant =
    /(multi-tenant|multi tenant|workspace|cabang|branch|organisasi|organization|tim|team|perusahaan|outlet|vendor)/i.test(
      low
    );

  const platforms: string[] = ['Web Desktop & Mobile Responsive'];
  if (/(android|ios|react native|expo|flutter)/i.test(low))
    platforms.push('Mobile (Android & iOS)');
  if (/tablet/i.test(low)) platforms.push('Tablet');
  if (/(desktop app|electron|tauri)/i.test(low)) platforms.push('Desktop App');

  // Derive a clean project name if not explicitly provided
  let suggestedProjectName = explicitProjectName.trim();
  if (!suggestedProjectName) {
    const headingMatch = prompt.match(
      /^#\s*(?:BUILD\s+A\s+.*?-\s*)?([A-Za-z0-9][A-Za-z0-9\s-]{2,40})/m
    );
    if (headingMatch?.[1]) {
      suggestedProjectName = headingMatch[1].trim();
    } else {
      const words = prompt
        .replace(/[#*_`>[\]()]/g, ' ')
        .split(/\s+/)
        .filter(
          (w) =>
            w.length >= 3 &&
            !/^(buat|buatkan|saya|ingin|aplikasi|sistem|platform|untuk|yang|dengan|build|create|app)$/i.test(
              w
            )
        )
        .slice(0, 3);
      suggestedProjectName = words.length
        ? words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
        : 'Mantra Workspace App';
    }
  }

  // Extract domain entity hints
  const entityCandidates: Array<[RegExp, string]> = [
    [/(proyek|project)/i, 'Project'],
    [/(tugas|task|subtask|aktivitas)/i, 'Task'],
    [/(pasien|patient)/i, 'Patient'],
    [/(dokter|doctor|praktisi)/i, 'Practitioner'],
    [/(janji|appointment|booking|reservasi)/i, 'Appointment'],
    [/(produk|product|menu|item|katalog)/i, 'Product'],
    [/(pesanan|order|transaksi|transaction)/i, 'Order'],
    [/(pelanggan|customer|client|member)/i, 'Customer'],
    [/(inventori|inventory|stok|stock|gudang|warehouse)/i, 'InventoryItem'],
    [/(cabang|outlet|branch|store)/i, 'Branch'],
    [/(faktur|invoice|pembayaran|payment|billing)/i, 'Invoice'],
    [/(kursus|course|modul|lesson)/i, 'Course'],
    [/(pengiriman|shipment|delivery|armada|vehicle)/i, 'Shipment'],
    [/(tiket|ticket|issue)/i, 'Ticket'],
    [/(dokumen|document|file|attachment)/i, 'Document'],
    [/(laporan|report|audit)/i, 'AuditLog'],
  ];
  const detectedEntities = entityCandidates
    .filter(([rx]) => rx.test(low))
    .map(([, name]) => name)
    .slice(0, 7);
  if (detectedEntities.length === 0) {
    detectedEntities.push('Workspace', 'Record', 'ActivityLog');
  }

  const ambiguityHotspots: string[] = [
    needsMultiTenant
      ? 'Isolasi data antar organisasi/cabang/workspace & struktur peran (RBAC)'
      : 'Batas kepemilikan data personal vs kolaborasi tim',
    'Skema entitas inti, validasi aturan bisnis, dan integritas transaksi',
    needsMobile
      ? 'Strategi lintas-platform (Web + Mobile native/PWA) & sinkronisasi notifikasi'
      : 'Target perangkat utama, responsivitas, dan alur UX inti',
  ];
  if (needsPayments)
    ambiguityHotspots.push('Integrasi payment gateway, idempotensi webhook, dan status transaksi');
  if (needsFileImportExport)
    ambiguityHotspots.push('Validasi format import/export file dan penanganan error parsial');
  if (needsRealtime || needsOffline)
    ambiguityHotspots.push('Sinkronisasi real-time/offline dan resolusi konflik data');

  return {
    domainCategory,
    suggestedProjectName,
    platforms,
    tenancyHint: needsMultiTenant ? 'workspace' : 'user',
    signals: {
      needsMobile,
      needsRealtime,
      needsOffline,
      needsPayments,
      needsFileImportExport,
      needsSchedulingOrCalendar,
      needsComplianceOrAudit,
      needsMultiTenant,
    },
    detectedEntities,
    ambiguityHotspots,
  };
}

/**
 * TOOL 2: Deterministic stack evaluation matrix builder.
 * Gives ANY model (small or frontier) concrete, realistic options + constraints before it picks the stack.
 */
export function evaluateStackMatrix(
  profile: DomainProfile,
  answers: Record<string, string> = {}
): StackMatrixToolOutput {
  const answerBlob = Object.values(answers || {})
    .join(' ')
    .toLowerCase();
  const wantsPostgres =
    /(postgres|postgresql|supabase|neon|multi-tenant|tinggi|scale|cabang|enterprise|concurrent|realtime)/i.test(
      answerBlob
    ) ||
    profile.signals.needsMultiTenant ||
    profile.signals.needsPayments;
  const wantsNativeMobile =
    profile.signals.needsMobile && !/(pwa saja|web saja|web responsive saja)/i.test(answerBlob);
  const wantsDockerVps = /(vps|docker|debian|self-host|caddy)/i.test(answerBlob) || true;

  const recommendedBaseline = {
    frontend: wantsNativeMobile
      ? 'TanStack Start + React 19 + Base UI + Tailwind 4'
      : 'TanStack Start + React 19 + Base UI + Tailwind 4',
    backend: 'Bun + Hono 5 + oRPC + OpenAPI 3.1',
    database: wantsPostgres
      ? 'PostgreSQL + Drizzle ORM (dengan transaksi & index teroptimasi)'
      : 'SQLite WAL (bun:sqlite) + Drizzle ORM (mudah migrasi ke PostgreSQL)',
    auth: 'Better-Auth (Signed HttpOnly Session Cookie + RBAC & Aktivasi User)',
    mobile: wantsNativeMobile
      ? 'Expo (React Native) berbagi kontrak oRPC & tipe TypeScript dengan Web'
      : 'Responsive Web PWA (Mobile-First, instalabel di Android & iOS)',
    deploy: wantsDockerVps
      ? 'Docker (oven/bun:1-slim) + Caddy VPS + Adaptive Healthcheck'
      : 'Managed Container + Automated Bun CI/CD',
  };

  const candidateOptions: Record<string, string[]> = {
    frontend: [
      'TanStack Start + React 19 + Base UI + Tailwind 4',
      'Astro 5 + Svelte 5 Runes + Tailwind 4',
      'React 19 + Vite 8 + Tailwind 4',
      'Next.js 16 App Router',
    ],
    backend: ['Bun + Hono 5 + oRPC', 'FastAPI (uv)', 'Rust (Axum 0.8)', 'Go (Gin/Fiber)'],
    database: [
      'SQLite WAL + Drizzle ORM',
      'PostgreSQL + Drizzle ORM',
      'PostgreSQL + Prisma (Opt-in)',
    ],
    auth: ['Better-Auth (Session Cookie + RBAC)', 'Passkeys (WebAuthn)', 'Clerk Auth'],
    mobile: [
      'Responsive Web PWA',
      'Expo (React Native) + Native Modules',
      'Tauri 2 Mobile/Desktop',
    ],
    deploy: ['Docker + Caddy VPS', 'Cloudflare Workers + D1', 'Vercel + Managed Postgres'],
  };

  const constraintsSummary: string[] = [
    `Domain: ${profile.domainCategory}`,
    `Tenancy Model: ${profile.tenancyHint === 'workspace' ? 'Multi-tenant (workspaceId isolation)' : 'User-scoped (userId ownership)'}`,
    `Entitas terdeteksi: ${profile.detectedEntities.join(', ')}`,
    `Target platform: ${profile.platforms.join(', ')}`,
  ];
  if (profile.signals.needsPayments)
    constraintsSummary.push('Butuh webhook payment idempoten + verifikasi signature timing-safe.');
  if (profile.signals.needsRealtime)
    constraintsSummary.push('Butuh pembaruan real-time (SSE / WebSocket) & state recovery.');
  if (profile.signals.needsOffline)
    constraintsSummary.push('Butuh caching lokal / queue sinkronisasi saat koneksi kembali.');
  if (profile.signals.needsFileImportExport)
    constraintsSummary.push('Butuh pipeline validasi import/export bertahap dengan preview error.');

  return {
    recommendedBaseline,
    candidateOptions,
    constraintsSummary,
  };
}

/**
 * TOOL 3: Audit Stack Cohesion & Completeness (used inside the critique loop).
 */
export function auditStackCohesion(
  candidate: {
    stack?: Record<string, string>;
    rationaleByLayer?: Record<string, string>;
    tradeOffSummary?: string;
    keyRisksMitigated?: string[];
  },
  profile: DomainProfile
): AuditReport {
  const issues: string[] = [];
  const strengths: string[] = [];
  const requiredLayers = ['frontend', 'backend', 'database', 'auth', 'mobile', 'deploy'] as const;
  const stack = candidate?.stack || {};
  const rationale = candidate?.rationaleByLayer || {};

  let points = 0;
  const maxPoints = 100;

  for (const layer of requiredLayers) {
    const val = String(stack[layer] || '').trim();
    const rat = String(rationale[layer] || '').trim();
    if (val.length >= 4) {
      points += 7;
    } else {
      issues.push(`Layer "${layer}" belum memiliki teknologi yang konkret.`);
    }
    if (rat.length >= 25) {
      points += 6;
    } else {
      issues.push(
        `Rasional untuk layer "${layer}" terlalu singkat atau kosong (minimal 1 kalimat konkret terkait brief/Grill-Me).`
      );
    }
  }

  const tradeOff = String(candidate?.tradeOffSummary || '').trim();
  if (tradeOff.length >= 45) {
    points += 10;
    strengths.push('Ringkasan trade-off arsitektur jelas dan beralasan.');
  } else {
    issues.push(
      'tradeOffSummary terlalu singkat; jelaskan trade-off utama antar kecepatan build, biaya operasional, dan skalabilitas.'
    );
  }

  const risks = Array.isArray(candidate?.keyRisksMitigated)
    ? candidate.keyRisksMitigated.filter((r) => String(r || '').trim().length >= 12)
    : [];
  if (risks.length >= 3) {
    points += 12;
    strengths.push(`${risks.length} risiko produksi telah dimitigasi.`);
  } else {
    issues.push(
      'keyRisksMitigated minimal harus memuat 3 risiko konkret dari hasil Grill-Me beserta mitigasinya.'
    );
  }

  // Domain-specific cohesion checks
  const dbLow = String(stack.database || '').toLowerCase();
  const mobLow = String(stack.mobile || '').toLowerCase();
  if (profile.signals.needsMobile && (!mobLow || mobLow === 'none' || mobLow === '-')) {
    issues.push(
      'Brief menyebutkan kebutuhan mobile/tablet namun layer mobile belum ditentukan secara konkret.'
    );
    points = Math.max(0, points - 10);
  }
  if (
    profile.signals.needsMultiTenant &&
    dbLow.includes('sqlite') &&
    !dbLow.includes('wal') &&
    !dbLow.includes('postgres')
  ) {
    issues.push(
      'Untuk aplikasi multi-tenant dengan trafik konkuren, jelaskan strategi PostgreSQL atau SQLite WAL + serialized writes.'
    );
    points = Math.max(0, points - 6);
  }

  const score = Math.min(maxPoints, Math.max(0, Math.round(points)));
  return {
    score,
    passed: score >= 82 && issues.length <= 1,
    issues,
    strengths,
  };
}

/**
 * TOOL 4: Audit PRD Completeness across 8 mandatory engineering dimensions.
 */
export function auditPrdCompleteness(
  prdMarkdown: string,
  profile: DomainProfile,
  stack: Record<string, string>
): AuditReport {
  const text = String(prdMarkdown || '').trim();
  const low = text.toLowerCase();
  const issues: string[] = [];
  const strengths: string[] = [];
  let score = 0;

  if (text.length >= 1600) {
    score += 12;
    strengths.push('Dokumen PRD memiliki kedalaman spesifikasi yang memadai.');
  } else if (text.length >= 900) {
    score += 6;
    issues.push(
      'PRD masih relatif ringkas; perlu diperdalam dengan detail alur, edge case, dan kriteria penerimaan.'
    );
  } else {
    issues.push(
      'PRD terlalu pendek (< 900 karakter); harus mencakup seluruh spesifikasi fungsional dan teknis secara komprehensif.'
    );
  }

  const checks: Array<{ label: string; weight: number; rx: RegExp; fix: string }> = [
    {
      label: 'Executive Vision & Personas',
      weight: 11,
      rx: /(executive summary|ringkasan eksekutif|visi produk|persona|target pengguna)/i,
      fix: 'Tambahkan bagian Executive Summary & Target User Personas lengkap dengan pain point.',
    },
    {
      label: 'Grill-Me Architectural Decisions',
      weight: 12,
      rx: /(grill[- ]me|keputusan arsitektur|architectural decision|mitigasi risiko)/i,
      fix: 'Tambahkan tabel Keputusan Arsitektur (Grill-Me Decision Log) yang menghubungkan setiap keputusan ke mitigasi risiko.',
    },
    {
      label: 'Selected Tech Stack Alignment',
      weight: 11,
      rx: /(tech stack|stack teknologi|arsitektur sistem|frontend|backend|database)/i,
      fix: `Selaraskan bagian Arsitektur & Stack dengan stack terpilih (${stack.frontend || 'Frontend'}, ${stack.backend || 'Backend'}, ${stack.database || 'Database'}).`,
    },
    {
      label: 'Core Data Entities & Domain Model',
      weight: 12,
      rx: /(entitas|entities|data model|skema database|model data)/i,
      fix: `Jabarkan entitas inti domain (${profile.detectedEntities.join(', ')}) beserta relasi dan field utama.`,
    },
    {
      label: 'Prioritized Functional Requirements (P0/P1/P2)',
      weight: 14,
      rx: /(p0|p1|functional requirement|kebutuhan fungsional|fitur mvp)/i,
      fix: 'Tambahkan matriks Kebutuhan Fungsional terprioritas (P0 Must-Have, P1 Important, P2 Nice-to-Have) dengan alur happy & unhappy path.',
    },
    {
      label: 'API & Integration Surface',
      weight: 10,
      rx: /(api|endpoint|integrasi|webhook|kontrak)/i,
      fix: 'Tambahkan ringkasan API Surface (endpoint inti, format payload/error, dan integrasi eksternal).',
    },
    {
      label: 'Security, Auth & Non-Functional Requirements',
      weight: 10,
      rx: /(keamanan|security|auth|tenancy|rbac|non-functional|non fungsional|performa)/i,
      fix: 'Tambahkan persyaratan Non-Fungsional (performa, keamanan, RBAC, isolasi tenant, audit log).',
    },
    {
      label: 'Milestones & QA Acceptance Criteria',
      weight: 8,
      rx: /(acceptance|kriteria penerimaan|exit criteria|milestone|fase|roadmap|qa|pengujian)/i,
      fix: 'Tambahkan Roadmap Fase Implementasi dan Acceptance / QA Exit Criteria yang terukur.',
    },
  ];

  for (const check of checks) {
    if (check.rx.test(low)) {
      score += check.weight;
      strengths.push(check.label);
    } else {
      issues.push(check.fix);
    }
  }

  return {
    score: Math.min(100, score),
    passed: score >= 84 && issues.length <= 1,
    issues,
    strengths,
  };
}

/**
 * TOOL 5: Audit & normalize Grill-Me questions so UI always gets rich, clickable, well-structured options.
 */
export function auditAndNormalizeGrillQuestions(
  rawQuestions: any[],
  round: number,
  profile: DomainProfile
): { questions: any[]; audit: AuditReport } {
  const issues: string[] = [];
  const strengths: string[] = [];
  const list = Array.isArray(rawQuestions) ? rawQuestions : [];

  const normalized = list
    .filter((q) => q && typeof q === 'object' && String(q.question || '').trim().length >= 8)
    .slice(0, round === 2 ? 4 : 6)
    .map((q, idx) => {
      const id = String(q.id || `q_r${round}_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      const rawOpts = Array.isArray(q.options) ? q.options : [];
      const options = rawOpts
        .filter((o: any) => o && (typeof o === 'string' || String(o.label || o.value || '').trim()))
        .slice(0, 4)
        .map((o: any, oIdx: number) => {
          if (typeof o === 'string') {
            return {
              label: o.trim(),
              value: `opt_${oIdx + 1}`,
              description: 'Pilihan arsitektur terukur untuk kebutuhan ini.',
              recommended: oIdx === 0,
            };
          }
          return {
            label: String(o.label || o.value || `Opsi ${oIdx + 1}`).trim(),
            value: String(o.value || `opt_${oIdx + 1}`).trim(),
            description: String(o.description || '').trim(),
            recommended: Boolean(o.recommended),
          };
        });

      if (options.length > 0 && !options.some((o: any) => o.recommended)) {
        options[0].recommended = true;
      }

      return {
        id,
        category: String(q.category || 'architecture').trim(),
        affects: String(q.affects || 'Arsitektur & Skema Data').trim(),
        question: String(q.question).trim(),
        explanation: String(
          q.explanation ||
            'Keputusan ini memengaruhi struktur database, API, dan alur implementasi.'
        ).trim(),
        edgeCaseRisk: String(
          q.edgeCaseRisk ||
            `Jika tidak dikunci sejak awal, implementasi ${profile.domainCategory} berisiko mengalami refactor mahal di tengah build.`
        ).trim(),
        options,
      };
    });

  const minExpected = round === 2 ? 3 : 4;
  let score = 0;
  if (normalized.length >= minExpected) {
    score += 40;
    strengths.push(`${normalized.length} pertanyaan Grill-Me terstruktur tersedia.`);
  } else {
    issues.push(
      `Jumlah pertanyaan (${normalized.length}) kurang dari target minimal (${minExpected}).`
    );
    score += Math.round((normalized.length / minExpected) * 35);
  }

  const withOptions = normalized.filter((q) => q.options.length >= 2).length;
  if (normalized.length > 0 && withOptions === normalized.length) {
    score += 35;
    strengths.push('Seluruh pertanyaan dilengkapi pilihan konkret + Rekomendasi AI.');
  } else {
    issues.push('Sebagian pertanyaan tidak memiliki minimal 2 opsi pilihan terstruktur.');
    score += normalized.length > 0 ? Math.round((withOptions / normalized.length) * 30) : 0;
  }

  const withRisks = normalized.filter((q) => q.edgeCaseRisk.length >= 20).length;
  if (normalized.length > 0 && withRisks === normalized.length) {
    score += 25;
  } else {
    issues.push('Sebagian pertanyaan kekurangan analisis risiko edge-case.');
    score += normalized.length > 0 ? Math.round((withRisks / normalized.length) * 20) : 0;
  }

  return {
    questions: normalized,
    audit: {
      score: Math.min(100, score),
      passed: normalized.length >= minExpected && withOptions === normalized.length,
      issues,
      strengths,
    },
  };
}

export function formatGrillDecisions(
  grillQuestions: any[] = [],
  answers: Record<string, string> = {}
): string {
  const questionLookup = new Map<string, any>();
  for (const q of Array.isArray(grillQuestions) ? grillQuestions : []) {
    if (q?.id) questionLookup.set(String(q.id), q);
  }
  return Object.entries(answers || {})
    .filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => {
      const q = questionLookup.get(k);
      return q?.question
        ? `- [${q.affects || q.category || k}] ${q.question} => Keputusan: ${v}${q.edgeCaseRisk ? ` (Risiko: ${q.edgeCaseRisk})` : ''}`
        : `- ${k}: ${v}`;
    })
    .join('\n');
}

/**
 * ORCHESTRATOR 1: Model-Agnostic Agentic Deep Grill Me (Tools + Thinking + Audit Loop)
 */
export async function runAgenticGrillMe(
  params: {
    prompt: string;
    round: number;
    initialAnswers?: Record<string, string>;
    previousAnswers?: Record<string, string>;
    byok: ByokPayload;
  },
  onEvent?: TraceEmitter
) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const { prompt, round, byok } = params;
  const mergedAnswers = { ...params.initialAnswers, ...params.previousAnswers };

  emit(
    makeTraceEvent(
      'init',
      `Memulai Deep Grill Me (Round ${round})`,
      `Menggunakan model ${byok.model} (${byok.providerId}) dengan orkestrasi Tool + Thinking + Critique Loop.`
    )
  );

  // Tool 1: Domain extraction
  const t0 = Date.now();
  const profile = extractDomainProfile(prompt, mergedAnswers);
  emit(
    makeTraceEvent(
      'tool',
      `Tool: extract_domain_profile`,
      `Domain terdeteksi: ${profile.domainCategory} · Entitas inti: ${profile.detectedEntities.join(', ')} · Platform: ${profile.platforms.join(', ')}.`,
      { toolName: 'extract_domain_profile', durationMs: Date.now() - t0 }
    )
  );

  const answersStr = Object.entries(mergedAnswers)
    .filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => `- ${k}: ${v}`)
    .join('\n');

  const sysPrompt = `You are a Principal Systems Architect conducting a deep, domain-agnostic Grill-Me Architectural Interrogation (Round ${round}).
You have been assisted by our server-side domain analysis tool. Use its findings to ask sharp, non-generic architectural questions strictly tailored to the user's exact product brief (NEVER introduce unrelated example domains).

For EVERY question:
- Write clear, jargon-light Indonesian suitable for a product owner making concrete decisions.
- Specify "affects" (exact layer/artifact impacted, e.g. "Skema Database & Tenancy").
- Specify "edgeCaseRisk" (what concrete failure happens in production if left ambiguous).
- Provide 3 concrete options where EXACTLY ONE option has "recommended": true with practical trade-off rationale.
${round === 2 ? 'Because this is Round 2, do NOT repeat questions already answered; drill strictly deeper into edge cases, failure recovery, concurrency, security, and integrations.' : ''}

Return ONLY valid raw JSON matching:
{
  "projectName": "Clean product name derived from the user's brief",
  "detectedArchetype": "Specific domain classification",
  "refinedIntent": "Crisp 2-4 sentence architectural specification preserving user intent in Indonesian",
  "recommendedStack": {
    "framework": "...",
    "backend": "...",
    "database": "...",
    "auth": "..."
  },
  "questions": [
    {
      "id": "${round === 2 ? 'q_r2_1' : 'q_1'}",
      "category": "architecture | storage | auth | workflow | scale | integration",
      "affects": "Layer impacted",
      "question": "Specific architectural trade-off question in Indonesian",
      "explanation": "Why this choice changes data model, API, or UX",
      "edgeCaseRisk": "Concrete production failure if left ambiguous",
      "options": [
        { "label": "Opsi 1", "value": "opt_1", "description": "Concrete trade-off", "recommended": true },
        { "label": "Opsi 2", "value": "opt_2", "description": "Concrete trade-off", "recommended": false },
        { "label": "Opsi 3", "value": "opt_3", "description": "Concrete trade-off", "recommended": false }
      ]
    }
  ]
}
Generate ${round === 2 ? '3 to 4' : '4 to 5'} sharp questions. Output ONLY compact valid JSON.`;

  const userPrompt = `PRODUCT BRIEF:
${prompt.slice(0, 7000)}

TOOL ANALYSIS (extract_domain_profile):
- Domain Category: ${profile.domainCategory}
- Suggested Project Name: ${profile.suggestedProjectName}
- Detected Entities: ${profile.detectedEntities.join(', ')}
- Tenancy Hint: ${profile.tenancyHint}
- Platforms: ${profile.platforms.join(', ')}
- Ambiguity Hotspots:
${profile.ambiguityHotspots.map((h) => `  * ${h}`).join('\n')}

${round === 2 ? 'PRIOR GRILL-ME DECISIONS' : 'INITIAL CONTEXT'}:
${answersStr || 'Belum ada jawaban sebelumnya.'}`;

  emit(
    makeTraceEvent(
      'thinking',
      `Thinking Pass 1 — Membedah ambiguitas arsitektur (${byok.model})`,
      `Menyusun ${round === 2 ? '3–4 pertanyaan edge-case mendalam' : '4–5 pertanyaan arsitektur kunci'} spesifik untuk ${profile.domainCategory}...`,
      { iteration: 1 }
    )
  );

  const p1Start = Date.now();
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
    timeoutMs: 90000,
  });

  const parsed = await parseStrictJsonWithRepair<{
    projectName?: string;
    detectedArchetype?: string;
    refinedIntent?: string;
    recommendedStack?: Record<string, string>;
    questions?: any[];
  }>(raw, byok, { systemPrompt: sysPrompt, userPrompt }, emit);

  let { questions, audit } = auditAndNormalizeGrillQuestions(
    parsed.questions || [],
    round,
    profile
  );

  emit(
    makeTraceEvent(
      'validate',
      `Audit Kualitas Grill Me: Skor ${audit.score}/100`,
      audit.passed
        ? `Validasi lulus (${questions.length} pertanyaan lengkap dengan opsi rekomendasi & mitigasi risiko).`
        : `Ditemukan celah: ${audit.issues.join(' ')} — memulai loop perbaikan.`,
      { toolName: 'audit_grill_questions', score: audit.score, durationMs: Date.now() - p1Start }
    )
  );

  let iterations = 1;
  if (!audit.passed) {
    iterations = 2;
    emit(
      makeTraceEvent(
        'loop',
        `Refinement Loop Pass 2 — Memperkaya pertanyaan Grill Me`,
        `Mengirim hasil audit (${audit.issues.join('; ')}) kembali ke ${byok.model} agar seluruh pertanyaan lengkap dan memiliki 3 opsi konkret.`,
        { iteration: 2 }
      )
    );
    try {
      const repairPrompt = `${userPrompt}

PREVIOUS DRAFT (NEEDS IMPROVEMENT):
${JSON.stringify({ questions }, null, 2).slice(0, 3500)}

AUDIT CRITIQUE TO FIX:
${audit.issues.map((i) => `- ${i}`).join('\n')}

Return improved complete JSON with ${round === 2 ? '3-4' : '4-5'} sharp questions, each having 3 concrete options (1 recommended: true) and edgeCaseRisk.`;

      const raw2 = await callServerLLM({
        providerId: byok.providerId,
        customBase: byok.baseUrl,
        apiKey: byok.apiKey,
        model: byok.model,
        systemPrompt: sysPrompt,
        userPrompt: repairPrompt,
        maxTokens: 6144,
        temperature: 0.2,
        jsonMode: true,
        timeoutMs: 75000,
      });

      const parsed2 = extractJsonObject<{
        questions?: any[];
        projectName?: string;
        detectedArchetype?: string;
        refinedIntent?: string;
      }>(raw2);
      if (parsed2?.questions?.length) {
        const next = auditAndNormalizeGrillQuestions(parsed2.questions, round, profile);
        if (next.audit.score >= audit.score && next.questions.length > 0) {
          questions = next.questions;
          audit = next.audit;
          if (parsed2.projectName) parsed.projectName = parsed2.projectName;
          if (parsed2.detectedArchetype) parsed.detectedArchetype = parsed2.detectedArchetype;
          if (parsed2.refinedIntent) parsed.refinedIntent = parsed2.refinedIntent;
        }
      }
    } catch {
      // Keep Pass 1 validated output if refinement loop hits transient error
    }
  }

  if (questions.length === 0) {
    throw new Error('Model BYOK gagal menghasilkan daftar pertanyaan Grill Me yang valid.');
  }

  emit(
    makeTraceEvent(
      'done',
      `Deep Grill Me Round ${round} selesai (${questions.length} pertanyaan)`,
      `Skor kualitas ${audit.score}/100 dalam ${iterations} iterasi · ${Date.now() - startedAt}ms.`,
      { score: audit.score, iteration: iterations, durationMs: Date.now() - startedAt }
    )
  );

  return {
    ok: true,
    round,
    projectName: parsed.projectName || profile.suggestedProjectName,
    detectedArchetype: parsed.detectedArchetype || profile.domainCategory,
    refinedIntent: parsed.refinedIntent || prompt.slice(0, 320),
    recommendedStack: parsed.recommendedStack || {},
    questions,
    domainProfile: profile,
    qualityReport: {
      score: audit.score,
      iterations,
      toolsUsed: ['extract_domain_profile', 'audit_grill_questions'],
    },
    trace,
    model: byok.model,
    latencyMs: Date.now() - startedAt,
  };
}

/**
 * ORCHESTRATOR 2: Model-Agnostic Agentic Stack Picker + Comprehensive PRD (Sequential Tool + Thinking + Critique Loops)
 * Eliminates parallel 429/504 failures and feeds the FINAL audited stack directly into PRD synthesis.
 */
export async function runAgenticStackAndPrd(
  params: {
    prompt: string;
    projectName?: string;
    detectedArchetype?: string;
    grillQuestions?: any[];
    socraticAnswers?: Record<string, string>;
    byok: ByokPayload;
  },
  onEvent?: TraceEmitter
) {
  const startedAt = Date.now();
  const trace: VerboseTraceEvent[] = [];
  const emit: TraceEmitter = (ev) => {
    trace.push(ev);
    onEvent?.(ev);
  };

  const { prompt, byok } = params;
  const grillQuestions = Array.isArray(params.grillQuestions) ? params.grillQuestions : [];
  const socraticAnswers =
    params.socraticAnswers && typeof params.socraticAnswers === 'object'
      ? params.socraticAnswers
      : {};
  const decisionsText = formatGrillDecisions(grillQuestions, socraticAnswers);
  const toolsUsed: string[] = [];

  emit(
    makeTraceEvent(
      'init',
      'Memulai Orkestrasi AI Pick Stack & Comprehensive PRD',
      `Model aktif: ${byok.model} (${byok.providerId}) · Menjalankan pipeline Tool -> Thinking -> Critique Loop secara berurutan agar stabil di semua model.`
    )
  );

  // ── Phase A: Server-Side Architecture Tools ───────────────────────────────
  const tTool1 = Date.now();
  const profile = extractDomainProfile(prompt, socraticAnswers, params.projectName || '');
  toolsUsed.push('extract_domain_profile');
  const projectName = (params.projectName || '').trim() || profile.suggestedProjectName;
  const archetype = (params.detectedArchetype || '').trim() || profile.domainCategory;

  emit(
    makeTraceEvent(
      'tool',
      'Tool: extract_domain_profile',
      `Domain: ${archetype} · Tenancy: ${profile.tenancyHint} · Entitas: ${profile.detectedEntities.join(', ')}.`,
      { toolName: 'extract_domain_profile', durationMs: Date.now() - tTool1 }
    )
  );

  const tTool2 = Date.now();
  const stackMatrix = evaluateStackMatrix(profile, socraticAnswers);
  toolsUsed.push('evaluate_stack_matrix');
  emit(
    makeTraceEvent(
      'tool',
      'Tool: evaluate_stack_matrix',
      `Menyusun matriks kandidat 6 layer (Frontend, Backend, Database, Auth, Mobile, Deploy) dan ${stackMatrix.constraintsSummary.length} batasan arsitektur.`,
      { toolName: 'evaluate_stack_matrix', durationMs: Date.now() - tTool2 }
    )
  );

  // ── Phase B: Stack Thinking & Draft (Pass 1) ──────────────────────────────
  const stackSysPrompt = `You are a Principal Software Architect advising a product owner in clear Indonesian.
You are assisted by deterministic architecture analysis tools. Using the tool matrix, product brief, and every Grill-Me decision, recommend the most pragmatic, cohesive, production-ready technology stack for THIS exact product (never assume an unrelated template).
Return ONLY valid raw JSON with this exact shape:
{
  "stack": {
    "frontend": "Specific technology choice",
    "backend": "Specific technology choice",
    "database": "Specific technology choice",
    "auth": "Specific technology choice",
    "mobile": "Specific mobile/client strategy",
    "deploy": "Specific deployment target"
  },
  "rationaleByLayer": {
    "frontend": "Alasan konkret berbahasa Indonesia yang terhubung ke brief & keputusan Grill-Me",
    "backend": "Alasan konkret berbahasa Indonesia",
    "database": "Alasan konkret berbahasa Indonesia",
    "auth": "Alasan konkret berbahasa Indonesia",
    "mobile": "Alasan konkret berbahasa Indonesia",
    "deploy": "Alasan konkret berbahasa Indonesia"
  },
  "tradeOffSummary": "Ringkasan 2-3 kalimat berbahasa Indonesia tentang trade-off utama (kecepatan build vs skala vs biaya operasional).",
  "keyRisksMitigated": [
    "Risiko 1 -> Mitigasi konkret dari pilihan stack ini",
    "Risiko 2 -> Mitigasi konkret",
    "Risiko 3 -> Mitigasi konkret"
  ]
}
Output ONLY compact valid JSON.`;

  const stackUserPrompt = `PROJECT: ${projectName}
ARCHETYPE: ${archetype}

PRODUCT BRIEF:
${prompt.slice(0, 6000)}

GRILL-ME ARCHITECTURAL DECISIONS:
${decisionsText || '- Gunakan standar produksi terbaik yang paling pragmatis.'}

SERVER TOOL MATRIX (evaluate_stack_matrix):
- Baseline Suggestion: ${JSON.stringify(stackMatrix.recommendedBaseline)}
- Candidate Options: ${JSON.stringify(stackMatrix.candidateOptions)}
- Constraints:
${stackMatrix.constraintsSummary.map((c) => `  * ${c}`).join('\n')}`;

  emit(
    makeTraceEvent(
      'thinking',
      `Thinking Pass 1 — Memilih 6 Layer Tech Stack (${byok.model})`,
      'Mengevaluasi trade-off performa, biaya VPS, ergonomi AI coding agent, dan keputusan Grill-Me...',
      { iteration: 1 }
    )
  );

  const s1Start = Date.now();
  const rawStack = await callServerLLM({
    providerId: byok.providerId,
    customBase: byok.baseUrl,
    apiKey: byok.apiKey,
    model: byok.model,
    systemPrompt: stackSysPrompt,
    userPrompt: stackUserPrompt,
    maxTokens: 4096,
    temperature: 0.2,
    jsonMode: true,
    timeoutMs: 90000,
  });

  const parsedStack = await parseStrictJsonWithRepair<{
    stack?: Record<string, string>;
    rationaleByLayer?: Record<string, string>;
    tradeOffSummary?: string;
    keyRisksMitigated?: string[];
  }>(rawStack, byok, { systemPrompt: stackSysPrompt, userPrompt: stackUserPrompt }, emit);

  // Merge missing layers gracefully with tool baseline
  const normalizeStackPayload = (p: any) => ({
    stack: {
      frontend: String(p?.stack?.frontend || stackMatrix.recommendedBaseline.frontend).trim(),
      backend: String(p?.stack?.backend || stackMatrix.recommendedBaseline.backend).trim(),
      database: String(p?.stack?.database || stackMatrix.recommendedBaseline.database).trim(),
      auth: String(p?.stack?.auth || stackMatrix.recommendedBaseline.auth).trim(),
      mobile: String(p?.stack?.mobile || stackMatrix.recommendedBaseline.mobile).trim(),
      deploy: String(p?.stack?.deploy || stackMatrix.recommendedBaseline.deploy).trim(),
    },
    rationaleByLayer:
      p?.rationaleByLayer && typeof p.rationaleByLayer === 'object' ? p.rationaleByLayer : {},
    tradeOffSummary: String(p?.tradeOffSummary || '').trim(),
    keyRisksMitigated: Array.isArray(p?.keyRisksMitigated)
      ? p.keyRisksMitigated.map(String).filter(Boolean)
      : [],
  });

  let stackResult = normalizeStackPayload(parsedStack);
  let stackAudit = auditStackCohesion(stackResult, profile);
  toolsUsed.push('audit_stack_cohesion');

  emit(
    makeTraceEvent(
      'validate',
      `Audit Kohesi Stack: Skor ${stackAudit.score}/100`,
      stackAudit.passed
        ? `Stack dinyatakan kohesif (${stackResult.stack.frontend} + ${stackResult.stack.backend} + ${stackResult.stack.database}).`
        : `Ditemukan ${stackAudit.issues.length} catatan audit: ${stackAudit.issues.slice(0, 2).join(' ')}`,
      {
        toolName: 'audit_stack_cohesion',
        score: stackAudit.score,
        durationMs: Date.now() - s1Start,
      }
    )
  );

  // ── Phase C: Stack Critique & Refinement Loop (Pass 2 if needed) ──────────
  let stackIterations = 1;
  if (!stackAudit.passed) {
    stackIterations = 2;
    emit(
      makeTraceEvent(
        'loop',
        'Refinement Loop Pass 2 — Memperkuat Rasional & Kohesi Stack',
        `Mengirim kritik audit (${stackAudit.issues.join('; ')}) ke ${byok.model} untuk penyempurnaan...`,
        { iteration: 2 }
      )
    );
    try {
      const refineStart = Date.now();
      const refineRaw = await callServerLLM({
        providerId: byok.providerId,
        customBase: byok.baseUrl,
        apiKey: byok.apiKey,
        model: byok.model,
        systemPrompt: stackSysPrompt,
        userPrompt: `${stackUserPrompt}

DRAFT STACK PASS 1:
${JSON.stringify(stackResult, null, 2)}

CRITIQUE AUDIT ISSUES TO RESOLVE:
${stackAudit.issues.map((i) => `- ${i}`).join('\n')}

Return refined complete JSON resolving every critique point above.`,
        maxTokens: 4096,
        temperature: 0.15,
        jsonMode: true,
        timeoutMs: 75000,
      });
      const refinedParsed = extractJsonObject(refineRaw);
      if (refinedParsed) {
        const nextCandidate = normalizeStackPayload(refinedParsed);
        const nextAudit = auditStackCohesion(nextCandidate, profile);
        if (nextAudit.score >= stackAudit.score) {
          stackResult = nextCandidate;
          stackAudit = nextAudit;
        }
      }
      emit(
        makeTraceEvent(
          'validate',
          `Hasil Audit Stack Pass 2: Skor ${stackAudit.score}/100`,
          `Penyempurnaan selesai dalam ${Date.now() - refineStart}ms.`,
          {
            toolName: 'audit_stack_cohesion',
            score: stackAudit.score,
            iteration: 2,
            durationMs: Date.now() - refineStart,
          }
        )
      );
    } catch {
      emit(
        makeTraceEvent(
          'validate',
          'Pass 1 dipertahankan (Loop 2 fallback aman)',
          'Menjaga hasil Pass 1 yang sudah tervalidasi tanpa memutus proses.',
          { score: stackAudit.score, iteration: 2 }
        )
      );
    }
  }

  // Ensure minimum clean defaults on tradeOffSummary & risks
  if (!stackResult.tradeOffSummary) {
    stackResult.tradeOffSummary = `Stack ${stackResult.stack.frontend}, ${stackResult.stack.backend}, dan ${stackResult.stack.database} dipilih agar selaras dengan keputusan Grill-Me, mudah dibangun AI coding agent, dan efisien dideploy.`;
  }
  if (stackResult.keyRisksMitigated.length === 0) {
    stackResult.keyRisksMitigated = stackMatrix.constraintsSummary.slice(0, 3);
  }

  // ── Phase D: Stack-Aware Comprehensive PRD Thinking & Draft (Pass 1) ──────
  const prdUserPrompt = `Write a comprehensive, ship-ready Product Requirements Document (PRD) in clean Indonesian Markdown with YAML frontmatter for:

Project Name: ${projectName}
Domain Archetype: ${archetype}
Product Brief:
${prompt.slice(0, 6500)}

FINAL AUDITED TECH STACK (already chosen — align all sections with this stack):
- Frontend: ${stackResult.stack.frontend}
- Backend: ${stackResult.stack.backend}
- Database: ${stackResult.stack.database}
- Auth & Security: ${stackResult.stack.auth}
- Mobile / Client: ${stackResult.stack.mobile}
- Deployment: ${stackResult.stack.deploy}
- Trade-off Summary: ${stackResult.tradeOffSummary}

GRILL-ME ARCHITECTURAL DECISIONS (MUST be referenced explicitly):
${decisionsText || '- Gunakan praktik terbaik produksi yang selaras dengan domain.'}

DETECTED DOMAIN ENTITIES (expand with concrete fields & relations):
${profile.detectedEntities.join(', ')}

MANDATORY SECTIONS (include ALL 8 sections thoroughly):
1. ## 1. Executive Summary & Target Personas (visi produk, masalah utama, 2-3 persona pengguna & pain point)
2. ## 2. Keputusan Arsitektur (Grill-Me Decision Log) — tabel Markdown: | Area | Keputusan Final | Alasan & Mitigasi Risiko |
3. ## 3. Arsitektur & Stack Teknologi Terpilih — jelaskan integrasi antar 6 layer stack di atas
4. ## 4. Model Data & Entitas Inti — jabarkan entitas domain, field penting, relasi, dan batas tenancy (${profile.tenancyHint})
5. ## 5. Kebutuhan Fungsional MVP (Matriks P0 / P1 / P2) — tabel fitur prioritas lengkap dengan alur happy path & unhappy/error path
6. ## 6. Permukaan API & Integrasi — endpoint REST/RPC inti, validasi input, dan integrasi pihak ketiga
7. ## 7. Keamanan, Auth/RBAC & Persyaratan Non-Fungsional — kontrol akses, performa, observabilitas, backup/recovery
8. ## 8. Roadmap Fase Implementasi & Kriteria Penerimaan (QA Exit Criteria) — fase eksekusi konkret dan checklist uji sebelum rilis`;

  emit(
    makeTraceEvent(
      'thinking',
      `Thinking Pass 1 — Menyusun PRD.md Komprehensif (${byok.model})`,
      `Menyintesis 8 bab PRD lengkap yang selaras langsung dengan stack terpilih (${stackResult.stack.backend} + ${stackResult.stack.database}) dan seluruh keputusan Grill-Me...`,
      { iteration: 1 }
    )
  );

  const pStart = Date.now();
  let prdMarkdown = await callServerLLM({
    providerId: byok.providerId,
    customBase: byok.baseUrl,
    apiKey: byok.apiKey,
    model: byok.model,
    systemPrompt: EXPERT_PROMPTS.docs,
    userPrompt: prdUserPrompt,
    maxTokens: 6144,
    temperature: 0.25,
    timeoutMs: 90000,
  });

  prdMarkdown = String(prdMarkdown || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();

  if (prdMarkdown.length < 40) {
    prdMarkdown = buildStructuredFallbackPrd(
      projectName,
      archetype,
      prompt,
      stackResult,
      profile,
      decisionsText
    );
  }

  let prdAudit = auditPrdCompleteness(prdMarkdown, profile, stackResult.stack);
  toolsUsed.push('audit_prd_completeness');

  emit(
    makeTraceEvent(
      'validate',
      `Audit Kelengkapan PRD: Skor ${prdAudit.score}/100`,
      prdAudit.passed
        ? `PRD lulus seluruh dimensi utama (${prdAudit.strengths.length} dimensi terpenuhi, ${prdMarkdown.length.toLocaleString('id-ID')} karakter).`
        : `Ditemukan ${prdAudit.issues.length} bagian yang perlu diperdalam: ${prdAudit.issues.slice(0, 2).join(' ')}`,
      { toolName: 'audit_prd_completeness', score: prdAudit.score, durationMs: Date.now() - pStart }
    )
  );

  // ── Phase E: PRD Critique & Expansion Loop (Pass 2 if needed) ─────────────
  let prdIterations = 1;
  if (!prdAudit.passed) {
    prdIterations = 2;
    emit(
      makeTraceEvent(
        'loop',
        'Refinement Loop Pass 2 — Memperdalam Bab PRD yang Kurang Lengkap',
        `Menjalankan iterasi penyempurnaan pada ${byok.model} untuk melengkapi: ${prdAudit.issues.slice(0, 3).join('; ')}`,
        { iteration: 2 }
      )
    );
    try {
      const rStart = Date.now();
      const expansion = await callServerLLM({
        providerId: byok.providerId,
        customBase: byok.baseUrl,
        apiKey: byok.apiKey,
        model: byok.model,
        systemPrompt: EXPERT_PROMPTS.docs,
        userPrompt: `You are refining an existing PRD for "${projectName}" (${archetype}).
Here is the current PRD draft:
${prdMarkdown.slice(0, 6000)}

AUDIT GAPS THAT MUST BE FIXED:
${prdAudit.issues.map((i) => `- ${i}`).join('\n')}

Write ONLY the missing/expanded Markdown sections cleanly (with proper ## headings, tables, and concrete details matching stack ${stackResult.stack.frontend} / ${stackResult.stack.backend} / ${stackResult.stack.database}) so they can be appended directly to complete the PRD.`,
        maxTokens: 4096,
        temperature: 0.2,
        timeoutMs: 75000,
      });
      const cleanExpansion = String(expansion || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .trim();
      if (cleanExpansion.length > 120) {
        const merged = `${prdMarkdown}\n\n---\n\n${cleanExpansion}`;
        const nextAudit = auditPrdCompleteness(merged, profile, stackResult.stack);
        if (nextAudit.score >= prdAudit.score) {
          prdMarkdown = merged;
          prdAudit = nextAudit;
        }
      }
      emit(
        makeTraceEvent(
          'validate',
          `Hasil Audit PRD Pass 2: Skor ${prdAudit.score}/100`,
          `PRD diperkaya menjadi ${prdMarkdown.length.toLocaleString('id-ID')} karakter dalam ${Date.now() - rStart}ms.`,
          {
            toolName: 'audit_prd_completeness',
            score: prdAudit.score,
            iteration: 2,
            durationMs: Date.now() - rStart,
          }
        )
      );
    } catch {
      emit(
        makeTraceEvent(
          'validate',
          'PRD Pass 1 dipertahankan (Loop 2 fallback aman)',
          'Menjaga PRD Pass 1 yang sudah terbentuk agar hasil tetap tersedia tanpa error.',
          { score: prdAudit.score, iteration: 2 }
        )
      );
    }
  }

  const totalLatencyMs = Date.now() - startedAt;
  emit(
    makeTraceEvent(
      'done',
      'AI Pick Stack & Comprehensive PRD Selesai',
      `Skor Stack ${stackAudit.score}/100 (${stackIterations} pass) · Skor PRD ${prdAudit.score}/100 (${prdIterations} pass) · Total ${(totalLatencyMs / 1000).toFixed(1)} detik.`,
      { score: Math.round((stackAudit.score + prdAudit.score) / 2), durationMs: totalLatencyMs }
    )
  );

  return {
    ok: true,
    projectName,
    detectedArchetype: archetype,
    stack: stackResult.stack,
    rationaleByLayer: stackResult.rationaleByLayer,
    tradeOffSummary: stackResult.tradeOffSummary,
    keyRisksMitigated: stackResult.keyRisksMitigated,
    prd: prdMarkdown,
    domainProfile: profile,
    qualityReport: {
      stackScore: stackAudit.score,
      stackIterations,
      prdScore: prdAudit.score,
      prdIterations,
      toolsUsed: Array.from(new Set(toolsUsed)),
      stackIssues: stackAudit.issues,
      prdIssues: prdAudit.issues,
    },
    trace,
    model: byok.model,
    latencyMs: totalLatencyMs,
  };
}

function buildStructuredFallbackPrd(
  projectName: string,
  archetype: string,
  prompt: string,
  stackResult: {
    stack: Record<string, string>;
    tradeOffSummary: string;
    keyRisksMitigated: string[];
  },
  profile: DomainProfile,
  decisionsText: string
): string {
  return `---
title: ${projectName} PRD
archetype: ${archetype}
tenancy: ${profile.tenancyHint}
---

# ${projectName} — Spesifikasi Produk & Arsitektur (PRD)

## 1. Executive Summary & Target Personas
${prompt.slice(0, 1200)}

- **Persona Utama**: Pemilik produk & operator harian yang membutuhkan alur kerja ${archetype} cepat, terukur, dan bebas hambatan teknis.
- **Persona Admin**: Pengelola akses, konfigurasi, dan pemantauan audit lintas sistem.

## 2. Keputusan Arsitektur (Grill-Me Decision Log)
${decisionsText || `- Tenancy model: \`${profile.tenancyHint}\``}

## 3. Arsitektur & Stack Teknologi Terpilih
- **Frontend**: ${stackResult.stack.frontend}
- **Backend**: ${stackResult.stack.backend}
- **Database**: ${stackResult.stack.database}
- **Auth & Security**: ${stackResult.stack.auth}
- **Mobile / Client**: ${stackResult.stack.mobile}
- **Deployment**: ${stackResult.stack.deploy}

${stackResult.tradeOffSummary}

## 4. Model Data & Entitas Inti
Entitas utama yang teridentifikasi: ${profile.detectedEntities.join(', ')} dengan isolasi \`${profile.tenancyHint}\`.

## 5. Kebutuhan Fungsional MVP (P0 / P1 / P2)
| Prioritas | Modul | Deskripsi & Acceptance |
| --- | --- | --- |
| P0 | Autentikasi & RBAC | Login aman, aktivasi akun, dan pembatasan peran |
| P0 | Operasi Entitas Inti | CRUD lengkap + validasi input untuk ${profile.detectedEntities.slice(0, 3).join(', ')} |
| P1 | Monitoring & Audit | Riwayat aktivitas, status error jelas, dan recovery |
| P2 | Ekspor & Otomasi | Ekspor laporan dan integrasi eksternal |

## 6. Permukaan API & Integrasi
REST API JSON dengan validasi Zod, amplop respons terstandar, dan autentikasi sesi pada setiap endpoint mutasi.

## 7. Keamanan, Auth/RBAC & Persyaratan Non-Fungsional
- Cookie sesi \`HttpOnly\` bertanda tangan server, proteksi SSRF, dan isolasi tenant ketat.
- Mitigasi risiko utama:
${stackResult.keyRisksMitigated.map((r) => `  - ${r}`).join('\n')}

## 8. Roadmap Fase Implementasi & Kriteria Penerimaan (QA Exit Criteria)
1. Fase 0: Bootstrap & Skema Database
2. Fase 1: Backend API & Keamanan RBAC
3. Fase 2: Antarmuka Responsif & Integrasi End-to-End
4. Fase 3: Verifikasi Lint, Typecheck, Unit Test, Build, dan Uji Browser
`;
}
