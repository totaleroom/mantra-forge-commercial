/**
 * Studio V3 Pure Domain Engine (2026 Golden Stack & Instant Demo Synthesizer).
 * Zero DOM/React dependencies — runs cleanly on Bun, SSR, and browsers.
 */
import { buildDrizzleConfig, buildDrizzleSchemaFromEntities } from './drizzleCodegen.js';
import { emitOpenApiSpec } from './openapiCodegen.js';
import { buildPrismaFromEntities } from './prismaCodegen.js';
import { buildProjectIR } from './projectIR.js';
import {
  analyzePromptIntent,
  buildDesignSystemMarkdown,
  buildDomainBlueprint,
  buildExecutionPlanMarkdown,
  deriveSmartProjectName,
  isPresetProjectName,
  type BlueprintEntity,
  type BlueprintEndpoint,
  type BlueprintQuestion,
} from './promptIntentAnalyzer.js';

export interface StudioStackSelection {
  frontend: string;
  backend: string;
  database: string;
  auth: string;
  deploy: string;
}

export interface StudioGeneratedFile {
  path: string;
  name: string;
  language: string;
  category: string;
  content: string;
}

export interface DemoScenario {
  id: string;
  label: string;
  shortLabel: string;
  projectName: string;
  archetype: string;
  oneLiner: string;
  idea: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  endpoints: BlueprintEndpoint[];
  socraticQuestions: BlueprintQuestion[];
  metrics: Array<{ label: string; value: string }>;
}

export const STACK_OPTIONS = {
  frontend: [
    'TanStack Start + React 19',
    'Astro 5 + Svelte 5',
    'React 19 + Vite',
    'React Native (Expo) + Web',
    'Next.js 16 App Router',
    'SvelteKit',
  ],
  backend: [
    'Bun + Hono + oRPC',
    'Hono.js (TypeScript)',
    'FastAPI (uv)',
    'Rust (Axum 0.8)',
    'Next.js Route Handlers',
  ],
  database: [
    'SQLite + Drizzle ORM (WAL)',
    'PostgreSQL + Drizzle ORM',
    'Turso LibSQL + Drizzle',
    'PostgreSQL + Prisma (Opt-in)',
  ],
  auth: ['Better-Auth (HttpOnly)', 'Passkeys (WebAuthn)', 'Clerk Auth', 'Supabase Auth'],
  deploy: ['Docker + Caddy VPS', 'Cloudflare Workers + D1', 'Vercel + Neon', 'Bun Native Binary'],
};

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'saas-crm',
    label: 'SaaS CRM B2B',
    shortLabel: 'SaaS CRM',
    projectName: 'KarsaFlow CRM',
    archetype: 'Multi-Tenant B2B SaaS',
    oneLiner:
      'Pipeline penjualan B2B multi-tenant dengan otomatisasi follow-up, audit trail, dan role-based workspace.',
    idea: 'Bangun SaaS CRM B2B multi-tenant untuk tim sales startup. Fitur utama: manajemen pipeline deal (Kanban & tabel), kontak perusahaan, log aktivitas tim, target kuartalan, dan ekspor laporan CSV dengan isolasi data per workspace.',
    stack: {
      frontend: 'TanStack Start + React 19',
      backend: 'Bun + Hono + oRPC',
      database: 'SQLite + Drizzle ORM (WAL)',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    },
    entities: [
      {
        name: 'Workspace',
        plural: 'workspaces',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'name', type: 'String' },
          { name: 'plan', type: 'String @default("free")' },
          { name: 'createdAt', type: 'DateTime @default(now())' },
        ],
      },
      {
        name: 'Company',
        plural: 'companies',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'name', type: 'String' },
          { name: 'industry', type: 'String' },
          { name: 'annualValue', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'Deal',
        plural: 'deals',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'companyId', type: 'String' },
          { name: 'title', type: 'String' },
          { name: 'stage', type: 'String @default("qualified")' },
          { name: 'amountCents', type: 'Int' },
        ],
      },
      {
        name: 'Activity',
        plural: 'activities',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'dealId', type: 'String' },
          { name: 'summary', type: 'String' },
          { name: 'dueAt', type: 'DateTime?' },
        ],
      },
    ],
    endpoints: [
      { method: 'GET', path: '/api/deals', description: 'List deals scoped to active workspace' },
      {
        method: 'POST',
        path: '/api/deals',
        description: 'Create new pipeline deal with Zod validation',
      },
      {
        method: 'PATCH',
        path: '/api/deals/:id/stage',
        description: 'Move deal across pipeline stages',
      },
      { method: 'GET', path: '/api/companies', description: 'Search B2B accounts in workspace' },
      {
        method: 'POST',
        path: '/api/activities',
        description: 'Record call/email follow-up on a deal',
      },
    ],
    socraticQuestions: [
      {
        id: 'q1',
        question:
          'Apakah setiap workspace membutuhkan pemisahan role Owner, Manager, dan Sales Rep?',
        defaultAnswer:
          'Ya, Owner mengatur billing & anggota, Manager melihat semua deal, Sales Rep fokus pada deal miliknya.',
      },
      {
        id: 'q2',
        question: 'Tahapan pipeline standar apa yang ingin dipakai di tahap awal?',
        defaultAnswer:
          'Lead Masuk, Kualifikasi, Proposal, Negosiasi, dan Won/Lost dengan nilai transaksi dalam IDR/USD.',
      },
      {
        id: 'q3',
        question:
          'Apakah laporan pipeline perlu diekspor ke CSV atau terhubung ke webhook Slack/Email?',
        defaultAnswer:
          'Ekspor CSV langsung dari tabel deal dan notifikasi webhook saat deal berstatus Won.',
      },
    ],
    metrics: [
      { label: 'Active Pipeline', value: 'Rp 1,42M' },
      { label: 'Open Deals', value: '28' },
      { label: 'Win Rate', value: '34,8%' },
    ],
  },
  {
    id: 'ecommerce-store',
    label: 'Commerce & POS',
    shortLabel: 'Commerce POS',
    projectName: 'LokaCraft Store',
    archetype: 'Modern Commerce & POS Inventory',
    oneLiner:
      'Toko online & kasir multi-cabang dengan katalog varian, stok atomik, checkout QRIS webhook, dan analitik.',
    idea: 'Bangun storefront e-commerce dan kasir POS untuk brand lokal dengan katalog produk bervarian (ukuran/warna), keranjang persisten, halaman checkout dengan webhook pembayaran QRIS, serta dasbor stok multi-cabang.',
    stack: {
      frontend: 'Astro 5 + Svelte 5',
      backend: 'Bun + Hono + oRPC',
      database: 'PostgreSQL + Drizzle ORM',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    },
    entities: [
      {
        name: 'Product',
        plural: 'products',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'slug', type: 'String @unique' },
          { name: 'name', type: 'String' },
          { name: 'priceCents', type: 'Int' },
          { name: 'stockCount', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'Order',
        plural: 'orders',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'customerEmail', type: 'String' },
          { name: 'status', type: 'String @default("pending")' },
          { name: 'totalCents', type: 'Int' },
          { name: 'createdAt', type: 'DateTime @default(now())' },
        ],
      },
      {
        name: 'OrderItem',
        plural: 'orderItems',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'orderId', type: 'String' },
          { name: 'productId', type: 'String' },
          { name: 'quantity', type: 'Int' },
          { name: 'unitPriceCents', type: 'Int' },
        ],
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/products',
        description: 'List published products with live inventory',
      },
      {
        method: 'POST',
        path: '/api/checkout',
        description: 'Validate stock & create payment checkout session',
      },
      {
        method: 'POST',
        path: '/api/webhooks/payment',
        description: 'Idempotent HMAC-verified payment confirmation',
      },
      {
        method: 'GET',
        path: '/api/admin/orders',
        description: 'List orders and fulfillment tracking (Admin)',
      },
    ],
    socraticQuestions: [
      {
        id: 'q1',
        question: 'Apakah pembeli bisa checkout sebagai tamu tanpa membuat akun?',
        defaultAnswer:
          'Ya, guest checkout cukup email & alamat pengiriman; link tracking dikirim via email.',
      },
      {
        id: 'q2',
        question:
          'Bagaimana reservasi stok ditangani saat dua pembeli memesan item terakhir bersamaan?',
        defaultAnswer:
          'Gunakan transaksi database atomik dengan pengecekan stockCount >= quantity saat checkout.',
      },
      {
        id: 'q3',
        question: 'Metode pembayaran apa yang menjadi prioritas rilis pertama?',
        defaultAnswer:
          'QRIS, Virtual Account, dan kartu via payment gateway dengan verifikasi signature webhook.',
      },
    ],
    metrics: [
      { label: 'GMV Bulan Ini', value: 'Rp 84,6Jt' },
      { label: 'Pesanan Aktif', value: '142' },
      { label: 'Konversi', value: '4,2%' },
    ],
  },
  {
    id: 'ai-copilot',
    label: 'AI Agent Hub',
    shortLabel: 'AI Agent Hub',
    projectName: 'NalarDocs Copilot',
    archetype: 'BYOK AI Document & MCP Assistant',
    oneLiner:
      'Hub agen AI berbasis BYOK & MCP dengan sitasi sumber terverifikasi, koleksi workspace, dan jejak evaluasi.',
    idea: 'Bangun aplikasi AI Knowledge Copilot dan Agent Hub berbasis BYOK untuk tim produk & engineering. Pengguna dapat mengunggah SOP Markdown, menjalankan pencarian dengan sitasi akurat, serta menghubungkan MCP server per workspace.',
    stack: {
      frontend: 'TanStack Start + React 19',
      backend: 'Bun + Hono + oRPC',
      database: 'PostgreSQL + Drizzle ORM',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    },
    entities: [
      {
        name: 'Collection',
        plural: 'collections',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'name', type: 'String' },
          { name: 'docCount', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'Document',
        plural: 'documents',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'collectionId', type: 'String' },
          { name: 'title', type: 'String' },
          { name: 'content', type: 'String' },
          { name: 'checksum', type: 'String' },
        ],
      },
      {
        name: 'QueryRun',
        plural: 'queryRuns',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'prompt', type: 'String' },
          { name: 'citationsJson', type: 'String' },
          { name: 'latencyMs', type: 'Int' },
        ],
      },
    ],
    endpoints: [
      {
        method: 'POST',
        path: '/api/collections',
        description: 'Create workspace document collection',
      },
      {
        method: 'POST',
        path: '/api/documents/ingest',
        description: 'Chunk and index Markdown document',
      },
      {
        method: 'POST',
        path: '/api/copilot/ask',
        description: 'Answer question using BYOK LLM with citations',
      },
      {
        method: 'GET',
        path: '/api/copilot/history',
        description: 'Fetch past workspace research runs',
      },
    ],
    socraticQuestions: [
      {
        id: 'q1',
        question: 'Provider AI mana saja yang wajib didukung sejak awal?',
        defaultAnswer:
          'BYOK penuh: OpenAI, Anthropic Claude, Google Gemini, dan OpenRouter via konfigurasi workspace.',
      },
      {
        id: 'q2',
        question: 'Bagaimana menangani jawaban jika informasi tidak ditemukan di dokumen?',
        defaultAnswer:
          'Wajib menolak halusinasi dan menampilkan status "Tidak ditemukan di sumber" beserta potongan terdekat.',
      },
      {
        id: 'q3',
        question: 'Apakah log pertanyaan dan token perlu dicatat untuk audit tim?',
        defaultAnswer:
          'Ya, simpan latencyMs, jumlah sitasi, dan ID pengguna tanpa menyimpan API key mentah di log.',
      },
    ],
    metrics: [
      { label: 'Dokumen Terindeks', value: '1.240' },
      { label: 'Akurasi Sitasi', value: '96,4%' },
      { label: 'Rata-rata Latensi', value: '0,9s' },
    ],
  },
];

const SCENARIO_ALIASES: Record<string, string> = {
  'saas-crm': 'saas-crm',
  'solo-saas': 'saas-crm',
  'ecommerce-store': 'ecommerce-store',
  'commerce-pos': 'ecommerce-store',
  'ai-copilot': 'ai-copilot',
  'ai-agent-hub': 'ai-copilot',
};

export function resolveDemoScenario(scenarioId = 'saas-crm'): DemoScenario {
  const mapped = SCENARIO_ALIASES[scenarioId] || scenarioId;
  return DEMO_SCENARIOS.find((s) => s.id === mapped) || DEMO_SCENARIOS[0];
}

export function pickSynergisticStack(ideaText = ''): StudioStackSelection {
  const analysis = analyzePromptIntent(ideaText);
  if (analysis.signals.isCrossPlatformMobile) {
    return {
      frontend: 'React Native (Expo) + Web',
      backend: 'Bun + Hono + oRPC',
      database: 'PostgreSQL + Drizzle ORM',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    };
  }
  if (analysis.domain === 'ecommerce') {
    return {
      frontend: 'Astro 5 + Svelte 5',
      backend: 'Bun + Hono + oRPC',
      database: 'PostgreSQL + Drizzle ORM',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    };
  }
  if (
    analysis.domain === 'ai-copilot' ||
    analysis.domain === 'project-management' ||
    analysis.domain === 'fintech'
  ) {
    return {
      frontend: 'TanStack Start + React 19',
      backend: 'Bun + Hono + oRPC',
      database: 'PostgreSQL + Drizzle ORM',
      auth: 'Better-Auth (HttpOnly)',
      deploy: 'Docker + Caddy VPS',
    };
  }
  return {
    frontend: 'TanStack Start + React 19',
    backend: 'Bun + Hono + oRPC',
    database: 'SQLite + Drizzle ORM (WAL)',
    auth: 'Better-Auth (HttpOnly)',
    deploy: 'Docker + Caddy VPS',
  };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugifyName(name: string): string {
  return (
    String(name || 'mantra-project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mantra-project'
  );
}

function isPrismaStack(databaseLabel: string): boolean {
  const low = String(databaseLabel || '').toLowerCase();
  return low.includes('prisma') && !low.includes('drizzle');
}

function buildPrdMarkdown({
  projectName,
  oneLiner,
  idea,
  stack,
  entities,
  endpoints,
  socraticQuestions,
  socraticAnswers,
  analysis,
}: {
  projectName: string;
  oneLiner: string;
  idea: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  endpoints: BlueprintEndpoint[];
  socraticQuestions: BlueprintQuestion[];
  socraticAnswers: Record<string, string>;
  analysis: ReturnType<typeof analyzePromptIntent> | null;
}): string {
  const qaSection = socraticQuestions
    .map((q, idx) => {
      const answer = (socraticAnswers && socraticAnswers[q.id]) || q.defaultAnswer;
      return `### ${idx + 1}. ${q.question}\n- **Keputusan**: ${answer}`;
    })
    .join('\n\n');

  const entityTable = entities
    .map((e) => `| \`${e.name}\` | ${e.fields.map((f) => `\`${f.name}\``).join(', ')} |`)
    .join('\n');

  const apiTable = endpoints
    .map((ep) => `| \`${ep.method}\` | \`${ep.path}\` | ${ep.description} |`)
    .join('\n');

  const briefExcerpt =
    idea.length > 900
      ? `${idea.slice(0, 850).trim()}…\n\n> *Brief lengkap (${analysis?.wordCount || 0} kata · ${analysis?.sections?.length || 0} bagian) telah dipetakan ke modul, model data, dan kontrak API.*`
      : idea;

  return `# PRD — ${projectName}

## 1. Ringkasan Produk
${oneLiner}

**Problem & Brief Awal:**
${briefExcerpt}

## 2. Stack Arsitektur Terpilih (2026 Golden Stack)
- **Frontend**: ${stack.frontend}
- **Backend**: ${stack.backend}
- **Database**: ${stack.database}
- **Auth**: ${stack.auth}
- **Deployment**: ${stack.deploy}

## 3. Keputusan Klarifikasi (Grill-Me Spec)
${qaSection}

## 4. Model Data Inti
| Entitas | Kolom Utama |
| --- | --- |
${entityTable}

## 5. Kontrak API & oRPC
| Method | Path | Deskripsi |
| --- | --- | --- |
${apiTable}

## 6. Kriteria Keamanan & Kualitas
- Semua query baca/tulis pada entitas tenant wajib difilter menggunakan \`workspaceId\` atau \`userId\` terautentikasi.
- Validasi payload masuk dengan Zod v4 pada setiap route dan prosedur oRPC.
- Sesi autentikasi disimpan pada cookie \`HttpOnly\`.
`;
}

function buildCrossBuilderDocs({
  projectName,
  oneLiner,
  idea,
  stack,
  entities,
  endpoints,
  usePrisma,
}: {
  projectName: string;
  oneLiner: string;
  idea: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  endpoints: BlueprintEndpoint[];
  usePrisma: boolean;
}) {
  const schemaPath = usePrisma ? 'prisma/schema.prisma' : 'server/db/schema.ts';
  const specMd = `# SPEC.md — ${projectName}

## One-Liner
${oneLiner}

## Problem Statement
${idea.slice(0, 1200)}

## Stack Decision
- Frontend: ${stack.frontend}
- Backend: ${stack.backend}
- Database: ${stack.database} (${schemaPath})
- Auth: ${stack.auth}
- Deploy: ${stack.deploy}

## Entities (${entities.length})
${entities.map((e) => `- **${e.name}**: ${e.fields.map((f) => f.name).join(', ')}`).join('\n')}
`;

  const designMd = `# DESIGN.md — ${projectName}

## Visual Tokens
- Canvas surface: \`#FCF9F8\`, card surface \`#FFFFFF\`, border \`#EAE7E7\`
- Primary ink: \`#1C1B1B\`, muted metadata \`#6B6969\`
- Single action accent: \`#FF4400\`
- Fonts: Plus Jakarta Sans (UI) + JetBrains Mono (tabular-nums & code)

## Interaction Standards
- Modal dialogs lock overscroll via \`dialog:modal { overscroll-behavior: contain; }\`
- Validation feedback triggers post-blur/submit and labels remain legible above controls
`;

  const handoffMd = `# HANDOFF.md — ${projectName}

## Stack & Schema Entrypoint
- Primary schema file: \`${schemaPath}\`
- API Contract: \`.agent/api/openapi.yaml\` and \`API_CONTRACT.md\`
- Architecture overview: \`ARCHITECTURE.md\`

## Quick Commands
\`\`\`bash
bun install
bun run db:push
bun run check
bun run build
\`\`\`
`;

  const architectureMd = `# ARCHITECTURE.md — ${projectName}

## Topology
1. Edge / UI: ${stack.frontend}
2. Gateway / RPC: ${stack.backend}
3. Data Store: ${stack.database} (${schemaPath})
4. Authentication: ${stack.auth}
5. Hosting: ${stack.deploy}
`;

  const apiContractMd = `# API_CONTRACT.md — ${projectName}

| Method | Endpoint | Purpose |
| --- | --- | --- |
${endpoints.map((ep) => `| ${ep.method} | \`${ep.path}\` | ${ep.description} |`).join('\n')}
`;

  const testingPlanMd = `# TESTING_PLAN.md — ${projectName}

## Verification Gates
- Unit tests via \`bun run test\` covering schema constraints, validation envelopes, and tenant isolation
- Static checks: \`tsc --noEmit\`, \`oxlint --type-aware\`, \`oxfmt --check\`
`;

  const deploymentMd = `# DEPLOYMENT.md — ${projectName}

## Container & Runtime Target (${stack.deploy})
- Build multi-stage \`oven/bun:1-slim\` image running as non-root UID 1000
- Expose port 3000 with \`/api/health\` readiness probe
`;

  return {
    specMd,
    designMd,
    handoffMd,
    architectureMd,
    apiContractMd,
    testingPlanMd,
    deploymentMd,
  };
}

function buildAgentRules({
  projectName,
  stack,
  entities,
  endpoints,
}: {
  projectName: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  endpoints: BlueprintEndpoint[];
}) {
  return `# CLAUDE.md — ${projectName}

## Stack & Arsitektur
- Frontend: ${stack.frontend}
- Backend: ${stack.backend}
- Database: ${stack.database}
- Auth: ${stack.auth}
- Deploy: ${stack.deploy}

## Aturan Engineering Wajib
1. **Isolasi Multi-Tenant**: Setiap query pada tabel domain (${entities.map((e) => e.name).join(', ')}) wajib menyertakan filter \`workspaceId\` atau \`userId\`.
2. **Validasi Input**: Semua endpoint (${endpoints.map((ep) => `${ep.method} ${ep.path}`).join(', ')}) wajib memvalidasi body menggunakan Zod sebelum menyentuh database.
3. **Transaksi Aman**: Operasi tulis majemuk pada SQLite memakai transaksi sinkron + serialized write queue.
4. **Tanpa Rahasia Hardcoded**: Semua secret dibaca dari environment variable di server.
5. **Verifikasi**: Jalankan \`bun run check && bun run build\` sebelum menyelesaikan perubahan.
`;
}

function buildAgentsManifest({
  projectName,
  stack,
  entities,
  schemaPath,
}: {
  projectName: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  schemaPath: string;
}) {
  return `# AGENTS.md — ${projectName}

Read \`SPEC.md\`, \`DESIGN.md\`, and \`HANDOFF.md\` before changing code.

- Stack: ${stack.frontend} · ${stack.backend} · ${stack.database} · ${stack.auth}
- Primary schema: \`${schemaPath}\`
- Domain entities: ${entities.map((e) => e.name).join(', ')}
- Mandatory checks: \`bun run check && bun run build\`
`;
}

function buildCursorRules({
  projectName,
  stack,
  schemaPath,
}: {
  projectName: string;
  stack: StudioStackSelection;
  schemaPath: string;
}) {
  return `---
description: Core engineering rules for ${projectName}
globs: ["src/**/*", "server/**/*", "${schemaPath}"]
alwaysApply: true
---

# ${projectName} — Cursor Rules
- Primary stack: ${stack.frontend} + ${stack.backend} + ${stack.database}
- Keep UI components modular with strict TypeScript types (allowJs: false).
- Never hardcode credentials, API keys, or tenant IDs.
- Always filter tenant queries by verified workspaceId/userId on the server.
- Run \`bun run check\` before concluding any task.
`;
}

function buildServerEntry({
  projectName,
  stack,
  endpoints,
}: {
  projectName: string;
  stack: StudioStackSelection;
  endpoints: BlueprintEndpoint[];
}) {
  const routes = endpoints
    .map((ep) => {
      const m = ep.method.toLowerCase();
      return `app.${m}('${ep.path}', async (c) => {\n  // ${ep.description}\n  return c.json({ ok: true, route: '${ep.path}', project: '${projectName}' });\n});`;
    })
    .join('\n\n');

  return `// ${projectName} — Bun + Hono API Entry (${stack.backend})
import { Hono } from 'hono';

const app = new Hono();

app.get('/api/health', (c) => c.json({ status: 'ok', service: '${slugifyName(projectName)}' }));

${routes}

Bun.serve({
  port: Number(process.env.PORT || 3000),
  hostname: '0.0.0.0',
  fetch: app.fetch,
});
`;
}

function buildAppComponent({
  projectName,
  oneLiner,
  entities,
  metrics,
}: {
  projectName: string;
  oneLiner: string;
  entities: BlueprintEntity[];
  metrics: Array<{ label: string; value: string }>;
}) {
  return `// ${projectName} — Main Application Shell
import React, { useState } from 'react';

const ENTITIES = ${JSON.stringify(entities.map((e) => e.name))};
const METRICS = ${JSON.stringify(metrics)};

export default function App() {
  const [activeEntity, setActiveEntity] = useState(ENTITIES[0] || 'Workspace');

  return (
    <main className="min-h-screen bg-[#FCF9F8] text-[#1C1B1B] p-8 font-sans">
      <header className="max-w-5xl mx-auto border-b border-[#EAE7E7] pb-6 mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">${projectName}</h1>
          <p className="text-sm text-[#5F5D5D] mt-1">${oneLiner}</p>
        </div>
        <button className="px-4 py-2 rounded-lg bg-[#FF4400] text-white text-xs font-semibold">
          New Record
        </button>
      </header>
      <section className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {METRICS.map((m) => (
          <div key={m.label} className="bg-white border border-[#EAE7E7] rounded-xl p-5">
            <div className="text-xs uppercase tracking-wider text-[#6B6969]">{m.label}</div>
            <div className="text-2xl font-bold mt-2 tabular-nums">{m.value}</div>
          </div>
        ))}
      </section>
      <section className="max-w-5xl mx-auto bg-white border border-[#EAE7E7] rounded-xl p-6">
        <div className="flex gap-2 mb-4">
          {ENTITIES.map((name) => (
            <button
              key={name}
              onClick={() => setActiveEntity(name)}
              className={activeEntity === name ? 'px-3 py-1.5 rounded-lg bg-[#1C1B1B] text-white text-xs font-medium' : 'px-3 py-1.5 rounded-lg border border-[#EAE7E7] text-xs text-[#5F5D5D]'}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="text-sm text-[#5F5D5D]">Active module: <strong>{activeEntity}</strong></p>
      </section>
    </main>
  );
}
`;
}

function buildProjectManagementMockupHtml({
  projectName,
  oneLiner,
  stack,
  metrics,
}: {
  projectName: string;
  oneLiner: string;
  stack: StudioStackSelection;
  metrics?: Array<{ label: string; value: string }>;
}): string {
  const safeName = escapeHtml(projectName);
  const safeOneLiner = escapeHtml(oneLiner);
  const safeMetrics = (
    metrics || [
      { label: 'Active Projects', value: '6' },
      { label: 'On Track', value: '84%' },
      { label: 'Critical Path Tasks', value: '4' },
      { label: 'Tracked Today', value: '5h 20m' },
    ]
  )
    .map(
      (m) => `
      <div class="kpi">
        <div class="kpi-label">${escapeHtml(m.label)}</div>
        <div class="kpi-val">${escapeHtml(m.value)}</div>
      </div>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeName} — Interactive Preview</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: #FCF9F8; color: #1C1B1B; }
  .shell { max-width: 1020px; margin: 0 auto; padding: 22px; }
  .topbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 18px; border: 1px solid #EAE7E7; border-radius: 12px; background: #fff; margin-bottom: 16px; }
  .brand { font-weight: 700; font-size: 17px; letter-spacing: -0.02em; }
  .sub { font-size: 12px; color: #5F5D5D; margin-top: 3px; max-width: 560px; }
  .timer-pill { display: inline-flex; align-items: center; gap: 8px; padding: 7px 11px; border: 1px solid #EAE7E7; border-radius: 8px; background: #FCF9F8; font-size: 12px; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .btn { background: #1C1B1B; color: #fff; border: 0; border-radius: 6px; padding: 5px 10px; font-size: 11px; font-weight: 600; cursor: pointer; }
  .btn-accent { background: #FF4400; color: #fff; }
  .btn-ghost { background: #fff; color: #1C1B1B; border: 1px solid #EAE7E7; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; margin-bottom: 16px; }
  .kpi { background: #fff; border: 1px solid #EAE7E7; border-radius: 10px; padding: 14px; }
  .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #6B6969; }
  .kpi-val { font-size: 22px; font-weight: 700; margin-top: 5px; font-variant-numeric: tabular-nums; }
  .card { background: #fff; border: 1px solid #EAE7E7; border-radius: 12px; padding: 16px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 12px; border-bottom: 1px solid #F0EDED; margin-bottom: 14px; }
  .tab { background: #FCF9F8; border: 1px solid #EAE7E7; border-radius: 7px; padding: 6px 11px; font-size: 11px; font-weight: 600; color: #5F5D5D; cursor: pointer; }
  .tab.active { background: #1C1B1B; color: #fff; border-color: #1C1B1B; }
  .panel { display: none; }
  .panel.active { display: block; }
  .gantt-row { display: grid; grid-template-columns: 220px 1fr; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid #F4F1F0; font-size: 12px; }
  .track { position: relative; height: 22px; background: #FCF9F8; border: 1px solid #F0EDED; border-radius: 5px; overflow: hidden; }
  .bar { position: absolute; top: 3px; height: 14px; border-radius: 3px; background: #1C1B1B; }
  .bar.critical { background: #FF4400; }
  .tag { display: inline-block; font-size: 10px; padding: 2px 6px; border-radius: 4px; border: 1px solid #EAE7E7; color: #5F5D5D; margin-left: 6px; }
  .tag-crit { border-color: #FF4400; color: #FF4400; }
  .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .cal-cell { border: 1px solid #EAE7E7; border-radius: 8px; padding: 8px; min-height: 68px; background: #FCF9F8; font-size: 11px; }
  .cal-evt { margin-top: 4px; padding: 2px 5px; border-radius: 4px; background: #1C1B1B; color: #fff; font-size: 10px; }
  .cal-evt.accent { background: #FF4400; }
  .status-line { margin-top: 12px; font-size: 11px; color: #5F5D5D; padding: 8px 10px; border-radius: 7px; background: #FCF9F8; border: 1px solid #EAE7E7; }
</style>
</head>
<body>
  <div class="shell">
    <div class="topbar">
      <div>
        <div class="brand">${safeName}</div>
        <div class="sub">${safeOneLiner}</div>
      </div>
      <div class="timer-pill">
        <span class="mono" id="timer-readout">00:14:20</span>
        <button class="btn btn-accent" id="timer-toggle">Start Timer</button>
        <button class="btn btn-ghost" id="timer-reset">Reset</button>
      </div>
    </div>
    <div class="kpis">${safeMetrics}</div>
    <div class="card">
      <div class="tabs">
        <button class="tab active" data-tab="gantt">Gantt &amp; Critical Path</button>
        <button class="tab" data-tab="calendar">Notion-Style Calendar</button>
        <button class="tab" data-tab="import">MS Project Import (.mpp/.xml)</button>
      </div>
      <div class="panel active" id="panel-gantt">
        <div class="gantt-row"><div><strong>1.1 Architecture Spec</strong> <span class="tag mono">FS</span></div><div class="track"><div class="bar critical" style="left:4%;width:24%"></div></div></div>
        <div class="gantt-row"><div><strong>1.2 Predecessor Engine</strong> <span class="tag tag-crit mono">CRITICAL · FS+0d</span></div><div class="track"><div class="bar critical" style="left:28%;width:32%"></div></div></div>
        <div class="gantt-row"><div><strong>1.3 Mobile Gantt &amp; Sync</strong> <span class="tag mono">SS+2d</span></div><div class="track"><div class="bar" style="left:36%;width:34%"></div></div></div>
        <div class="gantt-row"><div><strong>1.4 Release Sign-off ◆</strong> <span class="tag tag-crit mono">MILESTONE</span></div><div class="track"><div class="bar critical" style="left:72%;width:16%"></div></div></div>
      </div>
      <div class="panel" id="panel-calendar">
        <div class="cal-grid">
          <div class="cal-cell"><div class="mono">Mon 02</div><div class="cal-evt">Kickoff WBS</div></div>
          <div class="cal-cell"><div class="mono">Tue 03</div></div>
          <div class="cal-cell"><div class="mono">Wed 04</div><div class="cal-evt accent">Critical Path QA</div></div>
          <div class="cal-cell"><div class="mono">Thu 05</div><div class="cal-evt">XML Import Test</div></div>
          <div class="cal-cell"><div class="mono">Fri 06</div><div class="cal-evt accent">Milestone ◆</div></div>
          <div class="cal-cell"><div class="mono">Sat 07</div></div>
          <div class="cal-cell"><div class="mono">Sun 08</div></div>
        </div>
      </div>
      <div class="panel" id="panel-import">
        <div style="font-size:12px;line-height:1.6;color:#1C1B1B;">
          <strong>2-Step Verified Import Preview (.mpp / .xml / .xlsx / .csv)</strong>
          <p style="color:#5F5D5D;margin:6px 0 10px;">Parsed 42 tasks, 18 FS/SS/FF dependencies, 3 milestones · 0 circular loops detected.</p>
          <button class="btn btn-accent" id="sim-import">Simulate Import Commit</button>
        </div>
      </div>
      <div class="status-line mono" id="pm-status">[READY] ${escapeHtml(stack.frontend)} · ${escapeHtml(stack.backend)} · ${escapeHtml(stack.database)}</div>
    </div>
  </div>
  <script>
    (function() {
      var tabs = document.querySelectorAll('.tab');
      var panels = document.querySelectorAll('.panel');
      var status = document.getElementById('pm-status');
      tabs.forEach(function(t) {
        t.addEventListener('click', function() {
          tabs.forEach(function(x) { x.classList.remove('active'); });
          panels.forEach(function(p) { p.classList.remove('active'); });
          t.classList.add('active');
          var target = document.getElementById('panel-' + t.getAttribute('data-tab'));
          if (target) target.classList.add('active');
          if (status) status.textContent = '[VIEW] Switched to ' + t.textContent;
        });
      });
      var sec = 860, running = false, iv = null;
      var readout = document.getElementById('timer-readout');
      var toggle = document.getElementById('timer-toggle');
      var reset = document.getElementById('timer-reset');
      function renderTime() {
        var h = String(Math.floor(sec / 3600)).padStart(2, '0');
        var m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
        var s = String(sec % 60).padStart(2, '0');
        if (readout) readout.textContent = h + ':' + m + ':' + s;
      }
      if (toggle) toggle.addEventListener('click', function() {
        running = !running;
        toggle.textContent = running ? 'Pause' : 'Start Timer';
        if (running) iv = setInterval(function() { sec += 1; renderTime(); }, 1000);
        else if (iv) clearInterval(iv);
      });
      if (reset) reset.addEventListener('click', function() {
        running = false; if (iv) clearInterval(iv);
        if (toggle) toggle.textContent = 'Start Timer'; sec = 0; renderTime();
      });
      var imp = document.getElementById('sim-import');
      if (imp) imp.addEventListener('click', function() {
        if (status) status.textContent = '[IMPORT] Committed 42 tasks & 18 dependencies into workspace';
      });
    })();
  </script>
</body>
</html>`;
}

export function buildSandboxedMockupHtml({
  projectName,
  oneLiner,
  stack,
  entities,
  endpoints,
  metrics,
  domain,
}: {
  projectName: string;
  oneLiner: string;
  stack: StudioStackSelection;
  entities: BlueprintEntity[];
  endpoints: BlueprintEndpoint[];
  metrics?: Array<{ label: string; value: string }>;
  domain?: string;
}): string {
  if (domain === 'project-management') {
    return buildProjectManagementMockupHtml({ projectName, oneLiner, stack, metrics });
  }
  const safeName = escapeHtml(projectName);
  const safeOneLiner = escapeHtml(oneLiner);
  const safeMetrics = (
    metrics || [
      { label: 'Entitas Aktif', value: String(entities.length) },
      { label: 'Endpoint API', value: String(endpoints.length) },
      { label: 'Kesiapan Spec', value: '98/100' },
    ]
  )
    .map(
      (m) => `
      <div class="kpi">
        <div class="kpi-label">${escapeHtml(m.label)}</div>
        <div class="kpi-val">${escapeHtml(m.value)}</div>
      </div>`
    )
    .join('');

  const entityButtons = entities
    .map(
      (e, idx) =>
        `<button class="tab-btn${idx === 0 ? ' active' : ''}" data-entity="${escapeHtml(e.name)}">${escapeHtml(e.name)}</button>`
    )
    .join('');

  const rowsHtml = endpoints
    .map(
      (ep) => `
      <tr>
        <td><span class="method method-${escapeHtml(ep.method.toLowerCase())}">${escapeHtml(ep.method)}</span></td>
        <td class="mono">${escapeHtml(ep.path)}</td>
        <td>${escapeHtml(ep.description)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeName} — Preview</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #FCF9F8; color: #1C1B1B; }
  .shell { max-width: 980px; margin: 0 auto; padding: 24px; }
  .topbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 18px; border-bottom: 1px solid #EAE7E7; margin-bottom: 20px; }
  .brand { font-weight: 700; font-size: 18px; letter-spacing: -0.02em; }
  .sub { font-size: 13px; color: #5F5D5D; margin-top: 4px; max-width: 600px; }
  .cta { background: #FF4400; color: #fff; border: 0; border-radius: 8px; padding: 9px 14px; font-size: 12px; font-weight: 600; cursor: pointer; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .kpi { background: #fff; border: 1px solid #EAE7E7; border-radius: 12px; padding: 16px; }
  .kpi-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #6B6969; }
  .kpi-val { font-size: 24px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }
  .card { background: #fff; border: 1px solid #EAE7E7; border-radius: 12px; padding: 18px; margin-bottom: 16px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
  .tab-btn { background: #FCF9F8; border: 1px solid #EAE7E7; border-radius: 8px; padding: 6px 12px; font-size: 12px; font-weight: 600; color: #5F5D5D; cursor: pointer; }
  .tab-btn.active { background: #1C1B1B; color: #fff; border-color: #1C1B1B; }
  .status-bar { font-size: 12px; color: #5F5D5D; padding: 10px 12px; border-radius: 8px; background: #FCF9F8; border: 1px solid #EAE7E7; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #F0EDED; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6B6969; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .method { display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 10px; }
  .method-get { background: #E0F2FE; color: #0369A1; }
  .method-post { background: #DCFCE7; color: #15803D; }
  .method-patch { background: #FEF3C7; color: #B45309; }
  .footer { font-size: 11px; color: #6B6969; margin-top: 12px; }
</style>
</head>
<body>
  <div class="shell">
    <div class="topbar">
      <div>
        <div class="brand">${safeName}</div>
        <div class="sub">${safeOneLiner}</div>
      </div>
      <button class="cta" id="sim-action">+ Buat Data Baru</button>
    </div>
    <div class="kpis">${safeMetrics}</div>
    <div class="card">
      <div class="tabs">${entityButtons}</div>
      <div class="status-bar" id="status-line">Menampilkan modul aktif: <strong>${escapeHtml(entities[0]?.name || 'Workspace')}</strong> · Stack: ${escapeHtml(stack.frontend)} · ${escapeHtml(stack.backend)}</div>
      <table>
        <thead><tr><th>Method</th><th>Endpoint</th><th>Fungsi</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="footer">Interactive Sandboxed Preview · ${escapeHtml(stack.database)} · ${escapeHtml(stack.auth)}</div>
    </div>
  </div>
  <script>
    (function() {
      var status = document.getElementById('status-line');
      var buttons = document.querySelectorAll('.tab-btn');
      buttons.forEach(function(btn) {
        btn.addEventListener('click', function() {
          buttons.forEach(function(b) { b.classList.remove('active'); });
          btn.classList.add('active');
          if (status) status.textContent = 'Menampilkan modul aktif: ' + btn.getAttribute('data-entity') + ' (interaksi lokal sandbox aktif)';
        });
      });
      var cta = document.getElementById('sim-action');
      var count = 0;
      if (cta) {
        cta.addEventListener('click', function() {
          count += 1;
          if (status) status.textContent = 'Simulasi aksi #' + count + ' berhasil dicatat pada preview lokal.';
        });
      }
    })();
  </script>
</body>
</html>`;
}

export function buildFloorplan(
  stack: StudioStackSelection,
  entities: BlueprintEntity[],
  endpoints: BlueprintEndpoint[]
) {
  return {
    nodes: [
      {
        id: 'frontend',
        type: 'frontend',
        label: 'Web Client',
        tech: stack.frontend,
        port: 5173,
        role: 'UI & State Orchestration',
        endpoints: ['/', '/dashboard', '/settings'],
      },
      {
        id: 'backend',
        type: 'backend',
        label: 'API / oRPC Server',
        tech: stack.backend,
        port: 3000,
        role: 'Validation, Tenant Guards & Business Logic',
        endpoints: endpoints.map((e) => `${e.method} ${e.path}`),
      },
      {
        id: 'auth',
        type: 'auth',
        label: 'Session & Auth',
        tech: stack.auth,
        role: 'HttpOnly Signed Cookies & RBAC',
        endpoints: ['POST /api/auth/sign-in', 'POST /api/auth/sign-out'],
      },
      {
        id: 'database',
        type: 'database',
        label: 'Primary Store',
        tech: stack.database,
        role: `${entities.length} relational models`,
        endpoints: entities.map((e) => e.name),
      },
    ],
    edges: [
      { id: 'e1', source: 'frontend', target: 'backend', label: 'oRPC / OpenAPI' },
      { id: 'e2', source: 'backend', target: 'auth', label: 'Verify Cookie' },
      { id: 'e3', source: 'backend', target: 'database', label: 'Scoped Queries' },
    ],
  };
}

export function buildPhasedTasks(
  projectName: string,
  stack: StudioStackSelection,
  entities: BlueprintEntity[]
) {
  return [
    {
      id: 't1',
      phase: 'Phase 1 · Bootstrap',
      title: `Inisialisasi proyek ${projectName} (${stack.frontend} + ${stack.backend})`,
      done: true,
    },
    {
      id: 't2',
      phase: 'Phase 2 · Data & Auth',
      title: `Terapkan skema ${stack.database} untuk ${entities.length} entitas (${entities.map((e) => e.name).join(', ')})`,
      done: false,
    },
    {
      id: 't3',
      phase: 'Phase 2 · Data & Auth',
      title: `Pasang ${stack.auth} dengan filter workspaceId pada seluruh endpoint`,
      done: false,
    },
    {
      id: 't4',
      phase: 'Phase 3 · UI & Verifikasi',
      title: 'Hubungkan tampilan utama ke oRPC / API, uji E2E, dan siapkan deploy container',
      done: false,
    },
  ];
}

export function buildMcpConfigJson(
  projectName: string,
  baseUrl = 'https://mantraroom.my.id'
): string {
  const cleanBase = String(baseUrl || 'https://mantraroom.my.id').replace(/\/+$/, '');
  return JSON.stringify(
    {
      mcpServers: {
        'mantra-forge': {
          url: `${cleanBase}/mcp`,
          project: slugifyName(projectName),
          transport: 'streamable-http',
        },
      },
    },
    null,
    2
  );
}

export function scoreContextPack(
  files: StudioGeneratedFile[] = [],
  stack: Partial<StudioStackSelection> = {},
  entities: Array<{ name: string }> = []
) {
  const byPath = new Map(files.map((f) => [f.path, f.content || '']));
  const drizzleSchema = byPath.get('server/db/schema.ts') || '';
  const prismaSchema = byPath.get('prisma/schema.prisma') || '';
  const schemaContent = drizzleSchema || prismaSchema;

  const hasAllEntities = entities.every((e) => {
    if (!schemaContent) return false;
    return (
      schemaContent.includes(`model ${e.name}`) ||
      new RegExp(
        `export\\s+const\\s+${e.name.charAt(0).toLowerCase() + e.name.slice(1)}\\s*=`,
        'i'
      ).test(schemaContent) ||
      schemaContent.toLowerCase().includes(`type ${e.name.toLowerCase()}`)
    );
  });

  const checks = [
    {
      id: 'ide-rules',
      label: 'IDE Agent Rules (CLAUDE.md, AGENTS.md, .cursor/rules)',
      passed: Boolean(
        (byPath.get('CLAUDE.md')?.length || 0) > 100 &&
        ((byPath.get('.cursorrules')?.length || 0) > 60 ||
          (byPath.get('.cursor/rules/project.mdc')?.length || 0) > 60)
      ),
    },
    {
      id: 'prd-spec',
      label: 'Cross-Builder Specs (SPEC.md, DESIGN.md, HANDOFF.md, PRD.md)',
      passed: Boolean(
        (byPath.get('PRD.md')?.length || 0) > 200 &&
        (byPath.get('SPEC.md')?.length || 0) > 100 &&
        (byPath.get('HANDOFF.md')?.length || 0) > 80
      ),
    },
    {
      id: 'schema-coverage',
      label: 'Database Schema mencakup semua entitas',
      passed: Boolean(schemaContent) && hasAllEntities,
    },
    {
      id: 'stack-consistency',
      label: 'Konsistensi stack antara PRD & CLAUDE.md',
      passed: Boolean(
        stack.frontend &&
        (byPath.get('CLAUDE.md') || '').includes(stack.frontend) &&
        (byPath.get('PRD.md') || '').includes(stack.frontend)
      ),
    },
    {
      id: 'no-placeholders',
      label: 'Bebas placeholder [TODO] / YOUR_API_KEY_HERE',
      passed: files.every(
        (f) => !/(\[TODO\]|\[FILL\]|YOUR_API_KEY_HERE|PLACEHOLDER)/i.test(f.content || '')
      ),
    },
    {
      id: 'runnable-scaffold',
      label: 'Starter Server, UI Scaffold & OpenAPI tersedia',
      passed: Boolean(byPath.get('server/index.ts') && byPath.get('src/App.tsx')),
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  return { score, checks, passedCount, totalCount: checks.length };
}

export function generateDemoProject({
  scenarioId = 'saas-crm',
  idea = '',
  projectName = '',
  stack = null,
  socraticAnswers = null,
}: {
  scenarioId?: string;
  idea?: string;
  projectName?: string;
  stack?: Partial<StudioStackSelection> | null;
  socraticAnswers?: Record<string, string> | null;
} = {}) {
  const baseScenario = resolveDemoScenario(scenarioId);
  const isCustomIdea = Boolean(idea && idea.trim() && idea.trim() !== baseScenario.idea);
  const resolvedIdea = idea && idea.trim() ? idea.trim() : baseScenario.idea;
  const analysis = isCustomIdea ? analyzePromptIntent(resolvedIdea) : null;

  const matchedPresetScenario =
    isCustomIdea &&
    analysis &&
    (analysis.domain === 'ecommerce' || analysis.domain === 'ai-copilot')
      ? resolveDemoScenario(analysis.domain === 'ecommerce' ? 'ecommerce-store' : 'ai-copilot')
      : baseScenario;

  const autoStack = isCustomIdea ? pickSynergisticStack(resolvedIdea) : baseScenario.stack;
  const resolvedStack: StudioStackSelection = stack ? { ...autoStack, ...stack } : { ...autoStack };

  const customBlueprint =
    isCustomIdea && analysis
      ? buildDomainBlueprint(analysis, resolvedStack as unknown as Record<string, string>)
      : null;

  const resolvedName =
    projectName && projectName.trim() && !(isCustomIdea && isPresetProjectName(projectName))
      ? projectName.trim()
      : isCustomIdea
        ? analysis?.derivedName || deriveSmartProjectName(resolvedIdea)
        : baseScenario.projectName;

  const resolvedArchetype = customBlueprint?.archetype || matchedPresetScenario.archetype;
  const resolvedEntities = customBlueprint?.entities || matchedPresetScenario.entities;
  const resolvedEndpoints = customBlueprint?.endpoints || matchedPresetScenario.endpoints;
  const resolvedQuestions =
    customBlueprint?.socraticQuestions || matchedPresetScenario.socraticQuestions;
  const resolvedMetrics = customBlueprint?.metrics || matchedPresetScenario.metrics;

  const resolvedAnswers: Record<string, string> = {
    ...Object.fromEntries(resolvedQuestions.map((q) => [q.id, q.defaultAnswer])),
    ...socraticAnswers,
  };

  const oneLiner =
    customBlueprint?.oneLiner ||
    (isCustomIdea
      ? `${resolvedName} — arsitektur full-stack ${resolvedStack.frontend} + ${resolvedStack.backend} + ${resolvedStack.database}.`
      : baseScenario.oneLiner);

  const usePrisma = isPrismaStack(resolvedStack.database);
  const schemaPath = usePrisma ? 'prisma/schema.prisma' : 'server/db/schema.ts';

  const metaForCodegen = {
    projectName: resolvedName,
    oneLiner,
    isMultiTenant: true,
    techStack: {
      framework: resolvedStack.frontend,
      backend: resolvedStack.backend,
      database: resolvedStack.database,
      auth: resolvedStack.auth,
    },
    entities: resolvedEntities.map((e) => ({
      name: e.name,
      fields: e.fields
        .filter((f) => f.name !== 'id')
        .map((f) => ({
          name: f.name,
          type: f.type.split(' ')[0].replace(/\?$/, ''),
          optional: f.type.includes('?'),
          isRequired: !f.type.includes('?'),
        })),
    })),
  };
  const codegenTags = { database: [resolvedStack.database] };
  const projectIR = buildProjectIR(metaForCodegen, codegenTags);

  const prdMarkdown = buildPrdMarkdown({
    projectName: resolvedName,
    oneLiner,
    idea: resolvedIdea,
    stack: resolvedStack,
    entities: resolvedEntities,
    endpoints: resolvedEndpoints,
    socraticQuestions: resolvedQuestions,
    socraticAnswers: resolvedAnswers,
    analysis,
  });

  const tasks =
    customBlueprint?.tasks || buildPhasedTasks(resolvedName, resolvedStack, resolvedEntities);
  const crossDocs = buildCrossBuilderDocs({
    projectName: resolvedName,
    oneLiner,
    idea: resolvedIdea,
    stack: resolvedStack,
    entities: resolvedEntities,
    endpoints: resolvedEndpoints,
    usePrisma,
  });

  const schemaContent = usePrisma
    ? buildPrismaFromEntities(metaForCodegen, codegenTags)
    : buildDrizzleSchemaFromEntities(metaForCodegen, codegenTags);

  const files: StudioGeneratedFile[] = [
    {
      path: 'SPEC.md',
      name: 'SPEC.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.specMd,
    },
    {
      path: 'DESIGN.md',
      name: 'DESIGN.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.designMd,
    },
    {
      path: 'HANDOFF.md',
      name: 'HANDOFF.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.handoffMd,
    },
    {
      path: 'PRD.md',
      name: 'PRD.md',
      language: 'markdown',
      category: 'spec',
      content: prdMarkdown,
    },
    {
      path: 'ARCHITECTURE.md',
      name: 'ARCHITECTURE.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.architectureMd,
    },
    {
      path: 'API_CONTRACT.md',
      name: 'API_CONTRACT.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.apiContractMd,
    },
    {
      path: 'BUILD_ORDER.md',
      name: 'BUILD_ORDER.md',
      language: 'markdown',
      category: 'spec',
      content: buildExecutionPlanMarkdown({
        projectName: resolvedName,
        stack: resolvedStack as unknown as Record<string, string>,
        tasks,
        analysis: analysis || analyzePromptIntent(resolvedIdea),
      }),
    },
    {
      path: 'TESTING_PLAN.md',
      name: 'TESTING_PLAN.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.testingPlanMd,
    },
    {
      path: 'DEPLOYMENT.md',
      name: 'DEPLOYMENT.md',
      language: 'markdown',
      category: 'spec',
      content: crossDocs.deploymentMd,
    },
    ...(isCustomIdea && analysis?.signals?.hasDesignSystem
      ? [
          {
            path: 'DESIGN_SYSTEM.md',
            name: 'DESIGN_SYSTEM.md',
            language: 'markdown',
            category: 'spec',
            content: buildDesignSystemMarkdown({ projectName: resolvedName, analysis }),
          },
        ]
      : []),
    {
      path: 'AGENTS.md',
      name: 'AGENTS.md',
      language: 'markdown',
      category: 'ide',
      content: buildAgentsManifest({
        projectName: resolvedName,
        stack: resolvedStack,
        entities: resolvedEntities,
        schemaPath,
      }),
    },
    {
      path: 'CLAUDE.md',
      name: 'CLAUDE.md',
      language: 'markdown',
      category: 'ide',
      content: buildAgentRules({
        projectName: resolvedName,
        stack: resolvedStack,
        entities: resolvedEntities,
        endpoints: resolvedEndpoints,
      }),
    },
    {
      path: '.cursor/rules/project.mdc',
      name: 'project.mdc',
      language: 'markdown',
      category: 'ide',
      content: buildCursorRules({ projectName: resolvedName, stack: resolvedStack, schemaPath }),
    },
    {
      path: '.cursorrules',
      name: '.cursorrules',
      language: 'markdown',
      category: 'ide',
      content: buildCursorRules({ projectName: resolvedName, stack: resolvedStack, schemaPath }),
    },
    {
      path: '.clinerules',
      name: '.clinerules',
      language: 'markdown',
      category: 'ide',
      content: `Read SPEC.md, DESIGN.md, and .agent/INDEX.md before writing code for ${resolvedName}.\nRun bun run check before finalizing changes.\n`,
    },
    {
      path: '.agent/api/openapi.yaml',
      name: 'openapi.yaml',
      language: 'yaml',
      category: 'spec',
      content: emitOpenApiSpec(projectIR),
    },
    {
      path: schemaPath,
      name: usePrisma ? 'schema.prisma' : 'schema.ts',
      language: usePrisma ? 'prisma' : 'typescript',
      category: 'schema',
      content: schemaContent,
    },
    ...(!usePrisma
      ? [
          {
            path: 'drizzle.config.ts',
            name: 'drizzle.config.ts',
            language: 'typescript',
            category: 'schema',
            content: buildDrizzleConfig(metaForCodegen, codegenTags),
          },
        ]
      : []),
    {
      path: 'server/index.ts',
      name: 'index.ts',
      language: 'typescript',
      category: 'backend',
      content: buildServerEntry({
        projectName: resolvedName,
        stack: resolvedStack,
        endpoints: resolvedEndpoints,
      }),
    },
    {
      path: 'src/App.tsx',
      name: 'App.tsx',
      language: 'typescript',
      category: 'frontend',
      content: buildAppComponent({
        projectName: resolvedName,
        oneLiner,
        entities: resolvedEntities,
        metrics: resolvedMetrics,
      }),
    },
    {
      path: '.env.example',
      name: '.env.example',
      language: 'shell',
      category: 'config',
      content: `DATABASE_URL="file:./data/app.db"\nBETTER_AUTH_SECRET="generate-32-char-random-secret"\nPORT=3000\n`,
    },
  ];

  const floorplan = buildFloorplan(resolvedStack, resolvedEntities, resolvedEndpoints);
  const contract = { entities: resolvedEntities, endpoints: resolvedEndpoints };
  const mockupHtml = buildSandboxedMockupHtml({
    projectName: resolvedName,
    oneLiner,
    stack: resolvedStack,
    entities: resolvedEntities,
    endpoints: resolvedEndpoints,
    metrics: resolvedMetrics,
    domain: analysis?.domain || baseScenario.id,
  });
  files.push({
    path: 'preview/index.html',
    name: 'index.html',
    language: 'html',
    category: 'preview',
    content: mockupHtml,
  });
  const validation = scoreContextPack(files, resolvedStack, resolvedEntities);
  const mcpConfig = buildMcpConfigJson(resolvedName);

  return {
    id: isCustomIdea ? `custom-${slugifyName(resolvedName)}` : `demo-${baseScenario.id}`,
    scenarioId: isCustomIdea ? 'custom' : baseScenario.id,
    detectedDomain: analysis?.domain || baseScenario.id,
    isDemo: true,
    projectName: resolvedName,
    archetype: resolvedArchetype,
    oneLiner,
    idea: resolvedIdea,
    stack: resolvedStack,
    socraticQuestions: resolvedQuestions,
    socraticAnswers: resolvedAnswers,
    prdMarkdown,
    floorplan,
    contract,
    files,
    mockupHtml,
    tasks,
    validation,
    mcpConfig,
  };
}

export function applyDemoPatch(
  files: StudioGeneratedFile[] = [],
  instruction = '',
  activePath = 'PRD.md'
) {
  const cleanInstruction = String(instruction || '').trim();
  if (!cleanInstruction) {
    return { updatedFiles: files, summary: 'Instruksi kosong.' };
  }
  const targetPath = files.some((f) => f.path === activePath) ? activePath : files[0]?.path;
  if (!targetPath) {
    return { updatedFiles: files, summary: 'Tidak ada file untuk diperbarui.' };
  }
  const timestamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const updatedFiles = files.map((f) => {
    if (f.path !== targetPath) return f;
    const isCode = /\.(ts|tsx|js|jsx|prisma|yaml)$/.test(f.path);
    const addition = isCode
      ? `\n// Patch (${timestamp}): ${cleanInstruction}\n`
      : `\n\n## Catatan Perubahan (${timestamp})\n- ${cleanInstruction}\n`;
    return { ...f, content: `${f.content}${addition}` };
  });

  return {
    updatedFiles,
    targetPath,
    summary: `Perubahan diterapkan pada ${targetPath} (Demo Mode). Hubungkan BYOK untuk refactoring penuh berbasis LLM.`,
  };
}
