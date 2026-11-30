import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import JSZip from 'jszip';
import {
  scoreContextPack,
  buildFloorplan,
} from '../../lib/studioV3Engine';
import { analyzePromptIntent } from '../../lib/promptIntentAnalyzer';
import { loadByokConfig, isByokConfigured, toByokPayload } from '../../lib/byokClient';

const PIPELINE_STORAGE_KEY = 'mantra_studio_v3_pipeline_v3';
const PREVIEW_SESSION_KEY = 'mantra_preview_session';

function getOrCreatePreviewSession() {
  if (typeof window === 'undefined') return 'srv-session-01';
  try {
    const existing = localStorage.getItem(PREVIEW_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const generated = `prv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(PREVIEW_SESSION_KEY, generated);
    return generated;
  } catch {
    return `prv_${Date.now().toString(36)}_guest`;
  }
}

function makeClientTrace(phase, title, detail, extra = {}) {
  return {
    id: `cl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    phase,
    title,
    detail,
    ...extra,
  };
}

/**
 * Resilient SSE + JSON response consumer.
 * Streams live `trace` events from server pipelines and cleanly converts non-JSON HTTP gateway errors into readable messages.
 */
async function consumeVerboseStream(url, payload, onTraceEvent) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const contentType = String(res.headers.get('content-type') || '').toLowerCase();

  // If server returned JSON (validation error or non-SSE fallback)
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `Server mengembalikan status HTTP ${res.status}.`);
    }
    if (Array.isArray(data.trace)) {
      data.trace.forEach((ev) => onTraceEvent?.(ev));
    }
    return data;
  }

  // Handle unexpected HTML / plain-text gateway errors (e.g. 502/504)
  if (!res.ok || !contentType.includes('text/event-stream')) {
    const rawText = await res.text().catch(() => '');
    const snippet = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    throw new Error(
      `Koneksi ke server gagal (HTTP ${res.status}).${snippet ? ` Detail: ${snippet}` : ' Periksa koneksi atau timeout gateway.'}`,
    );
  }

  if (!res.body) {
    throw new Error('Browser tidak mendukung stream respons dari server.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finalResult = null;
  let streamError = null;

  const processBlock = (block) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'trace') {
      onTraceEvent?.(parsed);
    } else if (eventName === 'done') {
      finalResult = parsed;
    } else if (eventName === 'error') {
      streamError = parsed?.error || 'Terjadi kesalahan saat memproses pipeline AI.';
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || '';
    for (const part of parts) {
      if (part.trim()) processBlock(part);
    }
  }

  if (buffer.trim()) {
    processBlock(buffer);
  }

  if (streamError) {
    throw new Error(streamError);
  }
  if (!finalResult || finalResult.ok === false) {
    throw new Error(finalResult?.error || 'Stream server selesai tanpa hasil akhir. Silakan klik Coba Lagi.');
  }
  return finalResult;
}

function createInitialState() {
  const defaultState = {
    stage: 'brief', // 'brief' | 'grill' | 'stack' | 'bundle' | 'preview'
    projectName: '',
    idea: '',
    detectedArchetype: '',
    refinedIntent: '',
    grillRound: 0,
    grillQuestions: [],
    grillAnswers: {},
    stack: {
      frontend: '',
      backend: '',
      database: '',
      auth: '',
      mobile: '',
      deploy: '',
    },
    stackRationale: null,
    qualityReport: null,
    prdMarkdown: '',
    bundleSynthesized: false,
    files: [],
    fileMap: {},
    floorplan: { nodes: [], edges: [] },
    contract: { entities: [], endpoints: [], uiComponents: [] },
    validation: null,
    completeness: null,
    tasks: [],
    logs: [],
    mockupHtml: '',
    previewGzipBytes: 0,
    maxPreviewGzipBytes: 900 * 1024,
    mcpConfig: '',
  };

  if (typeof window === 'undefined') return defaultState;
  try {
    const raw = localStorage.getItem(PIPELINE_STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        ...defaultState,
        ...parsed,
        stack: { ...defaultState.stack, ...(parsed.stack || {}) },
        grillQuestions: Array.isArray(parsed.grillQuestions) ? parsed.grillQuestions : [],
        grillAnswers: parsed.grillAnswers && typeof parsed.grillAnswers === 'object' ? parsed.grillAnswers : {},
        files: Array.isArray(parsed.files) ? parsed.files : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      };
    }
  } catch {
    // ignore corrupted localStorage
  }
  return defaultState;
}

function buildMcpConfigJson(projectName) {
  const slug = (projectName || 'mantra-project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'mantra-project';
  return JSON.stringify(
    {
      mcpServers: {
        [`mantra-${slug}`]: {
          transport: 'streamable-http',
          url: `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/mcp`,
          headers: {
            'x-mcp-token': '<YOUR_MANTRA_MCP_TOKEN>',
          },
        },
      },
    },
    null,
    2,
  );
}

export function useStudioV3State({ session }) {
  const [state, setState] = useState(createInitialState);
  const [activeFilePath, setActiveFilePath] = useState(() => createInitialState().files[0]?.path || 'HANDOFF.md');
  const [byokConfig, setByokConfig] = useState(() => loadByokConfig());
  const [busyAction, setBusyAction] = useState(null);
  const [notice, setNotice] = useState(null);

  const [processState, setProcessState] = useState({
    status: 'idle', // 'idle' | 'running' | 'done' | 'error'
    actionKey: '',
    actionLabel: '',
    startedAt: 0,
    finishedAt: 0,
    events: [],
    error: '',
  });
  const lastActionRef = useRef(null);

  const [instaboxStatus, setInstaboxStatus] = useState(null);
  const [instaboxPreviews, setInstaboxPreviews] = useState([]);
  const [instaboxManualCmd, setInstaboxManualCmd] = useState('');

  const previewSession = useMemo(() => getOrCreatePreviewSession(), []);
  const hasByok = useMemo(() => isByokConfigured(byokConfig), [byokConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(PIPELINE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      try {
        localStorage.setItem(PIPELINE_STORAGE_KEY, JSON.stringify({ ...state, mockupHtml: '' }));
      } catch {
        // ignore quota errors
      }
    }
  }, [state]);

  const noticeTimerRef = useRef(null);
  const showNotice = useCallback((type, text) => {
    setNotice({ type, text });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 6500);
  }, []);

  const beginProcess = useCallback((actionKey, actionLabel, initialDetail, retryDescriptor = null) => {
    lastActionRef.current = retryDescriptor;
    setProcessState({
      status: 'running',
      actionKey,
      actionLabel,
      startedAt: Date.now(),
      finishedAt: 0,
      events: [makeClientTrace('init', actionLabel, initialDetail)],
      error: '',
    });
  }, []);

  const appendTraceEvent = useCallback((ev) => {
    if (!ev) return;
    setProcessState((prev) => {
      if (prev.events.some((e) => e.id && e.id === ev.id)) return prev;
      return {
        ...prev,
        events: [...prev.events, ev],
      };
    });
  }, []);

  const finishProcessOk = useCallback((title, detail) => {
    setProcessState((prev) => ({
      ...prev,
      status: 'done',
      finishedAt: Date.now(),
      events:
        title && !prev.events.some((e) => e.phase === 'done')
          ? [...prev.events, makeClientTrace('done', title, detail)]
          : prev.events,
      error: '',
    }));
  }, []);

  const finishProcessError = useCallback((errorMsg) => {
    const cleanMsg = String(errorMsg || 'Terjadi kesalahan tak terduga.');
    setProcessState((prev) => ({
      ...prev,
      status: 'error',
      finishedAt: Date.now(),
      events: prev.events.some((e) => e.phase === 'error' && e.detail === cleanMsg)
        ? prev.events
        : [...prev.events, makeClientTrace('error', 'Proses gagal', cleanMsg)],
      error: cleanMsg,
    }));
  }, []);

  const dismissProcessError = useCallback(() => {
    setProcessState((prev) => ({ ...prev, status: prev.events.length ? 'done' : 'idle', error: '' }));
  }, []);

  // Derived Gate Booleans
  const answeredCount = useMemo(() => {
    return state.grillQuestions.filter((q) => String(state.grillAnswers?.[q.id] || '').trim().length > 0).length;
  }, [state.grillQuestions, state.grillAnswers]);

  const totalGrillQuestions = state.grillQuestions.length;
  const allGrillAnswered = totalGrillQuestions > 0 && answeredCount === totalGrillQuestions;

  const gates = useMemo(
    () => ({
      brief: true,
      grill: totalGrillQuestions > 0,
      stack: allGrillAnswered && Boolean(state.stackRationale || state.prdMarkdown),
      bundle: Boolean(state.bundleSynthesized && state.files.length > 0),
      preview: Boolean(state.bundleSynthesized && state.mockupHtml),
    }),
    [totalGrillQuestions, allGrillAnswered, state.stackRationale, state.prdMarkdown, state.bundleSynthesized, state.files.length, state.mockupHtml],
  );

  const selectStage = useCallback(
    (targetStage) => {
      if (!gates[targetStage]) {
        if (targetStage === 'grill') {
          showNotice('info', 'Jalankan Deep Grill Me (BYOK AI) dari Tahap 1 terlebih dahulu.');
        } else if (targetStage === 'stack') {
          showNotice('info', 'Jawab semua pertanyaan Grill Me (atau klik Isi Semua Rekomendasi AI) lalu klik Lanjut ke AI Pick Stack & PRD.');
        } else if (targetStage === 'bundle') {
          showNotice('info', 'Sintesis Full Agent Bundle dari Tahap 3 terlebih dahulu.');
        } else if (targetStage === 'preview') {
          showNotice('info', 'Bangun Full Agent Bundle terlebih dahulu untuk membuka Preview & InstaBox.');
        }
        return;
      }
      setState((prev) => ({ ...prev, stage: targetStage }));
    },
    [gates, showNotice],
  );

  const updateProjectField = useCallback((field, value) => {
    setState((prev) => {
      if (field === 'idea') {
        const trimmed = String(value || '').trim();
        let nextName = prev.projectName;
        if (trimmed.length >= 24 && (!prev.projectName || prev.projectName === 'Proyek Baru')) {
          const analysis = analyzePromptIntent(trimmed);
          nextName = analysis.derivedName || prev.projectName;
        }
        return { ...prev, idea: value, projectName: nextName };
      }
      return { ...prev, [field]: value };
    });
  }, []);

  const loadBriefPreset = useCallback(
    (preset) => {
      if (!preset) return;
      setState((prev) => ({
        ...prev,
        projectName: preset.projectName || prev.projectName,
        idea: preset.brief || '',
      }));
      showNotice('info', `Contoh brief "${preset.projectName}" (${preset.category}) dimuat. Anda bebas mengubah atau menggantinya dengan ide apa pun.`);
    },
    [showNotice],
  );

  // ── Stage 1 -> Stage 2: Deep Grill Me (Verbose SSE Stream) ────────────────
  const startGrillMe = useCallback(
    async ({ round = 1 } = {}) => {
      if (!hasByok) {
        const msg = 'Wajib BYOK AI: hubungkan dan verifikasi API Key AI Anda terlebih dahulu.';
        showNotice('error', msg);
        finishProcessError(msg);
        return { ok: false, needsByok: true };
      }
      const trimmedIdea = String(state.idea || '').trim();
      if (trimmedIdea.length < 15) {
        const msg = 'Tuliskan deskripsi brief produk minimal 15 karakter terlebih dahulu.';
        showNotice('error', msg);
        finishProcessError(msg);
        return { ok: false };
      }

      const actionKey = round === 2 ? 'grill-r2' : 'grill';
      setBusyAction(actionKey);
      beginProcess(
        actionKey,
        round === 2 ? 'Deep Grill Me — Round 2 (Edge Cases)' : 'Deep Grill Me — Round 1 (Bedah Arsitektur)',
        `Menghubungkan ke orkestrator server (${byokConfig.selectedModel}) dengan tool analisa domain & critique loop...`,
        { type: 'grill', round },
      );

      try {
        const data = await consumeVerboseStream(
          '/api/studio/socratic-stream',
          {
            prompt: trimmedIdea,
            round,
            previousAnswers: round === 2 ? state.grillAnswers : {},
            byok: toByokPayload(byokConfig),
          },
          appendTraceEvent,
        );

        const incomingQuestions = Array.isArray(data.questions) ? data.questions : [];
        if (incomingQuestions.length === 0) {
          throw new Error('Model BYOK tidak menghasilkan pertanyaan Grill Me.');
        }

        setState((prev) => {
          const existingIds = new Set((prev.grillQuestions || []).map((q) => q.id));
          const mergedQuestions =
            round === 2
              ? [...prev.grillQuestions, ...incomingQuestions.filter((q) => !existingIds.has(q.id))]
              : incomingQuestions;

          return {
            ...prev,
            stage: 'grill',
            projectName: data.projectName || prev.projectName || 'MantraProject',
            detectedArchetype: data.detectedArchetype || prev.detectedArchetype || 'Custom Fullstack System',
            refinedIntent: data.refinedIntent || prev.refinedIntent || trimmedIdea,
            grillRound: round,
            grillQuestions: mergedQuestions,
            grillAnswers: round === 2 ? prev.grillAnswers : {},
            stackRationale: round === 1 ? null : prev.stackRationale,
            bundleSynthesized: round === 1 ? false : prev.bundleSynthesized,
          };
        });

        finishProcessOk(
          `Deep Grill Me Round ${round} selesai (${incomingQuestions.length} pertanyaan)`,
          `Model ${data.model || byokConfig.selectedModel} selesai mengevaluasi ambiguitas arsitektur.`,
        );
        showNotice(
          'success',
          round === 2
            ? `Round 2 menambahkan ${incomingQuestions.length} pertanyaan edge-case mendalam via ${data.model || byokConfig.selectedModel}.`
            : `Deep Grill Me Round 1 siap (${incomingQuestions.length} pertanyaan arsitektur via ${data.model || byokConfig.selectedModel}).`,
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghubungi endpoint BYOK Grill Me.';
        finishProcessError(msg);
        showNotice('error', msg);
        return { ok: false };
      } finally {
        setBusyAction(null);
      }
    },
    [hasByok, state.idea, state.grillAnswers, byokConfig, beginProcess, appendTraceEvent, finishProcessOk, finishProcessError, showNotice],
  );

  const setGrillAnswer = useCallback((questionId, value) => {
    setState((prev) => ({
      ...prev,
      grillAnswers: {
        ...(prev.grillAnswers || {}),
        [questionId]: value,
      },
    }));
  }, []);

  const pickRecommendedForQuestion = useCallback(
    (question) => {
      if (!question?.id) return;
      const opts = Array.isArray(question.options) ? question.options : [];
      const rec = opts.find((o) => o?.recommended) || opts[0];
      const value = rec ? `${rec.label}${rec.description ? ` — ${rec.description}` : ''}` : 'Gunakan standar produksi terbaik';
      setGrillAnswer(question.id, value);
    },
    [setGrillAnswer],
  );

  const fillAllRecommendedAnswers = useCallback(() => {
    setState((prev) => {
      const nextAnswers = { ...(prev.grillAnswers || {}) };
      for (const q of prev.grillQuestions || []) {
        if (!String(nextAnswers[q.id] || '').trim()) {
          const opts = Array.isArray(q.options) ? q.options : [];
          const rec = opts.find((o) => o?.recommended) || opts[0];
          nextAnswers[q.id] = rec
            ? `${rec.label}${rec.description ? ` — ${rec.description}` : ''}`
            : 'Gunakan standar produksi terbaik';
        }
      }
      return { ...prev, grillAnswers: nextAnswers };
    });
    showNotice('success', 'Semua pertanyaan yang belum dijawab telah diisi dengan Rekomendasi AI.');
  }, [showNotice]);

  // ── Stage 2 -> Stage 3: Unified Sequential AI Pick Stack + Comprehensive PRD (Verbose SSE) ──
  const runAiStackAndPrd = useCallback(async () => {
    if (!hasByok) {
      const msg = 'Wajib BYOK AI: hubungkan API Key AI Anda terlebih dahulu.';
      showNotice('error', msg);
      finishProcessError(msg);
      return { ok: false, needsByok: true };
    }
    if (!allGrillAnswered) {
      const msg = 'Jawab semua pertanyaan Grill Me dulu (atau klik Isi Semua Rekomendasi AI).';
      showNotice('error', msg);
      finishProcessError(msg);
      return { ok: false };
    }

    setBusyAction('stack');
    beginProcess(
      'stack',
      'AI Pick Stack & Comprehensive PRD (Tool + Thinking + Loop)',
      `Menjalankan orkestrasi sekuensial dengan ${byokConfig.selectedModel}: Analisa Domain -> Matriks Stack -> Thinking & Audit Stack -> Thinking & Audit PRD...`,
      { type: 'stack' },
    );

    try {
      const data = await consumeVerboseStream(
        '/api/studio/stack-prd-stream',
        {
          prompt: state.idea,
          projectName: state.projectName,
          detectedArchetype: state.detectedArchetype,
          grillQuestions: state.grillQuestions,
          socraticAnswers: state.grillAnswers,
          byok: toByokPayload(byokConfig),
        },
        appendTraceEvent,
      );

      const nextStack = data.stack || state.stack;
      setState((prev) => ({
        ...prev,
        stage: 'stack',
        projectName: data.projectName || prev.projectName,
        detectedArchetype: data.detectedArchetype || prev.detectedArchetype,
        stack: nextStack,
        stackRationale: {
          rationaleByLayer: data.rationaleByLayer || {},
          tradeOffSummary: data.tradeOffSummary || '',
          keyRisksMitigated: Array.isArray(data.keyRisksMitigated) ? data.keyRisksMitigated : [],
          model: data.model || byokConfig.selectedModel,
        },
        qualityReport: data.qualityReport || null,
        prdMarkdown: data.prd || '',
        floorplan: buildFloorplan(nextStack, prev.contract?.entities || [], prev.contract?.endpoints || []),
      }));

      finishProcessOk(
        'AI Pick Stack & PRD Komprehensif Selesai',
        `Skor Stack ${data.qualityReport?.stackScore ?? '—'}/100 · Skor PRD ${data.qualityReport?.prdScore ?? '—'}/100.`,
      );
      showNotice(
        'success',
        `AI Pick Stack & PRD.md selesai disintesis (${data.model || byokConfig.selectedModel}). Tinjau rasional lalu bangun Full Agent Bundle.`,
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyintesis Stack & PRD.';
      finishProcessError(msg);
      showNotice('error', msg);
      return { ok: false };
    } finally {
      setBusyAction(null);
    }
  }, [
    hasByok,
    allGrillAnswered,
    byokConfig,
    state.idea,
    state.projectName,
    state.detectedArchetype,
    state.grillQuestions,
    state.grillAnswers,
    state.stack,
    beginProcess,
    appendTraceEvent,
    finishProcessOk,
    finishProcessError,
    showNotice,
  ]);

  const updateStackLayer = useCallback((layer, value) => {
    setState((prev) => {
      const nextStack = { ...prev.stack, [layer]: value };
      return {
        ...prev,
        stack: nextStack,
        floorplan: buildFloorplan(nextStack, prev.contract?.entities || [], prev.contract?.endpoints || []),
      };
    });
  }, []);

  const updatePrdMarkdown = useCallback((nextPrd) => {
    setState((prev) => ({
      ...prev,
      prdMarkdown: nextPrd,
      files: prev.files.map((f) => (f.path === 'PRD.md' ? { ...f, content: nextPrd } : f)),
    }));
  }, []);

  // ── Stage 3 -> Stage 4: Synthesize Full Agent Bundle (Verbose SSE Stream) ──
  const synthesizeFullBundle = useCallback(async () => {
    if (!hasByok) {
      const msg = 'Wajib BYOK AI: hubungkan API Key AI Anda terlebih dahulu.';
      showNotice('error', msg);
      finishProcessError(msg);
      return { ok: false, needsByok: true };
    }
    if (!allGrillAnswered) {
      const msg = 'Selesaikan seluruh pertanyaan Grill Me terlebih dahulu.';
      showNotice('error', msg);
      finishProcessError(msg);
      return { ok: false };
    }

    setBusyAction('bundle');
    beginProcess(
      'bundle',
      'Sintesis Full Agent Bundle (15+ File & Live Preview)',
      `Menyusun Project IR, Prisma Schema, OpenAPI 3.1, Living Docs, Agent Rules, dan Interactive HTML5 Preview menggunakan ${byokConfig.selectedModel}...`,
      { type: 'bundle' },
    );

    try {
      const data = await consumeVerboseStream(
        '/api/studio/synthesize-stream',
        {
          prompt: state.idea,
          projectName: state.projectName,
          prd: state.prdMarkdown,
          grillQuestions: state.grillQuestions,
          socraticAnswers: state.grillAnswers,
          stackRationale: state.stackRationale,
          stackPreferences: {
            frontend: state.stack.frontend,
            backend: state.stack.backend,
            databases: state.stack.database ? [state.stack.database] : ['PostgreSQL', 'Prisma'],
            auth: state.stack.auth,
            appType: state.detectedArchetype || 'Fullstack App',
          },
          byok: toByokPayload(byokConfig),
        },
        appendTraceEvent,
      );

      const files = Array.isArray(data.files) ? data.files : [];
      const tasks = Array.isArray(data.tasks)
        ? data.tasks.map((t) => ({
            ...t,
            done: t.status === 'done',
          }))
        : [];
      const validation = scoreContextPack(
        files,
        state.stack,
        data.blueprint?.contract?.entities || [],
      );

      setState((prev) => ({
        ...prev,
        stage: 'bundle',
        projectName: data.projectName || prev.projectName,
        detectedArchetype: data.detectedArchetype || prev.detectedArchetype,
        bundleSynthesized: true,
        files,
        fileMap: data.fileMap || {},
        floorplan: data.blueprint?.floorplan || prev.floorplan,
        contract: data.blueprint?.contract || prev.contract,
        completeness: data.completeness || null,
        validation,
        tasks,
        logs: Array.isArray(data.logs) ? data.logs : [],
        mockupHtml: data.mockupHtml || '',
        previewGzipBytes: Number(data.previewGzipBytes || 0),
        maxPreviewGzipBytes: Number(data.maxPreviewGzipBytes || 900 * 1024),
        mcpConfig: buildMcpConfigJson(data.projectName || prev.projectName),
      }));

      setActiveFilePath(files[0]?.path || 'HANDOFF.md');
      finishProcessOk(
        `Full Agent Bundle "${data.projectName}" selesai (${files.length} file)`,
        `Preview siap (${Math.ceil((data.previewGzipBytes || 0) / 1024)} KB gzipped).`,
      );
      showNotice(
        'success',
        `Full Agent Bundle "${data.projectName}" selesai (${files.length} file · Preview ${Math.ceil((data.previewGzipBytes || 0) / 1024)} KB gzipped).`,
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membangun Full Agent Bundle.';
      finishProcessError(msg);
      showNotice('error', msg);
      return { ok: false };
    } finally {
      setBusyAction(null);
    }
  }, [
    hasByok,
    allGrillAnswered,
    state.idea,
    state.projectName,
    state.prdMarkdown,
    state.grillQuestions,
    state.grillAnswers,
    state.stackRationale,
    state.stack,
    state.detectedArchetype,
    byokConfig,
    beginProcess,
    appendTraceEvent,
    finishProcessOk,
    finishProcessError,
    showNotice,
  ]);

  const updateFileContent = useCallback((filePath, nextContent) => {
    setState((prev) => {
      const nextFiles = prev.files.map((f) => (f.path === filePath ? { ...f, content: nextContent } : f));
      return {
        ...prev,
        prdMarkdown: filePath === 'PRD.md' ? nextContent : prev.prdMarkdown,
        mockupHtml: filePath === 'preview/index.html' ? nextContent : prev.mockupHtml,
        files: nextFiles,
        validation: scoreContextPack(nextFiles, prev.stack, prev.contract?.entities || []),
      };
    });
  }, []);

  const applyContextualPatch = useCallback(
    async (instruction) => {
      if (!instruction.trim()) return;
      if (!hasByok) {
        showNotice('error', 'Hubungkan API Key BYOK untuk menjalankan AI Patch Kontekstual.');
        return;
      }
      setBusyAction('patch');
      beginProcess(
        'patch',
        'AI Patch Kontekstual Lintas File',
        `Mengirim instruksi revisi ke ${byokConfig.selectedModel} terhadap ${state.files.length} file bundle...`,
        { type: 'patch', instruction },
      );
      try {
        appendTraceEvent(
          makeClientTrace('thinking', 'Menganalisa file terdampak', `Instruksi: "${instruction.trim().slice(0, 140)}"`),
        );
        const res = await fetch('/api/agentic/patch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction: instruction.trim(),
            files: state.files,
            options: { byok: toByokPayload(byokConfig) },
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !Array.isArray(data.updatedFiles)) {
          throw new Error(data?.error || 'Patch AI gagal diterapkan.');
        }
        setState((prev) => ({
          ...prev,
          files: data.updatedFiles,
          validation: scoreContextPack(data.updatedFiles, prev.stack, prev.contract?.entities || []),
        }));
        finishProcessOk('Patch BYOK AI berhasil diterapkan', data.reply || 'Bundle telah diperbarui dan divalidasi ulang.');
        showNotice('success', data.reply || 'Patch BYOK AI berhasil diterapkan ke bundle.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menjalankan patch BYOK AI.';
        finishProcessError(msg);
        showNotice('error', msg);
      } finally {
        setBusyAction(null);
      }
    },
    [hasByok, byokConfig, state.files, beginProcess, appendTraceEvent, finishProcessOk, finishProcessError, showNotice],
  );

  const toggleTask = useCallback((taskId) => {
    setState((prev) => ({
      ...prev,
      tasks: (prev.tasks || []).map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
    }));
  }, []);

  // ── Stage 5: Hybrid InstaBox Metal Preview Bridge Actions ─────────────────
  const refreshInstaboxStatus = useCallback(
    async ({ probe = false } = {}) => {
      if (probe) {
        setBusyAction('instabox-status');
        beginProcess(
          'instabox-status',
          'Memeriksa Koneksi VPS InstaBox Metal',
          'Menguji jalur transport Hybrid (CLI lokal / API HTTPS) dan status auto-wake instance...',
          { type: 'instabox-status' },
        );
      }
      try {
        const [statusRes, listRes] = await Promise.all([
          fetch(`/api/instabox/status${probe ? '?probe=1' : ''}`, {
            credentials: 'include',
            headers: { 'x-preview-session': previewSession },
          }),
          fetch('/api/instabox/previews', {
            credentials: 'include',
            headers: { 'x-preview-session': previewSession },
          }),
        ]);
        const [statusData, listData] = await Promise.all([
          statusRes.json().catch(() => ({})),
          listRes.json().catch(() => ({})),
        ]);
        if (statusRes.ok && statusData?.ok) {
          setInstaboxStatus(statusData);
          if (probe) {
            finishProcessOk(
              `Status InstaBox diterima (${statusData.transport})`,
              statusData.metal?.message || 'Transport siap digunakan.',
            );
            showNotice('info', statusData.metal?.message || `Transport InstaBox: ${statusData.transport}`);
          }
        }
        if (listRes.ok && listData?.ok) {
          setInstaboxPreviews(Array.isArray(listData.previews) ? listData.previews : []);
        }
      } catch (err) {
        if (probe) {
          const msg = err instanceof Error ? err.message : 'Gagal memeriksa status InstaBox.';
          finishProcessError(msg);
          showNotice('error', msg);
        }
      } finally {
        if (probe) setBusyAction(null);
      }
    },
    [previewSession, beginProcess, finishProcessOk, finishProcessError, showNotice],
  );

  useEffect(() => {
    if (state.stage !== 'preview') return undefined;
    let cancelled = false;
    (async () => {
      try {
        const [statusRes, listRes] = await Promise.all([
          fetch('/api/instabox/status', {
            credentials: 'include',
            headers: { 'x-preview-session': previewSession },
          }),
          fetch('/api/instabox/previews', {
            credentials: 'include',
            headers: { 'x-preview-session': previewSession },
          }),
        ]);
        const [statusData, listData] = await Promise.all([
          statusRes.json().catch(() => ({})),
          listRes.json().catch(() => ({})),
        ]);
        if (cancelled) return;
        if (statusRes.ok && statusData?.ok) setInstaboxStatus(statusData);
        if (listRes.ok && listData?.ok) {
          setInstaboxPreviews(Array.isArray(listData.previews) ? listData.previews : []);
        }
      } catch {
        // silent initial load
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.stage, previewSession]);

  const deployPreviewInstabox = useCallback(async () => {
    if (!state.mockupHtml) {
      showNotice('error', 'Bangun Full Agent Bundle terlebih dahulu agar preview HTML tersedia.');
      return;
    }
    setBusyAction('instabox-deploy');
    beginProcess(
      'instabox-deploy',
      'Deploy Preview Sementara ke VPS InstaBox Metal',
      'Mengemas bundle tar+gzip (<= 900 KB), mengalokasikan port aman (menghindari 3000/3001/8088), dan mempublikasikan HTTPS...',
      { type: 'instabox-deploy' },
    );
    try {
      const res = await fetch('/api/instabox/deploy', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-preview-session': previewSession,
        },
        body: JSON.stringify({
          projectName: state.projectName || 'Mantra Preview',
          mockupHtml: state.mockupHtml,
          stack: state.stack,
          fileCount: state.files.length,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.manualCommand) {
        setInstaboxManualCmd(data.manualCommand);
      }
      if (!res.ok || !data?.ok) {
        const msg = data?.error || 'Deploy langsung belum tersedia — gunakan Unduh Tarball (.tar.gz) untuk bridge.py.';
        finishProcessError(msg);
        showNotice('info', msg);
        return;
      }
      finishProcessOk('Preview aktif di InstaBox Metal', `URL: ${data.deployment?.previewUrl}`);
      showNotice('success', `Preview aktif di InstaBox Metal: ${data.deployment?.previewUrl}`);
      await refreshInstaboxStatus({ probe: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal deploy preview ke InstaBox.';
      finishProcessError(msg);
      showNotice('error', msg);
    } finally {
      setBusyAction(null);
    }
  }, [
    state.mockupHtml,
    state.projectName,
    state.stack,
    state.files.length,
    previewSession,
    beginProcess,
    finishProcessOk,
    finishProcessError,
    refreshInstaboxStatus,
    showNotice,
  ]);

  const stopPreviewInstabox = useCallback(
    async (deploymentId) => {
      setBusyAction('instabox-deploy');
      beginProcess(
        'instabox-deploy',
        'Menghentikan Preview InstaBox',
        `Menghentikan server preview ${deploymentId} dan melakukan unpublish port...`,
      );
      try {
        const res = await fetch(`/api/instabox/stop/${encodeURIComponent(deploymentId)}`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'x-preview-session': previewSession },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'Gagal menghentikan preview.');
        }
        finishProcessOk('Preview dihentikan', data.message || 'Port telah di-unpublish.');
        showNotice('success', data.message || 'Preview berhasil dihentikan & port di-unpublish.');
        await refreshInstaboxStatus({ probe: false });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menghentikan preview.';
        finishProcessError(msg);
        showNotice('error', msg);
      } finally {
        setBusyAction(null);
      }
    },
    [previewSession, beginProcess, finishProcessOk, finishProcessError, refreshInstaboxStatus, showNotice],
  );

  const downloadPreviewTarball = useCallback(async () => {
    if (!state.mockupHtml) {
      showNotice('error', 'Preview HTML belum tersedia.');
      return;
    }
    setBusyAction('instabox-tarball');
    beginProcess(
      'instabox-tarball',
      'Membangun Tarball Preview (.tar.gz)',
      'Mengompresi berkas preview untuk deployment manual via bridge.py...',
    );
    try {
      const res = await fetch('/api/instabox/tarball', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: state.projectName || 'Mantra Preview',
          mockupHtml: state.mockupHtml,
          stack: state.stack,
          fileCount: state.files.length,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Gagal membuat tarball preview.');
      }
      const slug = res.headers.get('X-Preview-Slug') || 'preview';
      const bytes = Number(res.headers.get('X-Preview-Gzip-Bytes') || 0);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `preview-${slug}.tar.gz`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setInstaboxManualCmd(
        `mkdir -p /tmp/preview-${slug} && tar -xzf ~/Downloads/preview-${slug}.tar.gz -C /tmp/preview-${slug} && cd ~/projects/preview-bridge && python3 bridge.py new /tmp/preview-${slug} --name ${slug}`,
      );
      finishProcessOk(`Tarball preview-${slug}.tar.gz siap`, `Ukuran terkompresi ${Math.ceil(bytes / 1024)} KB.`);
      showNotice('success', `Tarball preview-${slug}.tar.gz (${Math.ceil(bytes / 1024)} KB) berhasil diunduh.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunduh tarball preview.';
      finishProcessError(msg);
      showNotice('error', msg);
    } finally {
      setBusyAction(null);
    }
  }, [state.mockupHtml, state.projectName, state.stack, state.files.length, beginProcess, finishProcessOk, finishProcessError, showNotice]);

  // ── Export ZIP & Cloud Save ───────────────────────────────────────────────
  const exportZip = useCallback(async () => {
    if (!state.files.length) {
      showNotice('info', 'Bangun Full Agent Bundle terlebih dahulu sebelum ekspor ZIP.');
      return;
    }
    const zip = new JSZip();
    for (const file of state.files) {
      zip.file(file.path, file.content || '');
    }
    if (state.mockupHtml && !state.files.some((f) => f.path === 'preview/index.html')) {
      zip.file('preview/index.html', state.mockupHtml);
    }
    zip.file('mcp-config.json', state.mcpConfig || buildMcpConfigJson(state.projectName));
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (state.projectName || 'mantra-pack')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'mantra-pack';
    a.href = url;
    a.download = `${slug}-agent-handoff-pack.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotice('success', `ZIP "${slug}-agent-handoff-pack.zip" (${state.files.length + 1} file) berhasil diunduh.`);
  }, [state.files, state.mockupHtml, state.mcpConfig, state.projectName, showNotice]);

  const savePackToCloud = useCallback(async () => {
    if (!session?.user) {
      showNotice('info', 'Masuk terlebih dahulu untuk menyimpan Agent Bundle ke cloud workspace.');
      return;
    }
    if (!state.files.length) {
      showNotice('info', 'Bangun Full Agent Bundle terlebih dahulu sebelum menyimpan.');
      return;
    }
    setBusyAction('save');
    beginProcess('save', 'Menyimpan Agent Bundle ke Cloud Workspace', `Mengunggah ${state.files.length} berkas...`);
    try {
      const filesMap = Object.fromEntries(state.files.map((f) => [f.path, f.content]));
      const res = await fetch('/api/packs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          projectName: state.projectName || 'Mantra Project',
          oneLiner: state.refinedIntent || state.idea.slice(0, 140),
          idea: state.idea,
          mode: 'app',
          preferences: JSON.stringify({
            stack: state.stack,
            archetype: state.detectedArchetype,
            grillAnswers: state.grillAnswers,
          }),
          files: filesMap,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pack');
      finishProcessOk('Tersimpan di Cloud Workspace', `Agent Bundle "${state.projectName}" berhasil disinkronkan.`);
      showNotice('success', `Agent Bundle "${state.projectName}" tersimpan ke cloud workspace.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pack ke cloud.';
      finishProcessError(msg);
      showNotice('error', msg);
    } finally {
      setBusyAction(null);
    }
  }, [session, state, beginProcess, finishProcessOk, finishProcessError, showNotice]);

  const retryLastAction = useCallback(() => {
    const desc = lastActionRef.current;
    if (!desc) return;
    if (desc.type === 'grill') {
      void startGrillMe({ round: desc.round || 1 });
    } else if (desc.type === 'stack') {
      void runAiStackAndPrd();
    } else if (desc.type === 'bundle') {
      void synthesizeFullBundle();
    } else if (desc.type === 'patch') {
      void applyContextualPatch(desc.instruction || '');
    } else if (desc.type === 'instabox-status') {
      void refreshInstaboxStatus({ probe: true });
    } else if (desc.type === 'instabox-deploy') {
      void deployPreviewInstabox();
    }
  }, [
    startGrillMe,
    runAiStackAndPrd,
    synthesizeFullBundle,
    applyContextualPatch,
    refreshInstaboxStatus,
    deployPreviewInstabox,
  ]);

  return {
    state,
    gates,
    answeredCount,
    totalGrillQuestions,
    allGrillAnswered,
    activeFilePath,
    setActiveFilePath,
    byokConfig,
    setByokConfig,
    hasByok,
    busyAction,
    notice,
    processState,
    retryLastAction,
    dismissProcessError,
    instaboxStatus,
    instaboxPreviews,
    instaboxManualCmd,
    selectStage,
    updateProjectField,
    loadBriefPreset,
    startGrillMe,
    setGrillAnswer,
    pickRecommendedForQuestion,
    fillAllRecommendedAnswers,
    runAiStackAndPrd,
    updateStackLayer,
    updatePrdMarkdown,
    synthesizeFullBundle,
    updateFileContent,
    applyContextualPatch,
    toggleTask,
    refreshInstaboxStatus,
    deployPreviewInstabox,
    stopPreviewInstabox,
    downloadPreviewTarball,
    exportZip,
    savePackToCloud,
  };
}
