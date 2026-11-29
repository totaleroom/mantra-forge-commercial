import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckSquare,
  Play,
  Terminal,
  Copy,
  Check,
  Download,
  FolderGit2,
  Cpu,
  Layers,
  ArrowLeft,
  Sparkles,
  Zap,
  Crosshair,
  Rocket,
  ShieldCheck,
  Send,
  Loader2,
} from 'lucide-react';
import {
  MCP_HARNESSES,
  buildAgentHandoffConfig,
  buildAcpHandoffConfig,
} from '../../lib/mcpHandoffConfig';
import { toByokPayload } from '../../lib/byokClient';

const HARNESS_ICONS = {
  ag: Rocket,
  hermes: Zap,
  claude: Sparkles,
  cursor: Crosshair,
  opencode: Terminal,
  windsurf: Layers,
};

export default function Step4TasksHandoffView({
  projectTitle = '',
  synthesizedTasks = [],
  completeness = null,
  byokConfig = null,
  onBackToInstaBox,
  onOpenUniversalHandoff,
  onExportGithub,
  onExportZip,
  onTriggerAutonomousBuild,
  isBuilding = false,
}) {
  const [selectedAgent, setSelectedAgent] = useState('ag');
  const [protocolTab, setProtocolTab] = useState('mcp'); // 'mcp' | 'acp'
  const [mcpToken, setMcpToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusOverrides, setStatusOverrides] = useState({});

  // Interactive ACP Bridge state
  const [acpSessionId, setAcpSessionId] = useState('');
  const [acpPrompt, setAcpPrompt] = useState('/manifest');
  const [acpRunning, setAcpRunning] = useState(false);
  const [acpOutput, setAcpOutput] = useState('');
  const [acpError, setAcpError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const apiBase = import.meta.env?.VITE_API_URL || '';
    fetch(`${apiBase}/api/user/mcp-token`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.mcpToken) setMcpToken(data.mcpToken);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const tasks = useMemo(
    () =>
      (Array.isArray(synthesizedTasks) ? synthesizedTasks : []).map((t) => ({
        ...t,
        status: statusOverrides[t.id] ?? t.status,
      })),
    [synthesizedTasks, statusOverrides],
  );

  const apiBase = import.meta.env?.VITE_API_URL || '';
  const activeAgentConfig = buildAgentHandoffConfig(selectedAgent, {
    baseUrl: apiBase,
    mcpToken,
  });
  const acpConfig = buildAcpHandoffConfig({
    baseUrl: apiBase,
    mcpToken,
    sessionId: acpSessionId,
  });

  const activeSnippet = protocolTab === 'acp' ? acpConfig.snippet : activeAgentConfig.snippet;

  const handleCopyConfig = () => {
    navigator.clipboard.writeText(activeSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleTaskStatus = (id) => {
    const current = tasks.find((t) => t.id === id);
    if (!current) return;
    setStatusOverrides((prev) => ({
      ...prev,
      [id]: current.status === 'done' ? 'todo' : 'done',
    }));
  };

  const handleRunAcpPrompt = async () => {
    if (acpRunning || !acpPrompt.trim()) return;
    setAcpRunning(true);
    setAcpError('');
    try {
      const rpcHeaders = {
        'Content-Type': 'application/json',
        ...(mcpToken ? { Authorization: `Bearer ${mcpToken}` } : {}),
      };

      let sid = acpSessionId;
      if (!sid) {
        const initRes = await fetch(`${apiBase}/api/acp`, {
          method: 'POST',
          credentials: 'include',
          headers: rpcHeaders,
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
        });
        if (!initRes.ok) {
          const errJson = await initRes.json().catch(() => ({}));
          throw new Error(errJson?.error?.message || `ACP initialize failed (${initRes.status})`);
        }

        const newRes = await fetch(`${apiBase}/api/acp`, {
          method: 'POST',
          credentials: 'include',
          headers: rpcHeaders,
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'session/new',
            params: { cwd: '/workspace', byok: toByokPayload(byokConfig) || undefined },
          }),
        });
        const newJson = await newRes.json();
        if (!newRes.ok || newJson.error) {
          throw new Error(newJson?.error?.message || `ACP session/new failed (${newRes.status})`);
        }
        sid = newJson.result?.sessionId || '';
        setAcpSessionId(sid);
      }

      const promptRes = await fetch(`${apiBase}/api/acp`, {
        method: 'POST',
        credentials: 'include',
        headers: rpcHeaders,
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'session/prompt',
          params: {
            sessionId: sid,
            prompt: acpPrompt.trim(),
            byok: toByokPayload(byokConfig) || undefined,
          },
        }),
      });
      const promptJson = await promptRes.json();
      if (!promptRes.ok || promptJson.error) {
        throw new Error(promptJson?.error?.message || `ACP prompt failed (${promptRes.status})`);
      }
      setAcpOutput(promptJson.result?.text || JSON.stringify(promptJson.result, null, 2));
    } catch (err) {
      setAcpError(err instanceof Error ? err.message : String(err));
    } finally {
      setAcpRunning(false);
    }
  };

  const completedCount = tasks.filter((t) => t.status === 'done').length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 flex flex-col space-y-6 overflow-y-auto product-scroll">
      {/* Top Bar Navigation & Info */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-museum-gray pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-body-md font-semibold">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tahap 4 • Kelengkapan &amp; Handoff Agen</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display-xl text-on-background">
            {projectTitle || 'Handoff Dokumentasi &amp; Protokol Agen'}
          </h2>
          <p className="text-xs font-body-md text-secondary">
            {tasks.length > 0 ? (
              <>
                Task implementasi:{' '}
                <span className="font-mono-code tabular-nums">
                  {completedCount}/{tasks.length} ({progressPercent}%)
                </span>{' '}
                siap
              </>
            ) : (
              'Belum ada task tersintesis. Jalankan sintesis BYOK dari Tahap 2/3.'
            )}
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBackToInstaBox}
            className="flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-medium border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background hover:bg-surface-container cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Tahap 3</span>
          </button>

          <button
            type="button"
            onClick={onOpenUniversalHandoff}
            className="flex items-center gap-2 min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-body-md font-semibold bg-primary text-white hover:bg-primary-accent transition-colors cursor-pointer shadow-sm"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Modal Handoff</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Handoff Completeness + Phased Tasks (7/12) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Completeness Audit Card */}
          {completeness && (
            <div className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-museum-gray/60 pb-2.5">
                <span className="text-xs sm:text-sm font-body-md font-bold text-on-background flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Kelengkapan Dokumentasi Handoff</span>
                </span>
                <span className="text-xs font-mono-code font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  {completeness.score}% ({completeness.passed}/{completeness.total})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(completeness.checks || []).map((chk) => (
                  <div
                    key={chk.id}
                    className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                      chk.ready
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-surface-container border-museum-gray text-secondary'
                    }`}
                  >
                    <span className="truncate font-medium">{chk.label}</span>
                    <span className="font-mono-code text-[10px] font-bold shrink-0">
                      {chk.ready ? 'SIAP' : 'BELUM'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Dynamic Tasks List */}
          <div className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-museum-gray/60 pb-3 flex-wrap gap-2">
              <span className="text-xs sm:text-sm font-body-md font-bold text-on-background flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-primary" />
                <span>Daftar Task Implementasi</span>
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-surface-container border border-museum-gray text-xs text-secondary">
                Belum ada task yang disintesis. Jalankan sintesis dokumentasi BYOK terlebih dahulu untuk menghasilkan task relasional dari Project IR.
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((t) => {
                  const isDone = t.status === 'done';
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTaskStatus(t.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-museum-gray bg-surface-container hover:border-primary/40'
                      }`}
                    >
                      <div className="mt-0.5">
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                            isDone ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-museum-gray bg-surface-container-lowest'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-body-md font-medium px-2 py-0.5 rounded-md bg-surface-container-lowest border border-museum-gray text-secondary">
                            Fase {t.phase}: {t.layer}
                          </span>
                          <span className={`text-xs sm:text-sm font-body-md font-semibold ${isDone ? 'line-through text-secondary' : 'text-on-background'}`}>
                            {t.title}
                          </span>
                        </div>
                        <p className="text-xs font-body-md text-secondary leading-relaxed">
                          {t.desc}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-body-md font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                          isDone ? 'text-emerald-800 bg-emerald-100' : 'text-amber-800 bg-amber-50 border border-amber-200'
                        }`}
                      >
                        {isDone ? 'Siap' : 'Pending'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: MCP & ACP Protocol Bridge (5/12) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-surface-container-lowest border border-museum-gray rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-museum-gray/60 pb-3">
              <span className="text-xs sm:text-sm font-body-md font-bold text-on-background flex items-center gap-2">
                <Terminal className="w-4 h-4 text-primary" />
                <span>Bridge Agen (MCP &amp; ACP)</span>
              </span>
              <div className="flex items-center gap-1 bg-surface-container border border-museum-gray p-0.5 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setProtocolTab('mcp')}
                  className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                    protocolTab === 'mcp' ? 'bg-surface-container-lowest text-primary shadow-2xs' : 'text-secondary'
                  }`}
                >
                  MCP HTTP
                </button>
                <button
                  type="button"
                  onClick={() => setProtocolTab('acp')}
                  className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                    protocolTab === 'acp' ? 'bg-surface-container-lowest text-primary shadow-2xs' : 'text-secondary'
                  }`}
                >
                  ACP v1
                </button>
              </div>
            </div>

            {protocolTab === 'mcp' && (
              <div className="grid grid-cols-2 gap-2">
                {MCP_HARNESSES.map((agent) => {
                  const isSelected = selectedAgent === agent.id;
                  const Icon = HARNESS_ICONS[agent.id] || Cpu;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => setSelectedAgent(agent.id)}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                        isSelected
                          ? 'border-primary bg-primary/8 ring-1 ring-primary/25'
                          : 'border-museum-gray bg-surface-container hover:border-on-background/40'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? 'bg-primary text-white' : 'bg-surface-container-lowest text-primary border border-museum-gray'}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-body-md font-semibold text-on-background truncate">
                          {agent.name}
                        </div>
                        <div className="text-[10px] font-mono-code text-secondary truncate">
                          {agent.configPath}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-body-md text-secondary font-medium">
                  {protocolTab === 'acp'
                    ? 'Konfigurasi Agent Client Protocol (/api/acp)'
                    : activeAgentConfig.instructions}
                </label>
                <button
                  type="button"
                  onClick={handleCopyConfig}
                  aria-label="Salin konfigurasi"
                  className="shrink-0 p-1.5 rounded-lg bg-surface-container-lowest hover:bg-surface-container-high border border-museum-gray text-secondary hover:text-on-background transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <pre className="bg-surface-container border border-museum-gray rounded-xl p-3 font-mono-code text-[11px] leading-relaxed text-on-background overflow-x-auto select-all whitespace-pre max-h-48">
                {activeSnippet}
              </pre>
            </div>

            {/* Interactive ACP Test Prompt */}
            <div className="p-3 rounded-xl bg-surface-container border border-museum-gray space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-body-md font-bold text-on-background">
                  Uji Sesi ACP Langsung
                </span>
                {acpSessionId && (
                  <span className="text-[10px] font-mono-code text-emerald-700 truncate max-w-[140px]">
                    {acpSessionId}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={acpPrompt}
                  onChange={(e) => setAcpPrompt(e.target.value)}
                  placeholder="/manifest, /validate, atau tanya arsitektur..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-xs font-mono-code text-on-background outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={acpRunning || !acpPrompt.trim()}
                  onClick={handleRunAcpPrompt}
                  className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-accent cursor-pointer disabled:opacity-50 flex items-center gap-1"
                >
                  {acpRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Jalankan</span>
                </button>
              </div>
              {acpError && (
                <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                  {acpError}
                </div>
              )}
              {acpOutput && (
                <pre className="bg-surface-container-lowest border border-museum-gray rounded-lg p-2.5 font-mono-code text-[10px] text-on-background overflow-x-auto max-h-40 whitespace-pre-wrap">
                  {acpOutput}
                </pre>
              )}
            </div>

            <button
              type="button"
              disabled={isBuilding}
              onClick={onTriggerAutonomousBuild}
              className={`w-full min-h-[40px] flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-body-md font-semibold transition-colors shadow-sm cursor-pointer ${
                isBuilding
                  ? 'bg-museum-gray text-secondary cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isBuilding ? 'Membangun Sandbox...' : 'Boot Sandbox Runtime'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
