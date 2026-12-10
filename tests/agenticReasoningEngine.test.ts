import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

const { callServerLLMMock } = vi.hoisted(() => ({
  callServerLLMMock: vi.fn(),
}));

vi.mock('../server/lib/serverLlm.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../server/lib/serverLlm.js')>();
  return {
    ...actual,
    callServerLLM: callServerLLMMock,
  };
});

vi.mock('../server/auth.js', () => ({
  auth: {
    api: {
      getSession: vi.fn(async () => null),
    },
  },
}));

import {
  extractJsonObject,
  extractDomainProfile,
  evaluateStackMatrix,
  auditStackCohesion,
  auditPrdCompleteness,
  auditAndNormalizeGrillQuestions,
  runAgenticStackAndPrd,
  type VerboseTraceEvent,
} from '../server/lib/agenticReasoningEngine.js';
import { studioHarnessRouter } from '../server/routes/studioHarness.js';
import { isWhitelistedSuperadminEmail, SUPERADMIN_EMAILS } from '../server/lib/superadmin.js';

describe('Model-Agnostic Agentic Reasoning Engine (Tools + Thinking + Critique Loops)', () => {
  const byok = {
    providerId: 'openrouter',
    apiKey: 'sk-test-agentic',
    model: 'small-fast-model-7b',
  };

  beforeEach(() => {
    callServerLLMMock.mockReset();
  });

  it('extracts JSON cleanly despite <think> blocks, markdown fences, and trailing commas', () => {
    const noisy = `<think>Let me analyze the architecture carefully...</think>
Here is your JSON:
\`\`\`json
{
  "projectName": "KopiKawan POS",
  "stack": { "frontend": "React + Vite", },
}
\`\`\`
Hope this helps!`;
    const parsed = extractJsonObject<{ projectName: string; stack: { frontend: string } }>(noisy);
    expect(parsed).not.toBeNull();
    expect(parsed?.projectName).toBe('KopiKawan POS');
    expect(parsed?.stack.frontend).toBe('React + Vite');
  });

  it('analyzes diverse non-Totale domains cleanly (POS, Healthcare, Marketplace)', () => {
    const pos = extractDomainProfile(
      'Aplikasi kasir POS kedai kopi multi-cabang dengan stok bahan baku, shift kasir, dan pembayaran QRIS untuk tablet.'
    );
    expect(pos.domainCategory).toBe('Retail POS & Inventory Operations');
    expect(pos.signals.needsPayments).toBe(true);
    expect(pos.signals.needsMultiTenant).toBe(true);
    expect(pos.detectedEntities).toContain('Branch');

    const clinic = extractDomainProfile(
      'Platform klinik rawat jalan dengan booking jadwal dokter, rekam medis pasien terenkripsi, dan audit log.'
    );
    expect(clinic.domainCategory).toBe('Healthcare & Clinic Management');
    expect(clinic.signals.needsComplianceOrAudit).toBe(true);
    expect(clinic.detectedEntities).toContain('Patient');

    const market = extractDomainProfile(
      'Marketplace e-commerce multi-vendor untuk UMKM kerajinan lokal dengan katalog produk, checkout, dan pengiriman.'
    );
    expect(market.domainCategory).toBe('E-Commerce & Marketplace');
    expect(market.signals.needsMultiTenant).toBe(true);
    expect(market.detectedEntities).toContain('Product');
  });

  it('builds realistic stack matrices and audits stack cohesion & PRD completeness', () => {
    const profile = extractDomainProfile(
      'Sistem kasir POS kedai kopi multi-cabang dengan pembayaran QRIS dan aplikasi tablet/mobile.'
    );
    const matrix = evaluateStackMatrix(profile, { q_1: 'Multi-cabang dengan PostgreSQL' });
    expect(matrix.recommendedBaseline.database).toContain('PostgreSQL');
    expect(matrix.constraintsSummary.length).toBeGreaterThanOrEqual(4);

    const weakStackAudit = auditStackCohesion(
      {
        stack: { frontend: 'React', backend: 'Node' },
        rationaleByLayer: { frontend: 'ok' },
        tradeOffSummary: 'short',
        keyRisksMitigated: [],
      },
      profile
    );
    expect(weakStackAudit.passed).toBe(false);
    expect(weakStackAudit.issues.length).toBeGreaterThanOrEqual(4);

    const shortPrdAudit = auditPrdCompleteness(
      '# Short PRD\nJust a draft.',
      profile,
      matrix.recommendedBaseline
    );
    expect(shortPrdAudit.passed).toBe(false);
    expect(shortPrdAudit.score).toBeLessThan(40);
  });

  it('triggers Pass 2 refinement loops for weak/noisy models and produces high-scoring Stack + PRD with full verbose trace', async () => {
    let callIdx = 0;
    callServerLLMMock.mockImplementation(async () => {
      callIdx += 1;
      // Call 1: Weak Stack Pass 1 (missing rationales & risks -> forces Critique Loop Pass 2)
      if (callIdx === 1) {
        return `<think>drafting stack...</think>${JSON.stringify({
          stack: {
            frontend: 'React + Vite',
            backend: 'Hono REST',
            database: 'PostgreSQL + Prisma',
            auth: 'Better-Auth',
            mobile: 'PWA Tablet',
            deploy: 'Docker VPS',
          },
          rationaleByLayer: {
            frontend: 'Cepat',
          },
          tradeOffSummary: 'Ringkas.',
          keyRisksMitigated: ['Risiko stok'],
        })}`;
      }
      // Call 2: Refined Stack Pass 2 (complete rationales & 3+ risks)
      if (callIdx === 2) {
        return JSON.stringify({
          stack: {
            frontend: 'React + Vite + Tailwind CSS',
            backend: 'Node.js + Hono REST API + Zod',
            database: 'PostgreSQL + Prisma ORM',
            auth: 'Better-Auth (Signed Cookie + RBAC Cabang)',
            mobile: 'Responsive Tablet & Mobile PWA dengan cache offline',
            deploy: 'Debian 13 VPS + Dokploy (Docker)',
          },
          rationaleByLayer: {
            frontend:
              'Antarmuka kasir responsif yang ringan di tablet kasir dan desktop owner dengan latensi input minimal.',
            backend:
              'Hono TypeScript cepat, hemat memori VPS, dan mudah memvalidasi transaksi kasir dengan Zod.',
            database:
              'PostgreSQL menjamin integritas transaksi stok BOM multi-cabang secara atomik tanpa race condition.',
            auth: 'Better-Auth menyediakan sesi cookie aman dan pembatasan peran Kasir, Manajer Cabang, serta Owner.',
            mobile:
              'PWA dapat langsung diinstal di tablet kasir tanpa menunggu review app store dan mendukung antrean offline.',
            deploy:
              'Dokploy di VPS Debian 13 mempermudah deploy Docker dengan backup database terotomasi.',
          },
          tradeOffSummary:
            'Memilih monorepo TypeScript (React + Hono + Prisma) dengan PWA untuk mempercepat rilis MVP multi-cabang sambil menjaga integritas transaksi stok dan biaya server VPS tetap efisien.',
          keyRisksMitigated: [
            'Double-deduct stok saat kasir klik bayar dua kali -> idempotency key + transaksi atomik PostgreSQL',
            'Kebocoran data antar cabang -> isolasi workspaceId & branchId wajib di middleware server',
            'Webhook QRIS palsu atau duplikat -> verifikasi signature timing-safe dan deduplikasi paymentId',
          ],
        });
      }
      // Call 3: Short PRD Pass 1 (forces PRD Critique Loop Pass 2)
      if (callIdx === 3) {
        return '# KopiKawan POS PRD\n\n## 1. Executive Summary\nAplikasi kasir multi-cabang untuk kedai kopi.\n';
      }
      // Call 4: PRD Expansion Pass 2 (fills all missing chapters)
      return `## 2. Keputusan Arsitektur (Grill-Me Decision Log)
| Area | Keputusan | Mitigasi Risiko |
| --- | --- | --- |
| Tenancy | Isolasi per cabang (branchId) | Middleware server wajib memvalidasi akses cabang |

## 3. Arsitektur & Stack Teknologi Terpilih
Frontend menggunakan React + Vite + Tailwind CSS, Backend Node.js + Hono REST API + Zod, Database PostgreSQL + Prisma ORM, Auth Better-Auth RBAC, dan Deployment Debian 13 VPS + Dokploy.

## 4. Model Data & Entitas Inti
Entitas inti mencakup Branch, Product, RecipeItem, InventoryItem, Order, Payment, ShiftRegister, dan AuditLog dengan isolasi multi-cabang.

## 5. Kebutuhan Fungsional MVP (P0 / P1 / P2)
- P0: Transaksi kasir POS, pemotongan stok BOM atomik, pembayaran Tunai & QRIS, buka/tutup shift.
- P1: Transfer stok antar cabang, stock opname, laporan laba rugi harian.
- P2: Program loyalitas member dan integrasi akuntansi.

## 6. Permukaan API & Integrasi
Endpoint REST: GET/POST /api/orders, GET/POST /api/inventory, POST /api/payments/qris/webhook dengan validasi Zod dan idempotensi.

## 7. Keamanan, Auth/RBAC & Persyaratan Non-Fungsional
Cookie sesi HttpOnly bertanda tangan server, enkripsi TLS, rate limiting, RBAC Owner/Manajer/Kasir, serta target waktu respons < 200ms p95.

## 8. Roadmap Fase Implementasi & Kriteria Penerimaan (QA Exit Criteria)
- Fase 1: Skema DB & Auth RBAC
- Fase 2: Kasir POS & Pemotongan Stok Atomik
- Fase 3: Pembayaran QRIS, Laporan & Uji End-to-End (lint, typecheck, test, build hijau).`;
    });

    const events: VerboseTraceEvent[] = [];
    const result = await runAgenticStackAndPrd(
      {
        prompt:
          'Bangun aplikasi POS kasir kedai kopi multi-cabang KopiKawan POS dengan stok bahan baku, shift kasir, dan QRIS di tablet.',
        projectName: 'KopiKawan POS',
        socraticAnswers: { q_1: 'Multi-cabang dengan isolasi branchId dan PostgreSQL' },
        byok,
      },
      (ev) => events.push(ev)
    );

    expect(result.ok).toBe(true);
    expect(result.qualityReport.stackIterations).toBe(2);
    expect(result.qualityReport.prdIterations).toBe(2);
    expect(result.qualityReport.stackScore).toBeGreaterThanOrEqual(85);
    expect(result.qualityReport.prdScore).toBeGreaterThanOrEqual(85);
    expect(result.qualityReport.toolsUsed).toContain('extract_domain_profile');
    expect(result.qualityReport.toolsUsed).toContain('evaluate_stack_matrix');
    expect(result.qualityReport.toolsUsed).toContain('audit_stack_cohesion');
    expect(result.qualityReport.toolsUsed).toContain('audit_prd_completeness');

    const phases = events.map((e) => e.phase);
    expect(phases).toContain('init');
    expect(phases).toContain('tool');
    expect(phases).toContain('thinking');
    expect(phases).toContain('validate');
    expect(phases).toContain('loop');
    expect(phases).toContain('done');
  });

  it('streams verbose SSE events from POST /api/studio/socratic-stream and POST /api/studio/stack-prd-stream', async () => {
    const app = new Hono();
    app.route('/', studioHarnessRouter);

    // 1. Test /api/studio/socratic-stream
    callServerLLMMock.mockResolvedValueOnce(
      JSON.stringify({
        projectName: 'MedikaFlow Clinic',
        detectedArchetype: 'Healthcare & Clinic Management',
        refinedIntent: 'Sistem manajemen antrean dan rekam medis klinik multi-cabang.',
        questions: [
          {
            id: 'q_1',
            category: 'auth',
            affects: 'RBAC & Rekam Medis',
            question: 'Bagaimana batas akses rekam medis antara dokter dan admin?',
            explanation: 'Menentukan kontrol akses data medis sensitif.',
            edgeCaseRisk:
              'Admin resepsionis bisa melihat catatan klinis sensitif bila tidak dipisah.',
            options: [
              {
                label: 'RBAC Ketat per Poli',
                value: 'rbac_strict',
                description: 'Dokter & perawat sesuai poli',
                recommended: true,
              },
              {
                label: 'RBAC Global Klinik',
                value: 'rbac_clinic',
                description: 'Semua tenaga medis satu klinik',
                recommended: false,
              },
            ],
          },
          {
            id: 'q_2',
            category: 'storage',
            affects: 'Database & Audit',
            question: 'Apakah riwayat perubahan rekam medis perlu immutable audit log?',
            explanation: 'Kepatuhan medis membutuhkan jejak revisi.',
            edgeCaseRisk: 'Data rekam medis dapat ditimpa tanpa jejak siapa yang mengubah.',
            options: [
              {
                label: 'Append-Only Audit Log',
                value: 'append',
                description: 'Setiap revisi tercatat permanen',
                recommended: true,
              },
              {
                label: 'Update Standar',
                value: 'std',
                description: 'Simpan versi terakhir saja',
                recommended: false,
              },
            ],
          },
          {
            id: 'q_3',
            category: 'workflow',
            affects: 'Antrean & Farmasi',
            question: 'Apakah resep dokter langsung masuk antrean apotek?',
            explanation: 'Menghubungkan modul EMR dengan stok obat.',
            edgeCaseRisk: 'Resep manual rawan salah dosis atau stok obat minus.',
            options: [
              {
                label: 'Terintegrasi Real-Time',
                value: 'rt',
                description: 'Otomatis potong stok saat disiapkan',
                recommended: true,
              },
              {
                label: 'Input Manual Farmasi',
                value: 'manual',
                description: 'Apoteker input ulang',
                recommended: false,
              },
            ],
          },
          {
            id: 'q_4',
            category: 'integration',
            affects: 'Pembayaran Klinik',
            question: 'Metode pembayaran apa yang perlu didukung pada MVP?',
            explanation: 'Menentukan modul kasir & webhook gateway.',
            edgeCaseRisk: 'Rekonsiliasi harian tidak cocok bila status bayar tidak tercatat.',
            options: [
              {
                label: 'Tunai + QRIS/VA',
                value: 'qris',
                description: 'Otomatis terkonfirmasi via webhook',
                recommended: true,
              },
              {
                label: 'Tunai & EDC Manual',
                value: 'manual',
                description: 'Tanpa integrasi gateway',
                recommended: false,
              },
            ],
          },
        ],
      })
    );

    const grillRes = await app.request('/api/studio/socratic-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt:
          'Bangun sistem manajemen klinik rawat jalan dengan rekam medis elektronik dan farmasi.',
        round: 1,
        byok,
      }),
    });

    expect(grillRes.status).toBe(200);
    expect(grillRes.headers.get('content-type')).toContain('text/event-stream');
    const grillBody = await grillRes.text();
    expect(grillBody).toContain('event: trace');
    expect(grillBody).toContain('extract_domain_profile');
    expect(grillBody).toContain('event: done');
    expect(grillBody).toContain('MedikaFlow Clinic');

    // 2. Test /api/studio/stack-prd-stream
    callServerLLMMock.mockReset();
    callServerLLMMock
      .mockResolvedValueOnce(
        JSON.stringify({
          stack: {
            frontend: 'React + Vite + Tailwind CSS',
            backend: 'Node.js + Hono REST API',
            database: 'PostgreSQL + Prisma ORM',
            auth: 'Better-Auth (RBAC Klinik)',
            mobile: 'Responsive Web PWA',
            deploy: 'Debian 13 VPS + Dokploy',
          },
          rationaleByLayer: {
            frontend: 'Cepat untuk input SOAP dokter dan antrean pasien di desktop maupun tablet.',
            backend: 'Hono menyediakan middleware RBAC cepat dan validasi Zod ketat.',
            database: 'PostgreSQL memastikan integritas relasi pasien, EMR, dan stok obat.',
            auth: 'Better-Auth mengamankan sesi cookie HttpOnly dan pembatasan peran tenaga medis.',
            mobile: 'PWA memudahkan pasien mendaftar antrean dari ponsel tanpa instalasi berat.',
            deploy: 'Dokploy mempermudah backup database rutin dan pemantauan healthcheck.',
          },
          tradeOffSummary:
            'Monorepo TypeScript dengan PostgreSQL memberi keseimbangan terbaik antara kepatuhan audit medis, kemudahan pengembangan AI agent, dan efisiensi VPS.',
          keyRisksMitigated: [
            'Akses EMR lintas peran -> RBAC ketat di middleware server',
            'Perubahan catatan medis tanpa jejak -> tabel AuditLog append-only',
            'Stok obat negatif saat ramai -> transaksi atomik Prisma',
          ],
        })
      )
      .mockResolvedValueOnce(
        `---
title: MedikaFlow Clinic PRD
---
# MedikaFlow Clinic — Product Requirements Document

## 1. Executive Summary & Target Personas
Platform operasional klinik rawat jalan untuk Admin, Dokter, Perawat, Apoteker, dan Pasien agar alur antrean, EMR, dan farmasi terintegrasi tanpa hambatan.

## 2. Keputusan Arsitektur (Grill-Me Decision Log)
| Area | Keputusan | Mitigasi |
| --- | --- | --- |
| RBAC | RBAC ketat per poli | Cek peran di setiap endpoint |
| Audit | Append-only audit log | Mencegah penghapusan riwayat EMR |

## 3. Arsitektur & Stack Teknologi Terpilih
React + Vite + Tailwind CSS, Node.js + Hono REST API, PostgreSQL + Prisma ORM, Better-Auth RBAC, dan Debian 13 VPS + Dokploy.

## 4. Model Data & Entitas Inti
Entitas: ClinicBranch, Patient, Practitioner, Appointment, MedicalRecord, Prescription, MedicineInventory, Invoice, AuditLog.

## 5. Kebutuhan Fungsional MVP (P0 / P1 / P2)
- P0: Registrasi pasien, jadwal poli, SOAP EMR, e-resep terhubung farmasi, kasir billing.
- P1: Pengingat antrean, laporan kunjungan & omzet harian.
- P2: Telekonsultasi video dan integrasi BPJS/asuransi.

## 6. Permukaan API & Integrasi
GET/POST /api/patients, GET/POST /api/appointments, GET/POST /api/medical-records, POST /api/billing/webhook dengan validasi Zod.

## 7. Keamanan, Auth/RBAC & Persyaratan Non-Fungsional
Sesi HttpOnly bertanda tangan, enkripsi data sensitif, audit log wajib pada setiap baca/ubah EMR, performa p95 < 250ms.

## 8. Roadmap Fase Implementasi & Kriteria Penerimaan (QA Exit Criteria)
Fase 0–3 dengan gerbang verifikasi lint, typecheck, unit test, build, dan pengujian E2E browser.`
      );

    const spRes = await app.request('/api/studio/stack-prd-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt:
          'Bangun sistem manajemen klinik rawat jalan dengan rekam medis elektronik dan farmasi.',
        projectName: 'MedikaFlow Clinic',
        socraticAnswers: { q_1: 'RBAC Ketat per Poli' },
        byok,
      }),
    });

    expect(spRes.status).toBe(200);
    expect(spRes.headers.get('content-type')).toContain('text/event-stream');
    const spBody = await spRes.text();
    expect(spBody).toContain('event: trace');
    expect(spBody).toContain('evaluate_stack_matrix');
    expect(spBody).toContain('audit_stack_cohesion');
    expect(spBody).toContain('audit_prd_completeness');
    expect(spBody).toContain('event: done');
    expect(spBody).toContain('MedikaFlow Clinic');
  });

  it('normalizes partial Grill-Me questions safely via auditAndNormalizeGrillQuestions', () => {
    const profile = extractDomainProfile('Aplikasi CRM penjualan untuk agensi digital.');
    const { questions, audit } = auditAndNormalizeGrillQuestions(
      [
        {
          question: 'Apakah multi-tenant per organisasi?',
          options: ['Ya, terisolasi per organisasi', 'Single workspace'],
        },
      ],
      1,
      profile
    );
    expect(questions.length).toBe(1);
    expect(questions[0].options[0].recommended).toBe(true);
    expect(audit.passed).toBe(false); // < 4 questions triggers loop
  });

  it('registers yuradhyan@gmail.com as a whitelisted superadmin across the registry', () => {
    expect(isWhitelistedSuperadminEmail('yuradhyan@gmail.com')).toBe(true);
    expect(isWhitelistedSuperadminEmail('YURADHYAN@GMAIL.COM')).toBe(true);
    expect(isWhitelistedSuperadminEmail('admin@mantra.com')).toBe(true);
    expect(isWhitelistedSuperadminEmail('regular.user@example.com')).toBe(false);
    expect(SUPERADMIN_EMAILS).toContain('yuradhyan@gmail.com');
  });
});
