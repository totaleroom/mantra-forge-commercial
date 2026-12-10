import { describe, it, expect, vi, afterEach } from 'vitest';
import { Hono } from 'hono';
import { byokRouter } from '../server/routes/byok.js';
import { studioHarnessRouter } from '../server/routes/studioHarness.js';
import { acpRouter } from '../server/routes/acp.js';
import { buildLiveMockupHtmlFromIR } from '../server/lib/liveMockupBuilder.js';

function createTestApp() {
  const app = new Hono();
  app.route('/', byokRouter);
  app.route('/', studioHarnessRouter);
  app.route('/', acpRouter);
  return app;
}

describe('Full Commercial User Flow E2E (BYOK -> Grill-Me R1/R2 -> PRD -> Synthesize + Live Mockup -> ACP)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('executes complete Tahap 0..4 flow with real IR entities and zero dummy mockup strings', async () => {
    const mockByok = {
      providerId: 'openai',
      apiKey: 'sk-test-e2e-123456',
      model: 'gpt-4o-mini',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target.endsWith('/models')) {
        return new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }, { id: 'gpt-4o' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const body = JSON.parse(String(init?.body || '{}'));
      const sys = String(body.messages?.[0]?.content || '');
      const usr = String(body.messages?.[1]?.content || '');

      // Tahap 0: Connectivity probe
      if (sys.includes('connectivity verification probe')) {
        return new Response(JSON.stringify({ choices: [{ message: { content: 'OK' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      // Tahap 1: Initial discovery questions
      if (sys.includes('Grill-Me initial discovery')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    headline: 'Rancang Sistem Klinik Gigi',
                    subheadline: 'Lengkapi asumsi inti sebelum arsitektur disusun.',
                    detectedDomain: 'Healthcare Clinic SaaS',
                    questions: [
                      {
                        id: 'target_user',
                        label: 'Pengguna',
                        question: 'Siapa pengguna utama sistem klinik?',
                        recommendedOption: 'Dokter Gigi & Resepsionis',
                        suggestedAnswers: ['Dokter Gigi & Resepsionis', 'Pasien Mandiri'],
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Tahap 2: Grill-Me Round 1 & Round 2
      if (sys.includes('Grill-Me Architectural Interrogation')) {
        const isRound2 = sys.includes('Round 2');
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    projectName: 'DentalCareOps',
                    detectedArchetype: 'Multi-Clinic Healthcare SaaS',
                    refinedIntent:
                      'Sistem manajemen jadwal pasien, rekam medis odontogram, dan penagihan klinik gigi multi-cabang.',
                    recommendedStack: {
                      framework: 'React + Vite',
                      backend: 'Hono',
                      database: 'SQLite',
                      auth: 'Better Auth',
                    },
                    questions: [
                      {
                        id: isRound2 ? 'q_r2_slot' : 'q_tenancy',
                        category: isRound2 ? 'scale' : 'auth',
                        affects: isRound2 ? 'Concurrency & Booking' : 'Prisma Schema & Tenancy',
                        question: isRound2
                          ? 'Bagaimana mencegah double-booking kursi dokter?'
                          : 'Bagaimana isolasi data antar cabang klinik?',
                        explanation: 'Menentukan struktur kunci unik dan filter workspace.',
                        edgeCaseRisk: isRound2
                          ? 'Dua resepsionis memesan jam dokter yang sama bersamaan.'
                          : 'Data rekam medis antar klinik bocor.',
                        options: [
                          {
                            label: isRound2
                              ? 'Unique slot constraint + transaction'
                              : 'Workspace-scoped tenant isolation',
                            value: isRound2 ? 'unique_tx' : 'workspace_scope',
                            description: 'Aman untuk operasi produksi.',
                            recommended: true,
                          },
                          {
                            label: 'Optimistic UI only',
                            value: 'ui_only',
                            description: 'Berisiko race condition.',
                            recommended: false,
                          },
                        ],
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Tahap 2.5: PRD
      if (usr.includes('Product Requirements Document (PRD)')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '---\ntitle: DentalCareOps PRD\n---\n# DentalCareOps\n\n## Architectural Decisions & Edge-Case Mitigations\n- Workspace isolation enforced.\n',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Tahap 3: ProjectMeta JSON
      if (usr.includes('entities') || sys.includes('ProjectMeta') || sys.includes('JSON')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    projectName: 'DentalCareOps',
                    oneLiner: 'Sistem manajemen jadwal dan rekam medis klinik gigi.',
                    appType: 'Healthcare SaaS',
                    tenancy: 'workspace',
                    isMultiTenant: true,
                    roles: ['clinic_admin', 'dentist', 'receptionist'],
                    coreFeatures: ['Antrean Pasien', 'Jadwal Dokter', 'Odontogram Digital'],
                    keyFlows: ['Registrasi Pasien', 'Booking Jadwal', 'Invoice Perawatan'],
                    entities: [
                      {
                        name: 'Patient',
                        description: 'Data pasien klinik gigi',
                        fields: [
                          { name: 'fullName', type: 'String' },
                          { name: 'phone', type: 'String' },
                        ],
                      },
                      {
                        name: 'Appointment',
                        description: 'Jadwal kunjungan perawatan',
                        fields: [
                          { name: 'visitDate', type: 'DateTime' },
                          { name: 'status', type: 'String' },
                        ],
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Tahap 3: Living docs (simulate 1 partial failure on domain_glossary to test allSettled resilience!)
      if (usr.includes('domain_glossary')) {
        return new Response(JSON.stringify({ error: { message: 'Transient upstream blip' } }), {
          status: 500,
        });
      }

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  '# Generated Living Specification\n\nGrounded in DentalCareOps Project IR.',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const app = createTestApp();

    // Tahap 0: Models + Test
    const modelsRes = await app.request('/api/byok/models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mockByok),
    });
    expect(modelsRes.status).toBe(200);

    const testRes = await app.request('/api/byok/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mockByok),
    });
    expect(testRes.status).toBe(200);
    const testJson = (await testRes.json()) as { ok: boolean };
    expect(testJson.ok).toBe(true);

    // Tahap 1: Initial Discovery Questions
    const initRes = await app.request('/api/studio/initial-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Aplikasi klinik gigi multi-cabang', byok: mockByok }),
    });
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as { questions: Array<{ recommendedOption?: string }> };
    expect(initJson.questions[0].recommendedOption).toBe('Dokter Gigi & Resepsionis');

    // Tahap 2: Grill-Me Round 1 & Round 2
    const r1Res = await app.request('/api/studio/socratic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Aplikasi klinik gigi multi-cabang dengan jadwal dokter dan rekam medis',
        initialAnswers: { target_user: 'Dokter Gigi & Resepsionis' },
        round: 1,
        byok: mockByok,
      }),
    });
    expect(r1Res.status).toBe(200);
    interface GrillQuestion {
      id: string;
      affects?: string;
      edgeCaseRisk?: string;
      options: Array<{ recommended?: boolean }>;
    }
    const r1Json = (await r1Res.json()) as {
      round: number;
      refinedIntent: string;
      questions: GrillQuestion[];
    };
    expect(r1Json.round).toBe(1);
    expect(r1Json.questions[0].affects).toBeTruthy();
    expect(r1Json.questions[0].edgeCaseRisk).toBeTruthy();
    expect(r1Json.questions[0].options.some((o) => o.recommended)).toBe(true);

    const r2Res = await app.request('/api/studio/socratic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: r1Json.refinedIntent,
        previousAnswers: { q_tenancy: 'workspace_scope' },
        round: 2,
        byok: mockByok,
      }),
    });
    expect(r2Res.status).toBe(200);
    const r2Json = (await r2Res.json()) as { round: number; questions: GrillQuestion[] };
    expect(r2Json.round).toBe(2);
    expect(r2Json.questions[0].id).toBe('q_r2_slot');

    // Tahap 2.5: PRD
    const prdRes = await app.request('/api/studio/prd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: r1Json.refinedIntent,
        projectName: 'DentalCareOps',
        socraticAnswers: { q_tenancy: 'workspace_scope', q_r2_slot: 'unique_tx' },
        grillQuestions: [...r1Json.questions, ...r2Json.questions],
        byok: mockByok,
      }),
    });
    expect(prdRes.status).toBe(200);
    const prdJson = (await prdRes.json()) as { prd: string };
    expect(prdJson.prd).toContain('DentalCareOps');

    // Tahap 3: Full Synthesis + Live Mockup (with 1 partial doc failure tolerated + IR fallback)
    const synthRes = await app.request('/api/studio/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: r1Json.refinedIntent,
        projectName: 'DentalCareOps',
        prd: prdJson.prd,
        socraticAnswers: { q_tenancy: 'workspace_scope', q_r2_slot: 'unique_tx' },
        byok: mockByok,
      }),
    });
    expect(synthRes.status).toBe(200);
    const synthJson = (await synthRes.json()) as {
      ok: boolean;
      projectName: string;
      files: Array<{ path: string; content: string }>;
      completeness: { score: number };
      blueprint: { contract: { entities: unknown[] } };
      mockupHtml: string;
    };
    expect(synthJson.ok).toBe(true);
    expect(synthJson.files.length).toBeGreaterThanOrEqual(25);
    expect(synthJson.completeness.score).toBe(100);
    expect(synthJson.blueprint.contract.entities.length).toBeGreaterThanOrEqual(2);
    expect(synthJson.mockupHtml).toContain('DentalCareOps');
    expect(synthJson.mockupHtml).toContain('Patient');
    expect(synthJson.mockupHtml).toContain('Appointment');
    expect(synthJson.mockupHtml).not.toContain('AeroStride');
    expect(synthJson.mockupHtml).not.toContain('admin@mantra.com');

    // Verify mockup/index.html is included in downloadable files and packs cleanly into a real ZIP
    const mockupFile = synthJson.files.find((f) => f.path === 'mockup/index.html');
    expect(mockupFile).toBeDefined();
    expect(mockupFile?.content).toContain('<!DOCTYPE html>');

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const f of synthJson.files) {
      zip.file(f.path, f.content);
    }
    zip.file('MANIFEST.json', JSON.stringify({ title: synthJson.projectName }));
    const zipBuf = await zip.generateAsync({ type: 'nodebuffer' });
    expect(zipBuf.length).toBeGreaterThan(5000);

    const unpacked = await JSZip.loadAsync(zipBuf);
    expect(unpacked.file('mockup/index.html')).not.toBeNull();
    expect(
      unpacked.file('server/db/schema.ts') ?? unpacked.file('prisma/schema.prisma')
    ).not.toBeNull();
    expect(unpacked.file('.agent/api/openapi.yaml')).not.toBeNull();
    expect(unpacked.file('AGENT_HANDOFF.md')).not.toBeNull();
    expect(unpacked.file('AGENTS.md')).not.toBeNull();
    expect(unpacked.file('CLAUDE.md')).not.toBeNull();
    expect(unpacked.file('MANIFEST.json')).not.toBeNull();

    // Tahap 3: On-demand /api/studio/mockup
    const mockupRes = await app.request('/api/studio/mockup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: 'DentalCareOps',
        blueprint: synthJson.blueprint,
        prompt: r1Json.refinedIntent,
      }),
    });
    expect(mockupRes.status).toBe(200);
    const mockupJson = (await mockupRes.json()) as { ok: boolean; mockupHtml: string };
    expect(mockupJson.ok).toBe(true);
    expect(mockupJson.mockupHtml).toContain('DentalCareOps');

    // Tahap 4: ACP Handoff Flow (authenticated session)
    const { auth } = await import('../server/auth.js');
    vi.spyOn(auth.api, 'getSession').mockResolvedValue({
      user: { id: 'e2e-user', email: 'e2e@example.com', role: 'user' },
      session: { id: 'e2e-sess' },
    } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);

    const initAcp = await app.request('/api/acp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    expect(initAcp.status).toBe(200);

    const newSess = await app.request('/api/acp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'session/new',
        params: { cwd: '/workspace', byok: mockByok },
      }),
    });
    expect(newSess.status).toBe(200);
    const sessJson = (await newSess.json()) as { result: { sessionId: string } };
    const sid = sessJson.result.sessionId;
    expect(sid).toBeTruthy();

    const manifestPrompt = await app.request('/api/acp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'session/prompt',
        params: { sessionId: sid, prompt: '/manifest' },
      }),
    });
    expect(manifestPrompt.status).toBe(200);
    const manifestJson = (await manifestPrompt.json()) as { result?: { text?: string } };
    expect(manifestJson.result?.text).toBeTruthy();

    expect(fetchMock).toHaveBeenCalled();
  });

  it('buildLiveMockupHtmlFromIR escapes XSS payloads safely', () => {
    const html = buildLiveMockupHtmlFromIR(
      { projectName: '<script>alert("xss")</script>SafeApp' },
      {
        entities: [{ modelName: 'Order', fields: [{ name: 'total', prismaType: 'Int' }] }],
        endpoints: [],
      }
    );
    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;SafeApp');
  });
});
