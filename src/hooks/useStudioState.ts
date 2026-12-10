import JSZip from 'jszip';
import { useCallback, useEffect, useState } from 'react';
import {
  isByokConfigured,
  loadByokConfig,
  toByokPayload,
  type ByokConfig,
} from '../lib/byokClient.js';
import { orpc } from '../lib/orpc.js';
import type {
  BundleFile,
  CloudPackSummary,
  FloorplanGraph,
  GrillQuestion,
  HostedPreviewInfo,
  QualityReport,
  StackSelection,
  StudioStage,
  StudioTask,
  VerboseTraceEvent,
} from '../lib/studioTypes.js';
import {
  DEMO_SCENARIOS,
  generateDemoProject,
  pickSynergisticStack,
  resolveDemoScenario,
} from '../lib/studioV3Engine.js';

interface StreamResponseMap {
  questions?: GrillQuestion[];
  summary?: string;
  stack?: StackSelection;
  rationaleByLayer?: Record<string, string>;
  tradeOffSummary?: string;
  keyRisksMitigated?: string[];
  prd?: string;
  qualityReport?: QualityReport;
  files?: BundleFile[];
  floorplan?: FloorplanGraph;
  mockupHtml?: string;
  tasks?: StudioTask[];
  projectName?: string;
  detectedArchetype?: string;
  error?: string;
}

async function consumeSsePipeline(
  url: string,
  payload: Record<string, unknown>,
  onTrace: (ev: VerboseTraceEvent) => void
): Promise<StreamResponseMap> {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    let msg = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      if (parsed.error) msg = parsed.error;
    } catch {
      if (errText) msg = errText.slice(0, 200);
    }
    throw new Error(msg);
  }

  const ctype = res.headers.get('content-type') || '';
  if (!ctype.includes('text/event-stream') || !res.body) {
    return (await res.json()) as StreamResponseMap;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalData: StreamResponseMap | null = null;
  let streamError: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex: number;
    while ((sepIndex = buffer.indexOf('\n\n')) !== -1) {
      const chunk = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      let eventType = 'message';
      let dataStr = '';
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr) as VerboseTraceEvent & StreamResponseMap;
        if (eventType === 'trace') onTrace(parsed);
        else if (eventType === 'done') finalData = parsed;
        else if (eventType === 'error') streamError = parsed.error || 'Streaming pipeline failed';
      } catch {
        // Ignore malformed SSE fragment
      }
    }
  }

  if (streamError) throw new Error(streamError);
  if (!finalData) throw new Error('Pipeline ended without a completion event.');
  return finalData;
}

export function useStudioState(initialParams?: { demo?: string; mode?: string; pack?: string }) {
  const scenarioFromUrl = initialParams?.demo
    ? resolveDemoScenario(initialParams.demo)
    : DEMO_SCENARIOS[0];
  const initialDemoMode =
    initialParams?.mode === 'byok' ? false : Boolean(initialParams?.demo) || true;

  const initialDemo = initialParams?.demo
    ? generateDemoProject({
        scenarioId: scenarioFromUrl.id,
        idea: scenarioFromUrl.idea,
        projectName: scenarioFromUrl.projectName,
      })
    : null;

  const [stage, setStage] = useState<StudioStage>(1);
  const [scenarioId, setScenarioId] = useState<string>(scenarioFromUrl.id);
  const [projectName, setProjectName] = useState<string>(
    initialDemo?.projectName ?? scenarioFromUrl.projectName
  );
  const [archetype, setArchetype] = useState<string>(
    initialDemo?.archetype ?? scenarioFromUrl.archetype
  );
  const [idea, setIdea] = useState<string>(initialDemo?.idea ?? scenarioFromUrl.idea);
  const [mode, setMode] = useState<'app' | 'agent'>('app');
  const [demoMode, setDemoMode] = useState<boolean>(initialDemoMode);
  const [byokCfg, setByokCfg] = useState<ByokConfig | null>(null);

  const [questions, setQuestions] = useState<GrillQuestion[]>(() =>
    scenarioFromUrl.socraticQuestions.map((q) => ({
      id: q.id,
      question: q.question,
      recommendedOption: q.defaultAnswer,
      options: [
        { label: 'Direkomendasikan', detail: q.defaultAnswer },
        { label: 'Minimal', detail: 'Mulai dengan implementasi paling ringkas lebih dulu.' },
      ],
    }))
  );
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(scenarioFromUrl.socraticQuestions.map((q) => [q.id, q.defaultAnswer]))
  );
  const [grillRound, setGrillRound] = useState<1 | 2>(1);

  const [stack, setStack] = useState<StackSelection>(() => ({
    ...(initialDemo?.stack ?? scenarioFromUrl.stack),
  }));
  const [rationaleByLayer, setRationaleByLayer] = useState<Record<string, string>>({});
  const [tradeOffSummary, setTradeOffSummary] = useState<string>(
    'Menyelaraskan Golden Stack 2026 (Bun + Hono + oRPC + Drizzle ORM + TanStack Start + Better Auth) untuk portabilitas tinggi.'
  );
  const [keyRisksMitigated, setKeyRisksMitigated] = useState<string[]>([]);
  const [prdMarkdown, setPrdMarkdown] = useState<string>(initialDemo?.prdMarkdown ?? '');
  const [qualityReport, setQualityReport] = useState<QualityReport | null>(() =>
    initialDemo
      ? {
          score: initialDemo.validation.score,
          passed: initialDemo.validation.score >= 80,
          issues: [],
          strengths: initialDemo.validation.checks.filter((c) => c.passed).map((c) => c.label),
        }
      : null
  );

  const [files, setFiles] = useState<BundleFile[]>(initialDemo?.files ?? []);
  const [activeFilePath, setActiveFilePath] = useState<string>(
    initialDemo?.files[0]?.path || 'SPEC.md'
  );
  const [floorplan, setFloorplan] = useState<FloorplanGraph | null>(initialDemo?.floorplan ?? null);
  const [mockupHtml, setMockupHtml] = useState<string>(initialDemo?.mockupHtml ?? '');
  const [tasks, setTasks] = useState<StudioTask[]>(initialDemo?.tasks ?? []);

  const [traceEvents, setTraceEvents] = useState<VerboseTraceEvent[]>([]);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [hostedPreview, setHostedPreview] = useState<HostedPreviewInfo | null>(null);
  const [cloudPacks, setCloudPacks] = useState<CloudPackSummary[]>([]);
  const [packsLoading, setPacksLoading] = useState(false);

  const pushTrace = useCallback((ev: VerboseTraceEvent) => {
    setTraceEvents((prev) => [...prev.slice(-49), ev]);
  }, []);

  // Load persisted BYOK settings asynchronously on client mount
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      const saved = loadByokConfig();
      if (saved) {
        setByokCfg(saved);
        if (initialParams?.mode === 'byok' && isByokConfigured(saved)) {
          setDemoMode(false);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialParams?.mode]);

  const loadScenarioPreset = useCallback((id: string) => {
    const sc = resolveDemoScenario(id);
    setScenarioId(sc.id);
    setProjectName(sc.projectName);
    setArchetype(sc.archetype);
    setIdea(sc.idea);
    setStack({ ...sc.stack });
    setQuestions(
      sc.socraticQuestions.map((q) => ({
        id: q.id,
        question: q.question,
        recommendedOption: q.defaultAnswer,
        options: [
          { label: 'Direkomendasikan', detail: q.defaultAnswer },
          { label: 'Minimal', detail: 'Mulai dengan pendekatan minimal lebih dulu.' },
        ],
      }))
    );
    setAnswers(Object.fromEntries(sc.socraticQuestions.map((q) => [q.id, q.defaultAnswer])));
    setHostedPreview(null);
    setErrorMsg(null);
  }, []);

  const refreshCloudPacks = useCallback(async () => {
    setPacksLoading(true);
    try {
      const res = await orpc.packs.list();
      setCloudPacks((res.packs || []) as CloudPackSummary[]);
    } catch {
      setCloudPacks([]);
    } finally {
      setPacksLoading(false);
    }
  }, []);

  const hydrateFromDemoProject = useCallback((id: string, promptOverride?: string) => {
    const sc = resolveDemoScenario(id);
    const demo = generateDemoProject({
      scenarioId: sc.id,
      idea: promptOverride ?? sc.idea,
      projectName: promptOverride ? '' : sc.projectName,
    });
    setScenarioId(sc.id);
    setProjectName(demo.projectName);
    setArchetype(demo.archetype);
    setIdea(demo.idea);
    setStack(demo.stack);
    setPrdMarkdown(demo.prdMarkdown);
    setFiles(demo.files);
    setActiveFilePath(demo.files[0]?.path || 'SPEC.md');
    setFloorplan(demo.floorplan);
    setMockupHtml(demo.mockupHtml);
    setTasks(demo.tasks);
    setQualityReport({
      score: demo.validation.score,
      passed: demo.validation.score >= 80,
      issues: [],
      strengths: demo.validation.checks.filter((c) => c.passed).map((c) => c.label),
    });
  }, []);

  const useLiveByok = !demoMode && isByokConfigured(byokCfg);

  const runGrillDiscovery = useCallback(
    async (round: 1 | 2 = 1) => {
      setErrorMsg(null);
      setBusyLabel(
        useLiveByok
          ? `Menjalankan Grill-Me Putaran ${round} (${byokCfg?.model})...`
          : `Menganalisis Brief (Mode Demo Putaran ${round})...`
      );
      setTraceEvents([]);
      setGrillRound(round);

      try {
        const res = await consumeSsePipeline(
          '/api/studio/socratic-stream',
          {
            demoMode: !useLiveByok,
            scenarioId,
            prompt: idea,
            round,
            initialAnswers: answers,
            previousAnswers: round === 2 ? answers : {},
            byok: useLiveByok ? toByokPayload(byokCfg) : undefined,
          },
          pushTrace
        );
        if (Array.isArray(res.questions) && res.questions.length > 0) {
          setQuestions(res.questions);
          setAnswers((prev) => {
            const next = { ...prev };
            for (const q of res.questions || []) {
              if (!next[q.id] && q.recommendedOption) {
                next[q.id] = q.recommendedOption;
              }
            }
            return next;
          });
        }
        setStage(2);
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyLabel(null);
      }
    },
    [answers, byokCfg, idea, pushTrace, scenarioId, useLiveByok]
  );

  const runStackAndPrdStage = useCallback(async () => {
    setErrorMsg(null);
    setBusyLabel(
      useLiveByok
        ? `Merancang Stack & PRD (${byokCfg?.model})...`
        : 'Menyusun Golden Stack 2026 & PRD (Mode Demo)...'
    );
    try {
      const res = await consumeSsePipeline(
        '/api/studio/stack-prd-stream',
        {
          demoMode: !useLiveByok,
          scenarioId,
          prompt: idea,
          projectName,
          detectedArchetype: archetype,
          grillQuestions: questions,
          socraticAnswers: answers,
          stack,
          byok: useLiveByok ? toByokPayload(byokCfg) : undefined,
        },
        pushTrace
      );
      if (res.stack) setStack(res.stack);
      if (res.rationaleByLayer) setRationaleByLayer(res.rationaleByLayer);
      if (res.tradeOffSummary) setTradeOffSummary(res.tradeOffSummary);
      if (res.keyRisksMitigated) setKeyRisksMitigated(res.keyRisksMitigated);
      if (res.prd) setPrdMarkdown(res.prd);
      if (res.qualityReport) setQualityReport(res.qualityReport);
      if (res.projectName) setProjectName(res.projectName);
      setStage(3);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyLabel(null);
    }
  }, [
    answers,
    archetype,
    byokCfg,
    idea,
    projectName,
    pushTrace,
    questions,
    scenarioId,
    stack,
    useLiveByok,
  ]);

  const runSynthesizeBundleStage = useCallback(async () => {
    setErrorMsg(null);
    setBusyLabel(
      useLiveByok
        ? `Menyintesis Cross-Builder Pack (${byokCfg?.model})...`
        : 'Menyintesis Bundle Lengkap & Live Preview...'
    );
    try {
      const res = await consumeSsePipeline(
        '/api/studio/synthesize-stream',
        {
          demoMode: !useLiveByok,
          scenarioId,
          prompt: idea,
          mode,
          projectName,
          prd: prdMarkdown,
          socraticAnswers: answers,
          stack,
          stackPreferences: {
            frontend: stack.frontend,
            backend: stack.backend,
            databases: stack.database.split('+').map((s) => s.trim()),
            auth: stack.auth,
          },
          byok: useLiveByok ? toByokPayload(byokCfg) : undefined,
        },
        pushTrace
      );
      if (Array.isArray(res.files) && res.files.length > 0) {
        setFiles(res.files);
        const preferred =
          res.files.find((f) => f.path === 'SPEC.md') ||
          res.files.find((f) => f.path === 'PRD.md') ||
          res.files[0];
        if (preferred) setActiveFilePath(preferred.path);
      }
      if (res.floorplan) setFloorplan(res.floorplan);
      if (res.mockupHtml) setMockupHtml(res.mockupHtml);
      if (res.tasks) setTasks(res.tasks);
      if (res.qualityReport) setQualityReport(res.qualityReport);
      if (res.projectName) setProjectName(res.projectName);
      setHostedPreview(null);
      setStage(4);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyLabel(null);
    }
  }, [
    answers,
    byokCfg,
    idea,
    mode,
    prdMarkdown,
    projectName,
    pushTrace,
    scenarioId,
    stack,
    useLiveByok,
  ]);

  const applySurgicalPatch = useCallback(
    async (instruction: string) => {
      setErrorMsg(null);
      setBusyLabel('Menerapkan patch ke bundle...');
      try {
        const res = await fetch('/api/studio/patch', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instruction, activePath: activeFilePath, files }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          updatedFiles?: BundleFile[];
          summary?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) throw new Error(data.error || 'Patch gagal diterapkan.');
        if (Array.isArray(data.updatedFiles)) setFiles(data.updatedFiles);
        setStatusNotice(data.summary || 'Patch berhasil diterapkan.');
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyLabel(null);
      }
    },
    [activeFilePath, files]
  );

  const publishPreview24h = useCallback(async () => {
    if (!mockupHtml) {
      setErrorMsg('Sintesis bundle terlebih dahulu sebelum mempublikasikan preview.');
      return null;
    }
    setErrorMsg(null);
    setBusyLabel('Mempublikasikan preview sandbox 24 jam...');
    try {
      const res = await orpc.previews.publish({
        projectName,
        htmlContent: mockupHtml,
      });
      setHostedPreview(res.preview as HostedPreviewInfo);
      setStatusNotice(`Preview 24 jam aktif di ${res.preview.previewPath}`);
      return res.preview;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setBusyLabel(null);
    }
  }, [mockupHtml, projectName]);

  const downloadZipBundle = useCallback(async () => {
    if (files.length === 0) return;
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.path.replace(/^\/+/, ''), f.content);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'mantra-pack'}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }, [files, projectName]);

  const downloadPreviewTarGz = useCallback(async () => {
    if (!mockupHtml) return;
    const res = await fetch('/api/previews/tarball', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ htmlContent: mockupHtml, projectName }),
    });
    if (!res.ok) {
      setErrorMsg('Gagal membuat arsip preview tar.gz');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'preview'}.tar.gz`;
    a.click();
    URL.revokeObjectURL(url);
  }, [mockupHtml, projectName]);

  const saveCurrentPackToCloud = useCallback(async () => {
    if (files.length === 0) return;
    setErrorMsg(null);
    try {
      const fileMap = Object.fromEntries(files.map((f) => [f.path, f.content]));
      await orpc.packs.save({
        projectName,
        oneLiner: idea.slice(0, 140),
        mode,
        idea,
        preferences: JSON.stringify(stack),
        files: fileMap,
      });
      setStatusNotice(`Pack "${projectName}" tersimpan ke Cloud Library.`);
      await refreshCloudPacks();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pack ke cloud.');
    }
  }, [files, idea, mode, projectName, refreshCloudPacks, stack]);

  const loadCloudPack = useCallback(async (packId: string) => {
    setErrorMsg(null);
    setBusyLabel('Memuat pack dari cloud...');
    try {
      const res = await orpc.packs.get({ id: packId });
      const loaded = res.pack;
      setProjectName(loaded.projectName);
      setIdea(loaded.idea || loaded.oneLiner || '');
      if (loaded.mode === 'agent' || loaded.mode === 'app') setMode(loaded.mode);
      try {
        if (loaded.preferences) setStack(JSON.parse(loaded.preferences) as StackSelection);
      } catch {
        setStack(pickSynergisticStack(loaded.idea || ''));
      }
      const mappedFiles: BundleFile[] = (loaded.files || []).map((f) => ({
        key: f.key,
        path: f.filename || f.key,
        name: (f.filename || f.key).split('/').pop() || f.key,
        language: f.filename.endsWith('.md') ? 'markdown' : 'typescript',
        category: f.filename.endsWith('.md') ? 'spec' : 'code',
        content: f.content,
        validationStatus: 'pass',
      }));
      setFiles(mappedFiles);
      const prdFile = mappedFiles.find((f) => f.path === 'PRD.md');
      if (prdFile) setPrdMarkdown(prdFile.content);
      const htmlFile = mappedFiles.find((f) => f.path.endsWith('index.html'));
      if (htmlFile) setMockupHtml(htmlFile.content);
      if (mappedFiles[0]) setActiveFilePath(mappedFiles[0].path);
      setStage(4);
      setStatusNotice(`Pack "${loaded.projectName}" dimuat (${mappedFiles.length} berkas).`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pack.');
    } finally {
      setBusyLabel(null);
    }
  }, []);

  const deleteCloudPack = useCallback(
    async (packId: string) => {
      try {
        await orpc.packs.delete({ id: packId });
        setStatusNotice('Pack cloud dihapus.');
        await refreshCloudPacks();
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pack.');
      }
    },
    [refreshCloudPacks]
  );

  const syncCurrentToMcp = useCallback(async () => {
    try {
      const fileMap = Object.fromEntries(files.map((f) => [f.path, f.content]));
      await orpc.packs.syncMcp({
        projectName,
        files: fileMap,
        meta: { stack, mode },
      });
      setStatusNotice(`Pack "${projectName}" disinkronkan ke MCP Streamable HTTP.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Sinkronisasi MCP membutuhkan akun aktif.');
    }
  }, [files, mode, projectName, stack]);

  const updateFileContent = useCallback((filePath: string, nextContent: string) => {
    setFiles((prev) => prev.map((f) => (f.path === filePath ? { ...f, content: nextContent } : f)));
  }, []);

  return {
    stage,
    setStage,
    scenarioId,
    loadScenarioPreset,
    projectName,
    setProjectName,
    archetype,
    idea,
    setIdea,
    mode,
    setMode,
    demoMode,
    setDemoMode,
    useLiveByok,
    byokCfg,
    setByokCfg,
    questions,
    answers,
    setAnswers,
    grillRound,
    stack,
    setStack,
    rationaleByLayer,
    tradeOffSummary,
    keyRisksMitigated,
    prdMarkdown,
    setPrdMarkdown,
    qualityReport,
    files,
    activeFilePath,
    setActiveFilePath,
    updateFileContent,
    floorplan,
    mockupHtml,
    tasks,
    setTasks,
    traceEvents,
    busyLabel,
    errorMsg,
    setErrorMsg,
    statusNotice,
    setStatusNotice,
    hostedPreview,
    cloudPacks,
    packsLoading,
    refreshCloudPacks,
    runGrillDiscovery,
    runStackAndPrdStage,
    runSynthesizeBundleStage,
    applySurgicalPatch,
    publishPreview24h,
    downloadZipBundle,
    downloadPreviewTarGz,
    saveCurrentPackToCloud,
    loadCloudPack,
    deleteCloudPack,
    syncCurrentToMcp,
    hydrateFromDemoProject,
  };
}
