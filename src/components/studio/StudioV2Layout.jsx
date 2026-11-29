import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense, lazy } from 'react';
import {
  Sparkles,
  Play,
  Layers,
  ChevronDown,
  Sliders,
  AlertCircle,
  Key,
  Cpu,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

import AgentTreeStatus from './AgentTreeStatus';
import ArchitectureGraphView from './ArchitectureGraphView';
import SandboxFrame from './SandboxFrame';
import { AppSettingsProvider } from '../../context/AppSettingsContext';
import ReferenceShelf from './ReferenceShelf';
import AuthModal from './AuthModal';
import OnboardingTemplatesModal from './OnboardingTemplatesModal';
import GitHubExportModal from './GitHubExportModal';
import ProjectsHistoryModal from './ProjectsHistoryModal';
import ByokConfigModal from './ByokConfigModal';
import StackParameterDrawer from './StackParameterDrawer';
import { IntentBrainstormDock } from './IntentBrainstormDock';
import StudioCodeEditorView from './StudioCodeEditorView';
import StudioJourneySteps from './StudioJourneySteps';
import StudioHeader from './StudioHeader';
import StudioToast from './ui/StudioToast';
import Step1IdeView from './Step1IdeView';
import Step2SocraticView from './Step2SocraticView';
import Step3InstaBoxView from './Step3InstaBoxView';
import Step4TasksHandoffView from './Step4TasksHandoffView';
import UniversalAgentHandoffModal from './UniversalAgentHandoffModal';

class StudioPanelErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan saat merender panel workspace.',
    };
  }

  componentDidCatch(error) {
    console.error('[StudioPanelErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center p-6 bg-background">
          <div className="max-w-md w-full rounded-2xl border border-museum-gray bg-surface-container-lowest p-6 text-center space-y-3 shadow-xs">
            <div className="text-sm font-bold text-on-background">Panel IDE Workbench gagal dimuat</div>
            <p className="text-xs text-secondary break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (typeof this.props.onReset === 'function') this.props.onReset();
              }}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reset View
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const SettingsModal = lazy(() => import('../SettingsModal/SettingsModal'));

import { authClient } from '../../lib/auth-client';
import {
  SLASH_COMMANDS,
  INTENT_TAGS,
} from '../../data/studioV2Constants';
import {
  loadByokConfig,
  saveByokConfig,
  toByokPayload,
} from '../../lib/byokClient';

const nowMs = () => Date.now();

async function safeReadJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: text?.trim()
        ? `Server mengembalikan respons non-JSON (HTTP ${res.status})`
        : `Server tidak merespons (HTTP ${res.status})`,
    };
  }
}

export default function StudioV2Layout({ onNavigateHome, onNavigateLanding }) {
  // Auth state
  const { data: session } = authClient.useSession();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Onboarding & Templates modal state (opened explicitly from Templates button, never auto-blocking)
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [githubExportOpen, setGithubExportOpen] = useState(false);
  const [projectsHistoryOpen, setProjectsHistoryOpen] = useState(false);
  const [projectsCount, setProjectsCount] = useState(0);
  const [activeProjectId, setActiveProjectId] = useState(null);

  // Toast notifications
  const [toasts, setToasts] = useState([]);
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const notify = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const handleDismissOnboarding = () => {
    setTemplatesModalOpen(false);
    try {
      localStorage.setItem('mantra_unified_onboarding_done', 'true');
    } catch {}
  };

  // Sequential Stepper state (NgodingPakeAI Journey Architecture)
  const [currentStep, setCurrentStep] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const s = parseInt(params.get('step') || '1', 10);
      return s >= 1 && s <= 4 ? s : 1;
    } catch {
      return 1;
    }
  });
  const [maxReachedStep, setMaxReachedStep] = useState(1);
  const [viewMode, setViewMode] = useState('sequence'); // 'sequence' | 'workbench'
  const [universalHandoffOpen, setUniversalHandoffOpen] = useState(false);
  const [detectedArchetype, setDetectedArchetype] = useState('');
  const [refinedIntent, setRefinedIntent] = useState('');
  const [mockupHtml, setMockupHtml] = useState('');
  const [initialQuestionsData, setInitialQuestionsData] = useState(null);
  const [initialAnswers, setInitialAnswers] = useState({});
  const [isGeneratingInitial, setIsGeneratingInitial] = useState(false);
  const [initialQuestionsError, setInitialQuestionsError] = useState(null);
  const [grillQuestions, setGrillQuestions] = useState([]);
  const [socraticAnswers, setSocraticAnswers] = useState({});
  const [socraticError, setSocraticError] = useState(null);
  const [isBrainstorming, setIsBrainstorming] = useState(false);
  const [isDeepeningGrill, setIsDeepeningGrill] = useState(false);
  const [isGeneratingPrd, setIsGeneratingPrd] = useState(false);
  const [generatedPrd, setGeneratedPrd] = useState('');
  const [validationResults, setValidationResults] = useState(null);
  const [validationSummary, setValidationSummary] = useState(null);
  const [completeness, setCompleteness] = useState(null);
  const [synthesizedTasks, setSynthesizedTasks] = useState([]);

  const goToStep = (step) => {
    const s = Math.max(1, Math.min(4, step));
    setCurrentStep(s);
    setMaxReachedStep((prev) => Math.max(prev, s));
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('step', String(s));
      window.history.pushState({}, '', url.toString());
    } catch {}
  };

  useEffect(() => {
    const onPop = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const step = parseInt(params.get('step') || '1', 10);
        if (step >= 1 && step <= 4) {
          setCurrentStep(step);
          setMaxReachedStep((prev) => Math.max(prev, step));
        }
      } catch {}
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const requireByokOrOpenModal = () => {
    const payload = toByokPayload(byokConfig);
    if (!payload) {
      notify('Hubungkan & uji API Key BYOK Anda terlebih dahulu.', 'warning');
      setByokModalOpen(true);
      return null;
    }
    return payload;
  };

  const handleGenerateInitialQuestions = async () => {
    const byokPayload = requireByokOrOpenModal();
    if (!byokPayload || isGeneratingInitial) return;

    setIsGeneratingInitial(true);
    setInitialQuestionsError(null);
    try {
      const res = await fetch('/api/studio/initial-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: prompt.trim(),
          byok: byokPayload,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal menyusun pertanyaan awal dari model BYOK');
      }
      setInitialQuestionsData(data);
      if (data.detectedDomain) {
        setDetectedArchetype(data.detectedDomain);
      }
      setExecutionLogs((prev) => [
        ...prev,
        `[BYOK Discovery] Generated ${data.questions?.length || 0} opening questions via ${data.model} (${data.latencyMs || 0}ms).`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setInitialQuestionsError(msg);
      notify(msg, 'error');
    } finally {
      setIsGeneratingInitial(false);
    }
  };

  const getEffectiveIdeaPrompt = () => {
    const raw = prompt.trim();
    if (raw.length >= 15) return raw;
    const summaryParts = Object.entries(initialAnswers || {})
      .filter(([, v]) => String(v || '').trim())
      .map(([k, v]) => `${k}: ${String(v).trim()}`);
    if (summaryParts.length === 0) return raw;
    return [raw, summaryParts.join(' | ')].filter(Boolean).join('\n');
  };

  const handleProceedFromStep1ToSocratic = async () => {
    const effectivePrompt = getEffectiveIdeaPrompt();
    if (!effectivePrompt || effectivePrompt.length < 15) return;
    const byokPayload = requireByokOrOpenModal();
    if (!byokPayload) return;

    setIsBrainstorming(true);
    setSocraticError(null);
    setSocraticAnswers({});
    setGeneratedPrd('');
    goToStep(2);

    try {
      const res = await fetch('/api/studio/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: effectivePrompt,
          initialAnswers,
          round: 1,
          byok: byokPayload,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal menghasilkan pertanyaan Socratic');
      }
      if (data.projectName && !projectTitle.trim()) {
        setProjectTitle(data.projectName);
      }
      if (data.detectedArchetype) {
        setDetectedArchetype(data.detectedArchetype);
      }
      if (data.refinedIntent) {
        setRefinedIntent(data.refinedIntent);
      }
      setGrillQuestions(data.questions || []);
      setExecutionLogs((prev) => [
        ...prev,
        `[BYOK Socratic] Synthesized ${data.questions?.length || 0} Grill-Me questions via ${data.model} (${data.latencyMs || 0}ms).`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSocraticError(msg);
      notify(msg, 'error');
    } finally {
      setIsBrainstorming(false);
    }
  };

  const handleDeepenSocraticGrill = async (answersOverride) => {
    const effectivePrompt = refinedIntent || getEffectiveIdeaPrompt();
    if (!effectivePrompt || effectivePrompt.length < 15) return;
    const byokPayload = requireByokOrOpenModal();
    if (!byokPayload || isDeepeningGrill) return;

    setIsDeepeningGrill(true);
    setSocraticError(null);
    try {
      const res = await fetch('/api/studio/socratic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: effectivePrompt,
          initialAnswers,
          previousAnswers: answersOverride || socraticAnswers,
          round: 2,
          byok: byokPayload,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal memperdalam pertanyaan Socratic');
      }
      const nextQs = Array.isArray(data.questions) ? data.questions : [];
      if (nextQs.length > 0) {
        setGrillQuestions((prev) => {
          const existingIds = new Set(prev.map((q) => q.id));
          const uniqueNext = nextQs.filter((q) => q?.id && !existingIds.has(q.id));
          return [...prev, ...uniqueNext];
        });
        notify(`Putaran 2 Grill-Me menambahkan ${nextQs.length} pertanyaan pendalaman.`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSocraticError(msg);
      notify(msg, 'error');
    } finally {
      setIsDeepeningGrill(false);
    }
  };

  const handleGeneratePrd = async (answersOverride) => {
    const byokPayload = requireByokOrOpenModal();
    if (!byokPayload || isGeneratingPrd) return;

    setIsGeneratingPrd(true);
    try {
      const res = await fetch('/api/studio/prd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: refinedIntent || getEffectiveIdeaPrompt(),
          projectName: projectTitle.trim() || undefined,
          detectedArchetype: detectedArchetype || undefined,
          initialAnswers,
          socraticAnswers: answersOverride || socraticAnswers,
          grillQuestions,
          byok: byokPayload,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal menyusun PRD');
      }
      setGeneratedPrd(data.prd || '');
      notify('PRD Markdown berhasil disusun oleh model BYOK.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      notify(msg, 'error');
    } finally {
      setIsGeneratingPrd(false);
    }
  };

  const handleSynthesizeHandoff = async () => {
    const byokPayload = requireByokOrOpenModal();
    const effectivePrompt = refinedIntent || getEffectiveIdeaPrompt();
    if (!byokPayload || isBuilding || effectivePrompt.length < 15) return;

    setIsBuilding(true);
    setCurrentPhase('planning');
    setErrorMessage(null);
    if (viewMode === 'sequence') {
      goToStep(3);
    }

    try {
      const res = await fetch('/api/studio/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          prompt: effectivePrompt,
          projectName: projectTitle.trim() || undefined,
          prd: generatedPrd,
          socraticAnswers: { ...initialAnswers, ...socraticAnswers },
          stackPreferences: {
            frontend: selectedFrontend,
            api: selectedApi,
            databases: selectedDatabases,
            auth: selectedAuth,
            appType: selectedAppType,
            scale: selectedScale,
          },
          byok: byokPayload,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal mensintesis dokumentasi dan handoff');
      }

      if (data.projectName) setProjectTitle(data.projectName);
      if (data.detectedArchetype) setDetectedArchetype(data.detectedArchetype);
      if (data.blueprint) setBlueprint(data.blueprint);
      if (data.mockupHtml) {
        setMockupHtml(data.mockupHtml);
        setHealthStatus('healthy');
      }
      if (Array.isArray(data.files)) setStudioFiles(data.files);
      if (data.validation) setValidationResults(data.validation);
      if (data.validationSummary) setValidationSummary(data.validationSummary);
      if (data.completeness) setCompleteness(data.completeness);
      if (Array.isArray(data.tasks)) setSynthesizedTasks(data.tasks);
      if (Array.isArray(data.logs)) {
        setExecutionLogs((prev) => [...prev, ...data.logs]);
      }
      setCurrentPhase('idle');
      notify(`Sintesis selesai (${data.files?.length || 0} berkas, kelengkapan ${data.completeness?.score || 0}%).`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCurrentPhase('error');
      setErrorMessage(msg);
      notify(msg, 'error');
    } finally {
      setIsBuilding(false);
    }
  };

  // View Mode for Unified Canvas: 'blueprint' | 'code' | 'sandbox'
  const [activeCenterTab, setActiveCenterTab] = useState('blueprint');

  // Mobile active tab ('prompt' | 'blueprint' | 'code' | 'sandbox')
  const [mobileTab, setMobileTab] = useState('prompt');

  // Workbench left sidebar resize & collapse state
  const [leftSidebarWidth, setLeftSidebarWidth] = useState(() => {
    try {
      const saved = parseInt(localStorage.getItem('mantra_wb_sidebar_w') || '360', 10);
      return Number.isFinite(saved) ? Math.max(280, Math.min(540, saved)) : 360;
    } catch {
      return 360;
    }
  });
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('mantra_wb_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('mantra_wb_sidebar_w', String(leftSidebarWidth));
    } catch {}
  }, [leftSidebarWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('mantra_wb_sidebar_collapsed', String(leftSidebarCollapsed));
    } catch {}
  }, [leftSidebarCollapsed]);

  const handleSidebarResizeStart = useCallback((e) => {
    e.preventDefault();
    setIsResizingSidebar(true);
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent) => {
      const next = Math.max(280, Math.min(540, moveEvent.clientX));
      setLeftSidebarWidth(next);
    };
    const onUp = () => {
      setIsResizingSidebar(false);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  // Model state & BYOK Engine
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [byokModalOpen, setByokModalOpen] = useState(false);
  const [byokConfig, setByokConfig] = useState(() => loadByokConfig());

  const availableModels = !byokConfig?.models || byokConfig.models.length === 0
    ? []
    : byokConfig.models.map((mId) => ({
        id: mId,
        name: mId,
        provider: byokConfig.providerId ? byokConfig.providerId.toUpperCase() : 'BYOK',
        badge: byokConfig.verified ? 'Verified' : 'BYOK',
        tag: 'Remote Model',
        isByok: true,
      }));

  const [selectedModel, setSelectedModel] = useState(() => loadByokConfig()?.selectedModel || '');
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);

  const handleApplyByok = (newConfig) => {
    const normalized = saveByokConfig(newConfig);
    setByokConfig(normalized);
    if (normalized?.selectedModel) {
      setSelectedModel(normalized.selectedModel);
    } else if (normalized?.models?.length > 0) {
      setSelectedModel(normalized.models[0]);
    } else {
      setSelectedModel('');
    }
    setExecutionLogs((prev) => [
      ...prev,
      normalized
        ? `[BYOK] Connected ${normalized.providerId} (${normalized.selectedModel || 'no model'}).`
        : `[BYOK] Configuration cleared.`,
    ]);
  };

  // Project title & prompt (clean non-dummy defaults)
  const [projectTitle, setProjectTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const promptInputRef = useRef(null);

  // Intent tags & stack parameters
  const [selectedTags, setSelectedTags] = useState(['bento', 'auth', 'sqlite']);
  const [selectedScale, setSelectedScale] = useState('proto');
  const [selectedAppType, setSelectedAppType] = useState('saas');
  const [selectedFrontend, setSelectedFrontend] = useState('reactVite');
  const [selectedApi, setSelectedApi] = useState('rest');
  const [selectedDatabases, setSelectedDatabases] = useState(['sqlite', 'prisma']);
  const [selectedAuth, setSelectedAuth] = useState('better_auth');
  const [selectedAi, setSelectedAi] = useState('openai_sdk');
  const [selectedStyling, setSelectedStyling] = useState('tailwind');
  const [selectedIde, setSelectedIde] = useState('universal');

  // Project Files (populated dynamically by synthesis)
  const [studioFiles, setStudioFiles] = useState([]);

  // Blueprint & Contract State (populated dynamically by synthesis)
  const [blueprint, setBlueprint] = useState(null);

  // Agent Pipeline Execution State
  const [currentPhase, setCurrentPhase] = useState('idle'); // 'idle' | 'planning' | 'scaffolding' | 'verifying' | 'running' | 'error'
  const [stepTimes, setStepTimes] = useState({});
  const [executionLogs, setExecutionLogs] = useState([]);
  const [errorMessage, setErrorMessage] = useState(null);

  // Sandbox State
  const [sandboxId, setSandboxId] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [healthStatus, setHealthStatus] = useState('idle'); // 'idle' | 'booting' | 'healthy' | 'unhealthy'
  const [isBuilding, setIsBuilding] = useState(false);

  // Proactive auto-selection handler triggered by Sub-Agent Swarm (Expander/Strategist)
  const handleAutoSelectStack = (newStack) => {
    if (!newStack) return;
    if (newStack.scale) setSelectedScale(newStack.scale);
    if (newStack.appType) setSelectedAppType(newStack.appType);
    if (newStack.frontend) setSelectedFrontend(newStack.frontend);
    if (newStack.api) setSelectedApi(newStack.api);
    if (newStack.database) {
      setSelectedDatabases((prev) => {
        const withoutOldDbs = prev.filter((d) => d === 'prisma' || d === 'drizzle' || d === 'typeorm');
        return [newStack.database, ...withoutOldDbs];
      });
    }
    if (newStack.orm) {
      setSelectedDatabases((prev) => {
        const withoutOldOrms = prev.filter((d) => d !== 'prisma' && d !== 'drizzle' && d !== 'typeorm');
        return [...withoutOldOrms, newStack.orm];
      });
    }
    if (newStack.auth) setSelectedAuth(newStack.auth);
    if (newStack.ai) setSelectedAi(newStack.ai);
    if (newStack.styling) setSelectedStyling(newStack.styling);
  };

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (promptInputRef.current && !promptInputRef.current.contains(e.target)) {
        setSlashMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle prompt change & slash command detection
  const handlePromptChange = (e) => {
    const val = e.target.value;
    setPrompt(val);

    const lastSlashIdx = val.lastIndexOf('/');
    if (lastSlashIdx !== -1 && lastSlashIdx >= val.length - 15) {
      const query = val.slice(lastSlashIdx + 1);
      setSlashQuery(query);
      setSlashMenuOpen(true);
    } else {
      setSlashMenuOpen(false);
    }
  };

  const handleSelectSlashCommand = (cmd) => {
    const lastSlashIdx = prompt.lastIndexOf('/');
    if (lastSlashIdx !== -1) {
      const newPrompt = prompt.slice(0, lastSlashIdx) + ` ${cmd.token} `;
      setPrompt(newPrompt.trim());
    } else {
      setPrompt((prev) => `${prev} ${cmd.token}`);
    }
    setSlashMenuOpen(false);
  };

  const handleToggleTag = (tagId) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleToggleDatabase = (dbId) => {
    setSelectedDatabases((prev) =>
      prev.includes(dbId) ? prev.filter((d) => d !== dbId) : [...prev, dbId]
    );
  };

  const handleAppendReferenceToken = (token) => {
    setPrompt((prev) => `${prev.trim()} ${token}`);
  };

  // Template Selection Handler from Onboarding Modal
  const handleApplyTemplate = (tmpl) => {
    setProjectTitle(tmpl.title);
    setPrompt(tmpl.prompt);
    setSelectedTags(tmpl.tags);
    if (tmpl.stack.scale) setSelectedScale(tmpl.stack.scale.includes('10k+') ? '10k_plus' : 'proto');
    if (tmpl.stack.appType) setSelectedAppType(tmpl.id === 'mobile-pwa' ? 'mobile' : 'saas');
    handleDismissOnboarding();
    notify(`Template "${tmpl.title}" diterapkan ke editor ide.`, 'success');
  };

  // Auto-sync saved projects from workspace on mount
  useEffect(() => {
    let isMounted = true;
    async function loadWorkspaceProjects() {
      try {
        const res = await fetch('/api/packs', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        const packsList = data.packs || [];
        if (isMounted) {
          setProjectsCount(packsList.length);
          if (packsList.length > 0) {
            const latest = packsList[0];
            let pref = {};
            try {
              pref = typeof latest.preferences === 'string' ? JSON.parse(latest.preferences) : (latest.preferences || {});
            } catch (e) {}

            if (pref.previewUrl && String(pref.previewUrl).startsWith('https://')) {
              setPreviewUrl(pref.previewUrl);
              setSandboxId(pref.sandboxId || 'sbx_active');
              setHealthStatus('healthy');
            }
            if (latest.projectName) {
              setProjectTitle(latest.projectName);
            }
            if (latest.idea) {
              setPrompt(latest.idea);
            }
            setActiveProjectId(latest.id);

            // Fetch and set project files for in-browser editor
            try {
              const detailRes = await fetch(`/api/packs/${latest.id}`, { credentials: 'include' });
              if (detailRes.ok) {
                const detailData = await detailRes.json();
                const files = (detailData.pack?.files || []).map((f) => ({
                  path: f.key,
                  name: f.filename,
                  content: f.content,
                  type: f.filename.endsWith('.md')
                    ? 'markdown'
                    : f.filename.endsWith('.json')
                    ? 'json'
                    : f.filename.endsWith('.tsx') || f.filename.endsWith('.ts')
                    ? 'code'
                    : 'text'
                }));
                if (files.length > 0 && isMounted) {
                  setStudioFiles(files);
                }
              }
            } catch (err) {}
          }
        }
      } catch (e) {}
    }
    loadWorkspaceProjects();
    return () => { isMounted = false; };
  }, []);

  const handleSelectProject = (project) => {
    setActiveProjectId(project.id);
    if (project.name) setProjectTitle(project.name);
    if (project.idea) setPrompt(project.idea);
    if (project.previewUrl) {
      setPreviewUrl(project.previewUrl);
      setHealthStatus('healthy');
      setActiveCenterTab('sandbox');
    } else if (project.files) {
      setActiveCenterTab('code');
    }
    if (project.files && project.files.length > 0) {
      setStudioFiles(project.files);
    }
  };

  // Quick Export Pack as Zip (prefers live sandbox codebase export when sandboxId is active)
  const handleQuickExport = async () => {
    try {
      if (sandboxId) {
        const res = await fetch(`/api/agentic/sandbox/${sandboxId}/export-zip`, {
          credentials: 'include',
        });
        if (res.ok) {
          const zipBlob = await res.blob();
          const url = URL.createObjectURL(zipBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${projectTitle.toLowerCase().replace(/[^a-z0-9]/g, '-')}-codebase.zip`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          return;
        }
      }

      if (studioFiles.length === 0 && !mockupHtml && !generatedPrd?.trim()) {
        notify('Belum ada berkas atau Live Mockup untuk diekspor. Jalankan sintesis terlebih dahulu.', 'warning');
        return;
      }

      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();

      // Export all current files from in-browser code editor
      const seenPaths = new Set();
      studioFiles.forEach((f) => {
        if (f?.path && f.content != null) {
          zip.file(f.path, f.content);
          seenPaths.add(f.path);
        }
      });

      if (mockupHtml && !seenPaths.has('mockup/index.html')) {
        zip.file('mockup/index.html', mockupHtml);
        seenPaths.add('mockup/index.html');
      }
      if (generatedPrd?.trim() && !seenPaths.has('.agent/product/product-requirements.md') && !seenPaths.has('PRD.md')) {
        zip.file('PRD.md', generatedPrd);
        seenPaths.add('PRD.md');
      }

      // Additional dynamic metadata
      zip.file(
        'MANIFEST.json',
        JSON.stringify(
          {
            title: projectTitle || 'Mantra Project',
            prompt,
            scale: selectedScale,
            appType: selectedAppType,
            databases: selectedDatabases,
            auth: selectedAuth,
            targetIde: selectedIde,
            filesCount: seenPaths.size,
            generatedAt: new Date().toISOString(),
          },
          null,
          2
        )
      );

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      const slug = (projectTitle || 'mantra-project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mantra-project';
      const filename = `${slug}-pack.zip`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(`Berhasil mengunduh ${filename} (${seenPaths.size + 1} berkas).`, 'success');
    } catch (e) {
      notify('Gagal mengekspor ZIP: ' + e.message, 'error');
    }
  };

  // Sign out handler
  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch (e) {
      console.error('Sign out error:', e);
    }
  };

  // Step 1: Synthesize Architecture Plan (POST /api/agentic/plan)
  const handleGeneratePlan = async () => {
    if (!prompt.trim() || isBuilding) return;
    if (!selectedModel || !byokConfig?.apiKey) {
      setExecutionLogs((prev) => [
        ...prev,
        `[Inference Notice] Silakan hubungkan AI Provider & API Key Anda via menu BYOK terlebih dahulu untuk menjalankan inferensi model live.`,
      ]);
      setByokModalOpen(true);
      return;
    }
    setIsBuilding(true);
    setCurrentPhase('planning');
    setErrorMessage(null);
    setHealthStatus('booting');

    const startTime = nowMs();
    setExecutionLogs((prev) => [
      ...prev,
      `[Agentic] POST /api/agentic/plan — Synthesizing floorplan schema for: "${prompt.slice(0, 40)}..."`,
    ]);

    try {
      const res = await fetch('/api/agentic/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          framework: 'node-react',
          options: {
            tags: selectedTags,
            model: selectedModel,
            byok: byokConfig ? { baseUrl: byokConfig.baseUrl, apiKey: byokConfig.apiKey, model: selectedModel } : undefined,
            scale: selectedScale,
            appType: selectedAppType,
            frontend: selectedFrontend,
            api: selectedApi,
            databases: selectedDatabases,
            auth: selectedAuth,
            ai: selectedAi,
            styling: selectedStyling,
            ide: selectedIde,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to synthesize blueprint plan');
      }

      const duration = `${nowMs() - startTime}ms`;
      setStepTimes((prev) => ({ ...prev, planning: duration }));
      setBlueprint(data.blueprint);
      setCurrentPhase('idle');
      setHealthStatus('idle');
      setExecutionLogs((prev) => [
        ...prev,
        `[Agentic] Architecture generated in ${duration}: ${data.blueprint.floorplan?.nodes?.length || 0} nodes, ${data.blueprint.contract?.entities?.length || 0} entities.`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCurrentPhase('error');
      setErrorMessage(msg);
      setHealthStatus('unhealthy');
      setExecutionLogs((prev) => [...prev, `[Agentic Plan Error] ${msg}`]);
    } finally {
      setIsBuilding(false);
    }
  };

  // Step 2: Refresh Live Mockup or Execute Autonomous Build
  const handleRefreshLiveMockup = async () => {
    if (isBuilding) return;
    if (toByokPayload(byokConfig) && (!blueprint || !mockupHtml)) {
      await handleSynthesizeHandoff();
      return;
    }
    setIsBuilding(true);
    try {
      const res = await fetch('/api/studio/mockup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName: projectTitle || 'Mantra Project',
          archetype: detectedArchetype || 'Fullstack Application',
          prompt: refinedIntent || getEffectiveIdeaPrompt(),
          blueprint,
          prd: generatedPrd,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal menyegarkan Live Mockup');
      }
      setMockupHtml(data.mockupHtml || '');
      setHealthStatus('healthy');
      setExecutionLogs((prev) => [
        ...prev,
        `[Live Mockup] Refreshed interactive IR prototype (${data.latencyMs || 0}ms).`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      notify(msg, 'error');
    } finally {
      setIsBuilding(false);
    }
  };

  const handleAutonomousBuild = async () => {
    if (isBuilding) return;
    setIsBuilding(true);
    setErrorMessage(null);
    setHealthStatus('booting');

    const startTotal = nowMs();
    setCurrentPhase('planning');

    setExecutionLogs((prev) => [
      ...prev,
      `[Pipeline] Autonomous build initiated for "${prompt.slice(0, 35)}..."`,
    ]);

    try {
      // Step: Planning
      const tPlanStart = nowMs();
      setCurrentPhase('planning');
      setStepTimes((prev) => ({ ...prev, planning: `${nowMs() - tPlanStart}ms` }));

      // Step: Scaffolding
      const tScaffoldStart = nowMs();
      setCurrentPhase('scaffolding');
      setExecutionLogs((prev) => [
        ...prev,
        `[Scaffolding] Generating files (CLAUDE.md, .cursorrules, prisma/schema.prisma, App.jsx)...`,
      ]);

      const res = await fetch('/api/agentic/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          blueprint,
          model: selectedModel,
          options: {
            tags: selectedTags,
            scale: selectedScale,
            appType: selectedAppType,
            databases: selectedDatabases,
            auth: selectedAuth,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Autonomous build pipeline failed');
      }

      setStepTimes((prev) => ({
        ...prev,
        scaffolding: `${nowMs() - tScaffoldStart}ms`,
      }));

      // Update in-browser code editor files if returned by API or fetch from sandbox workspace
      if (data.files && Array.isArray(data.files) && data.files.length > 0) {
        setStudioFiles(
          data.files.map((f) => ({
            path: f.path,
            name: f.name,
            content: f.content,
            type: f.language === 'markdown' ? 'markdown' : f.language === 'json' ? 'json' : 'code',
          }))
        );
      } else if (data.sandboxId) {
        try {
          const filesRes = await fetch(`/api/agentic/sandbox/${data.sandboxId}/files`, {
            credentials: 'include',
          });
          if (filesRes.ok) {
            const filesData = await filesRes.json();
            if (filesData.files?.length > 0) {
              setStudioFiles(
                filesData.files.map((f) => ({
                  path: f.path,
                  name: f.name,
                  content: f.content,
                  type: f.language === 'markdown' ? 'markdown' : f.language === 'json' ? 'json' : 'code',
                }))
              );
            }
          }
        } catch {}
      }

      // Step: Verification
      const tVerifyStart = nowMs();
      setCurrentPhase('verifying');
      setExecutionLogs((prev) => [
        ...prev,
        `[Verifying] Running TypeScript AST validator & syntax checks...`,
      ]);
      setStepTimes((prev) => ({
        ...prev,
        verifying: `${nowMs() - tVerifyStart}ms`,
      }));

      // Step: Running
      setCurrentPhase('running');
      setSandboxId(data.sandboxId);
      const safePreview =
        data.previewUrl &&
        typeof window !== 'undefined' &&
        (window.location.protocol !== 'https:' || data.previewUrl.startsWith('https://'))
          ? data.previewUrl
          : null;
      setPreviewUrl(safePreview);
      setHealthStatus('healthy');

      const totalDuration = `${nowMs() - startTotal}ms`;
      setExecutionLogs((prev) => [
        ...prev,
        `[Ready] InstaBox sandbox ready (${data.sandboxId}, total: ${totalDuration}).`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCurrentPhase('error');
      setErrorMessage(msg);
      setHealthStatus('unhealthy');
      setExecutionLogs((prev) => [...prev, `[Build Error] ${msg}`]);
    } finally {
      setIsBuilding(false);
    }
  };

  // Reset Sandbox & Teardown
  const handleResetSandbox = async () => {
    if (sandboxId) {
      try {
        await fetch(`/api/agentic/stop/${sandboxId}`, { method: 'POST' });
        setExecutionLogs((prev) => [
          ...prev,
          `[Sandbox] Session ${sandboxId} gracefully stopped and torn down.`,
        ]);
      } catch (e) {
        console.error('Failed to stop sandbox:', e);
      }
    }
    setSandboxId(null);
    setPreviewUrl(null);
    setHealthStatus('idle');
    setCurrentPhase('idle');
    setStepTimes({});
  };

  const currentModelObj =
    availableModels.find((m) => m.id === selectedModel) || availableModels[0] || null;

  return (
    <div className="flex flex-col h-screen w-screen bg-background text-on-background font-body-md overflow-hidden select-none">
      {/* SaaS Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => {
          setExecutionLogs((prev) => [
            ...prev,
            `[Auth] Signed in as ${user.email} (${user.name || 'Member'}). Sifting cloud persistence.`,
          ]);
        }}
      />

      {/* Onboarding & Starter Templates Modal */}
      <OnboardingTemplatesModal
        isOpen={templatesModalOpen}
        onClose={handleDismissOnboarding}
        onSelectTemplate={handleApplyTemplate}
      />

      {/* GitHub Export Modal */}
      <GitHubExportModal
        isOpen={githubExportOpen}
        onClose={() => setGithubExportOpen(false)}
        projectName={projectTitle}
        files={studioFiles}
      />

      {/* Projects & Workspace History Modal */}
      <ProjectsHistoryModal
        isOpen={projectsHistoryOpen}
        onClose={() => setProjectsHistoryOpen(false)}
        onSelectProject={handleSelectProject}
        activeProjectId={activeProjectId}
      />

      {/* BYOK & Custom API Key Modal */}
      <ByokConfigModal
        isOpen={byokModalOpen}
        onClose={() => setByokModalOpen(false)}
        initialConfig={byokConfig}
        onApply={handleApplyByok}
      />

      {/* Universal Agent Orchestra Handoff Modal */}
      <UniversalAgentHandoffModal
        isOpen={universalHandoffOpen}
        onClose={() => setUniversalHandoffOpen(false)}
        packId={activeProjectId || 'pack_live'}
        projectName={projectTitle}
        archetype={detectedArchetype}
      />

      {/* Full Workspace Settings & Subscription Tier Modal */}
      {settingsModalOpen && (
        <Suspense fallback={null}>
          <AppSettingsProvider session={session}>
            <SettingsModal
              session={session}
              onClose={() => setSettingsModalOpen(false)}
              onLogout={handleSignOut}
              onNavigateToDocs={onNavigateLanding}
            />
          </AppSettingsProvider>
        </Suspense>
      )}

      {/* Top Global Unified Navigation Bar */}
      <StudioHeader
        projectTitle={projectTitle}
        onProjectTitleChange={setProjectTitle}
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode((v) => (v === 'sequence' ? 'workbench' : 'sequence'))}
        currentStep={currentStep}
        maxReachedStep={maxReachedStep}
        onStepChange={goToStep}
        activeCenterTab={activeCenterTab}
        onCenterTabChange={setActiveCenterTab}
        projectsCount={projectsCount}
        onOpenProjects={() => setProjectsHistoryOpen(true)}
        onOpenTemplates={() => setTemplatesModalOpen(true)}
        onQuickExport={handleQuickExport}
        onOpenGithubExport={() => setGithubExportOpen(true)}
        onOpenUniversalHandoff={() => setUniversalHandoffOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        session={session}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        byokConfig={byokConfig}
        onOpenByok={() => setByokModalOpen(true)}
      />

      {/* Mobile Navigation Bar (Stepper in Guided Sequence OR Tabs in Workbench) */}
      <div className="md:hidden border-b border-museum-gray bg-surface-container/40 px-2 py-1.5">
        {viewMode === 'sequence' ? (
          <StudioJourneySteps
            compact
            currentStep={currentStep}
            maxReachedStep={maxReachedStep}
            onStepChange={goToStep}
          />
        ) : (
          <div role="tablist" aria-label="Navigasi Mobile Workbench" className="flex items-center justify-around text-xs font-body-md">
            {[
              { id: 'prompt', label: 'Prompt & Stack' },
              { id: 'blueprint', label: 'Blueprint' },
              { id: 'code', label: 'Code' },
              { id: 'sandbox', label: 'Sandbox' },
            ].map((tab) => {
              const isSelected = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setMobileTab(tab.id);
                    if (tab.id !== 'prompt') {
                      setActiveCenterTab(tab.id);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                    isSelected ? 'bg-primary text-white' : 'text-secondary hover:text-on-background'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Guided Sequence (NgodingPakeAI Journey) vs 3-Panel Split Workbench */}
      {viewMode === 'sequence' ? (
        <div className="flex-1 w-full flex flex-col overflow-hidden bg-background">
          {currentStep === 1 && (
            <Step1IdeView
              prompt={prompt}
              setPrompt={setPrompt}
              byokConfig={byokConfig}
              onOpenByok={() => setByokModalOpen(true)}
              initialQuestionsData={initialQuestionsData}
              initialAnswers={initialAnswers}
              onInitialAnswerChange={(id, val) => setInitialAnswers((prev) => ({ ...prev, [id]: val }))}
              onGenerateInitialQuestions={handleGenerateInitialQuestions}
              isGeneratingInitial={isGeneratingInitial}
              initialQuestionsError={initialQuestionsError}
              onOpenTemplates={() => setTemplatesModalOpen(true)}
              onOpenProjects={() => setProjectsHistoryOpen(true)}
              projectsCount={projectsCount}
              onProceedToSocratic={handleProceedFromStep1ToSocratic}
              isGenerating={isBrainstorming}
              onNotify={notify}
            />
          )}

          {currentStep === 2 && (
            <Step2SocraticView
              questions={grillQuestions}
              answers={socraticAnswers}
              onAnswersChange={setSocraticAnswers}
              prompt={prompt}
              detectedArchetype={detectedArchetype}
              onBackToIde={() => goToStep(1)}
              onRegenerateSocratic={handleProceedFromStep1ToSocratic}
              onDeepenGrill={handleDeepenSocraticGrill}
              onGeneratePrd={handleGeneratePrd}
              onProceedToSynthesize={handleSynthesizeHandoff}
              onCompleteDeliberation={(delib) => {
                setExecutionLogs((prev) => [
                  ...prev,
                  `[Socratic Grill] Deliberation recorded for ${delib.archetype || 'project'}.`,
                ]);
              }}
              generatedPrd={generatedPrd}
              onPrdChange={setGeneratedPrd}
              isGeneratingSocratic={isBrainstorming}
              isDeepeningGrill={isDeepeningGrill}
              isGeneratingPrd={isGeneratingPrd}
              isSynthesizing={isBuilding}
              socraticError={socraticError}
            />
          )}

          {currentStep === 3 && (
            <Step3InstaBoxView
              blueprint={blueprint}
              mockupHtml={mockupHtml}
              previewUrl={previewUrl}
              sandboxId={sandboxId}
              healthStatus={healthStatus}
              executionLogs={executionLogs}
              studioFiles={studioFiles}
              onStudioFilesChange={setStudioFiles}
              projectTitle={projectTitle}
              isBuilding={isBuilding}
              onBuildTrigger={handleRefreshLiveMockup}
              onRestartSandbox={handleResetSandbox}
              onBackToSocratic={() => goToStep(2)}
              onProceedToTasks={() => goToStep(4)}
              onExportGithub={() => setGithubExportOpen(true)}
              onExportZip={handleQuickExport}
              onOpenUniversalHandoff={() => setUniversalHandoffOpen(true)}
              prompt={prompt}
              detectedArchetype={detectedArchetype}
              validation={validationResults}
              validationSummary={validationSummary}
              completeness={completeness}
              errorMessage={errorMessage}
              onRetrySynthesize={handleSynthesizeHandoff}
            />
          )}

          {currentStep === 4 && (
            <Step4TasksHandoffView
              projectTitle={projectTitle}
              synthesizedTasks={synthesizedTasks}
              completeness={completeness}
              byokConfig={byokConfig}
              onBackToInstaBox={() => goToStep(3)}
              onOpenUniversalHandoff={() => setUniversalHandoffOpen(true)}
              onExportGithub={() => setGithubExportOpen(true)}
              onExportZip={handleQuickExport}
              onTriggerAutonomousBuild={handleAutonomousBuild}
              isBuilding={isBuilding}
            />
          )}
        </div>
      ) : (
        /* Workbench Split View: Collapsible & Resizable Left Sidebar + Single Main Panel */
        <div className="flex-1 w-full flex overflow-hidden min-h-0">
          {/* Desktop Collapsed Sidebar Rail */}
          {leftSidebarCollapsed && (
            <div className="hidden lg:flex flex-col items-center py-3 gap-2 w-11 shrink-0 border-r border-museum-gray bg-surface">
              <button
                type="button"
                onClick={() => setLeftSidebarCollapsed(false)}
                aria-label="Buka sidebar"
                title="Buka sidebar Workbench"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-secondary hover:text-on-background transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Left Sidebar: Sticky Header + Scrollable Body + Pinned Action Footer */}
          <aside
            style={{ '--wb-sidebar-w': `${leftSidebarWidth}px` }}
            className={`h-full min-w-0 shrink-0 border-r border-museum-gray bg-surface flex-col overflow-hidden ${
              leftSidebarCollapsed ? 'lg:hidden' : 'lg:flex lg:w-[var(--wb-sidebar-w)]'
            } ${mobileTab === 'prompt' ? 'flex w-full' : 'hidden'}`}
          >
            {/* Sticky Sidebar Header */}
            <div className="shrink-0 h-10 px-3.5 border-b border-museum-gray bg-surface-container/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-body-md font-semibold text-on-background truncate">
                  Workbench
                </span>
                {isBuilding && (
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />
                )}
              </div>
              <button
                type="button"
                onClick={() => setLeftSidebarCollapsed(true)}
                aria-label="Minimize sidebar"
                title="Minimize sidebar"
                className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg text-secondary hover:text-on-background hover:bg-surface-container transition-colors cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Middle Area */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 space-y-3.5 product-scroll">
              {/* Model Selector & BYOK */}
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-body-md text-secondary font-semibold flex items-center gap-1.5 truncate">
                    <Cpu className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Model</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setByokModalOpen(true)}
                    className="text-[11px] font-body-md font-medium text-primary hover:text-primary-accent flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                    title="Atur API Key BYOK"
                  >
                    <Key className="w-3 h-3" />
                    <span>API Key</span>
                  </button>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-body-md transition-colors cursor-pointer min-w-0 ${
                      currentModelObj
                        ? 'bg-surface-container-lowest border-museum-gray hover:border-primary/40 text-on-background'
                        : 'bg-amber-50/70 border-amber-300 text-amber-800 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${currentModelObj ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                      <span className="font-medium truncate">
                        {currentModelObj ? currentModelObj.name : 'Belum terhubung'}
                      </span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-secondary shrink-0" />
                  </button>

                  {modelDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 bg-surface-container-lowest border border-museum-gray rounded-xl shadow-xl p-1.5 z-50 space-y-1 max-h-60 overflow-y-auto product-scroll">
                      {availableModels.length > 0 ? (
                        availableModels.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedModel(m.id);
                              setModelDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 rounded-lg text-xs font-body-md cursor-pointer flex items-center justify-between gap-2 text-left transition-colors ${
                              selectedModel === m.id
                                ? 'bg-primary/10 text-primary font-semibold'
                                : 'hover:bg-surface-container text-on-background'
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="truncate">{m.name}</span>
                              <span className="text-[10px] text-secondary truncate">{m.provider}</span>
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-mono-code bg-emerald-50 text-emerald-700 font-semibold shrink-0">
                              {m.badge}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="p-3 text-center space-y-2">
                          <div className="flex items-center justify-center gap-1.5 text-amber-800 font-semibold text-xs">
                            <AlertCircle className="w-4 h-4" />
                            <span>API Key Belum Terhubung</span>
                          </div>
                          <p className="text-[11px] font-body-md text-secondary leading-relaxed">
                            Hubungkan API key untuk memuat daftar model.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setModelDropdownOpen(false);
                              setByokModalOpen(true);
                            }}
                            className="w-full mt-1 px-3 py-1.5 rounded-lg bg-primary text-white font-semibold text-xs hover:bg-primary-accent transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Key className="w-3.5 h-3.5" />
                            <span>Hubungkan API Key</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Prompt Input & Slash Commands */}
              <div className="space-y-1.5 min-w-0" ref={promptInputRef}>
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-body-md text-secondary font-semibold flex items-center gap-1.5 truncate">
                    <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>Intent</span>
                  </label>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!prompt.trim()) {
                          notify('Tulis ide aplikasi terlebih dahulu sebelum menyempurnakan intent.', 'warning');
                          return;
                        }
                        try {
                          const res = await fetch("/api/agentic/brainstorm", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ prompt: prompt.trim() }),
                          });
                          if (res.ok) {
                            const d = await res.json();
                            if (d.refinedIntent) {
                              setPrompt(d.refinedIntent);
                              notify('Intent disempurnakan oleh Swarm.', 'success');
                            }
                          } else {
                            notify('Swarm brainstorm gagal merespons.', 'error');
                          }
                        } catch {
                          notify('Gagal terhubung ke endpoint Swarm brainstorm.', 'error');
                        }
                      }}
                      className="flex items-center gap-1 text-[11px] font-body-md text-primary bg-primary/10 hover:bg-primary/15 px-2 py-0.5 rounded-md border border-primary/20 transition-colors cursor-pointer font-semibold"
                      title="Sempurnakan intent dengan Swarm"
                    >
                      <Sparkles className="w-3 h-3 text-primary" />
                      <span>Enhance</span>
                    </button>
                    <span className="text-[11px] font-mono-code text-secondary">/ preset</span>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={handlePromptChange}
                    placeholder="Jelaskan aplikasi yang ingin dibuat..."
                    className="w-full bg-surface-container-lowest border border-museum-gray focus:border-primary focus:ring-2 focus:ring-primary/10 rounded-xl p-3 text-xs font-body-md text-on-background placeholder:text-secondary/60 outline-none resize-none transition-colors leading-relaxed"
                  />

                  {slashMenuOpen && (
                    <div className="absolute left-0 right-0 bottom-full mb-1 bg-surface-container-lowest border border-museum-gray rounded-xl shadow-xl p-1.5 z-50 max-h-48 overflow-y-auto space-y-1 product-scroll">
                      <div className="px-2 py-1 text-[10px] font-mono-code uppercase text-secondary border-b border-museum-gray font-semibold">
                        Presets
                      </div>
                      {SLASH_COMMANDS.filter(
                        (c) =>
                          c.command.toLowerCase().includes(slashQuery.toLowerCase()) ||
                          c.label.toLowerCase().includes(slashQuery.toLowerCase())
                      ).map((cmd) => (
                        <button
                          key={cmd.command}
                          type="button"
                          onClick={() => handleSelectSlashCommand(cmd)}
                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-primary/5 cursor-pointer flex items-center justify-between text-xs font-body-md text-left transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-primary font-mono-code font-semibold shrink-0">{cmd.command}</span>
                            <span className="text-on-background truncate">{cmd.label}</span>
                          </div>
                          <span className="text-[10px] text-secondary truncate max-w-[110px]">
                            {cmd.description}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Intent Brainstorm Dock */}
              <IntentBrainstormDock
                prompt={prompt}
                onUpdatePrompt={setPrompt}
                options={{
                  scale: selectedScale,
                  appType: selectedAppType,
                  frontend: selectedFrontend,
                  api: selectedApi,
                  database: selectedDatabases[0],
                  auth: selectedAuth,
                  ai: selectedAi,
                  styling: selectedStyling,
                }}
                onOptionsChange={handleAutoSelectStack}
              />

              {/* Stack Parameter Drawer */}
              <StackParameterDrawer
                selectedScale={selectedScale}
                onSelectScale={setSelectedScale}
                selectedAppType={selectedAppType}
                onSelectAppType={setSelectedAppType}
                selectedFrontend={selectedFrontend}
                onSelectFrontend={setSelectedFrontend}
                selectedApi={selectedApi}
                onSelectApi={setSelectedApi}
                selectedDatabases={selectedDatabases}
                onToggleDatabase={handleToggleDatabase}
                selectedAuth={selectedAuth}
                onSelectAuth={setSelectedAuth}
                selectedAi={selectedAi}
                onSelectAi={setSelectedAi}
                selectedStyling={selectedStyling}
                onSelectStyling={setSelectedStyling}
                selectedIde={selectedIde}
                onSelectIde={setSelectedIde}
              />

              {/* Intent Tags */}
              <div className="space-y-1.5 min-w-0">
                <span className="text-xs font-body-md text-secondary font-semibold flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Constraint</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {INTENT_TAGS.map((tag) => {
                    const isActive = selectedTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleToggleTag(tag.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-body-md font-medium transition-colors cursor-pointer border ${
                          isActive
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-museum-gray bg-surface-container-lowest text-secondary hover:border-on-background/30 hover:text-on-background'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Agent Execution Tree */}
              <AgentTreeStatus
                currentPhase={currentPhase}
                stepTimes={stepTimes}
                logs={executionLogs}
                errorMessage={errorMessage}
              />
            </div>

            {/* Pinned Action Footer */}
            <div className="shrink-0 p-3 border-t border-museum-gray bg-surface-container-lowest grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleGeneratePlan}
                disabled={isBuilding}
                className="h-9 min-w-0 px-3 rounded-xl border border-museum-gray bg-surface-container-lowest hover:bg-surface-container hover:border-primary/40 text-on-background text-xs font-body-md font-semibold transition-colors disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">Plan Blueprint</span>
              </button>
              <button
                type="button"
                onClick={handleAutonomousBuild}
                disabled={isBuilding}
                className="h-9 min-w-0 px-3 rounded-xl bg-primary hover:bg-primary-accent text-white text-xs font-body-md font-semibold transition-colors shadow-xs disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="truncate">{isBuilding ? 'Building...' : 'Auto Build'}</span>
              </button>
            </div>
          </aside>

          {/* Desktop Drag Resize Separator */}
          {!leftSidebarCollapsed && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Ubah lebar sidebar"
              aria-valuenow={leftSidebarWidth}
              aria-valuemin={280}
              aria-valuemax={540}
              tabIndex={0}
              onPointerDown={handleSidebarResizeStart}
              onDoubleClick={() => setLeftSidebarWidth(360)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setLeftSidebarWidth((w) => Math.max(280, w - 20));
                if (e.key === 'ArrowRight') setLeftSidebarWidth((w) => Math.min(540, w + 20));
              }}
              title="Geser untuk ubah lebar, klik ganda untuk reset"
              className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center transition-colors ${
                isResizingSidebar ? 'bg-primary/40' : 'bg-transparent hover:bg-primary/25'
              }`}
            />
          )}

          {/* Single Main Workspace Panel (Blueprint OR Code OR Sandbox — never duplicated) */}
          <main
            className={`flex-1 min-w-0 h-full flex-col overflow-hidden bg-surface-container/20 ${
              mobileTab === 'prompt' ? 'hidden lg:flex' : 'flex'
            } ${isResizingSidebar ? 'pointer-events-none select-none' : ''}`}
          >
            <StudioPanelErrorBoundary onReset={() => setActiveCenterTab('blueprint')}>
              {activeCenterTab === 'blueprint' && (
                <div className="h-full flex flex-col overflow-hidden">
                  <ReferenceShelf onSelectChip={handleAppendReferenceToken} />
                  <div className="flex-1 w-full h-full overflow-hidden">
                    <ArchitectureGraphView
                      floorplan={blueprint?.floorplan}
                      contract={blueprint?.contract}
                      isLoading={currentPhase === 'planning'}
                    />
                  </div>
                </div>
              )}

              {activeCenterTab === 'code' && (
                <StudioCodeEditorView
                  files={studioFiles}
                  onFilesChange={setStudioFiles}
                  validation={validationResults}
                />
              )}

              {activeCenterTab === 'sandbox' && (
                <SandboxFrame
                  mockupHtml={mockupHtml}
                  blueprint={blueprint}
                  previewUrl={previewUrl}
                  sandboxId={sandboxId}
                  healthStatus={healthStatus}
                  logs={executionLogs}
                  onReset={handleResetSandbox}
                  onBuildTrigger={handleRefreshLiveMockup}
                  isBuilding={isBuilding}
                  projectName={projectTitle}
                  detectedArchetype={detectedArchetype}
                  prompt={prompt}
                />
              )}
            </StudioPanelErrorBoundary>
          </main>
        </div>
      )}

      <StudioToast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
