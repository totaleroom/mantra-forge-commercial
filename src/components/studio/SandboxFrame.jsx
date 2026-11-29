import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Monitor,
  Smartphone,
  RotateCw,
  ExternalLink,
  Trash2,
  Terminal,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Play,
  Share2,
  Download,
  Zap,
  FolderGit2
} from 'lucide-react';
import { generateInstaBoxMockupHtml } from './InstaBoxMockupGenerator';

export default function SandboxFrame({
  mockupHtml: externalMockupHtml = '',
  blueprint = null,
  previewUrl = null,
  sandboxId = null,
  healthStatus = 'idle', // 'idle' | 'booting' | 'healthy' | 'unhealthy'
  logs = [],
  onReset,
  onBuildTrigger,
  isBuilding = false,
  projectName = '',
  detectedArchetype = '',
  prompt = '',
}) {
  const [deviceMode, setDeviceMode] = useState('desktop'); // 'desktop' | 'mobile'
  const [iframeKey, setIframeKey] = useState(0);
  const [isIframeLoading, setIsIframeLoading] = useState(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [logFilter, setLogFilter] = useState('');
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const logsEndRef = useRef(null);

  const isLocalHttpOnHttps =
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    Boolean(previewUrl && previewUrl.startsWith('http://127.0.0.1'));
  const hasRemotePreview = Boolean(previewUrl && previewUrl.startsWith('http') && !isLocalHttpOnHttps);
  const hasBlueprint = Boolean(blueprint?.contract?.entities?.length || blueprint?.floorplan?.nodes?.length);

  // Prefer server IR/BYOK mockupHtml; fall back to client IR blueprint mockup when blueprint exists
  const mockupHtml = useMemo(() => {
    if (hasRemotePreview) return '';
    if (externalMockupHtml && externalMockupHtml.trim()) return externalMockupHtml;
    if (!hasBlueprint) return '';
    return generateInstaBoxMockupHtml({
      projectName: projectName || 'Mantra Project',
      archetype: detectedArchetype || 'Application Architecture',
      prompt,
      blueprint,
    });
  }, [hasRemotePreview, externalMockupHtml, hasBlueprint, projectName, detectedArchetype, prompt, blueprint]);

  const allLogs = logs;

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (isConsoleOpen && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [allLogs, isConsoleOpen]);

  const handleReload = () => {
    setIsIframeLoading(true);
    setIframeKey((prev) => prev + 1);
  };

  const handleTearOff = () => {
    if (previewUrl && previewUrl.startsWith('http') && !isLocalHttpOnHttps) {
      window.open(previewUrl, '_blank', 'noopener,noreferrer');
    } else if (mockupHtml) {
      const blob = new Blob([mockupHtml], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownloadMockupHtml = () => {
    if (!mockupHtml) return;
    const blob = new Blob([mockupHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (projectName || 'mantra-mockup').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mantra-mockup';
    a.download = `${slug}-mockup.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyLogs = () => {
    const logText = allLogs
      .map((l) => (typeof l === 'string' ? l : `${l.timestamp || ''} ${l.message || ''}`))
      .join('\n');
    navigator.clipboard.writeText(logText);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 2000);
  };

  const filteredLogs = allLogs.filter((log) => {
    const text = typeof log === 'string' ? log : log.message || '';
    return text.toLowerCase().includes(logFilter.toLowerCase());
  });

  const isLive = Boolean(hasRemotePreview || (mockupHtml && mockupHtml.trim()));

  return (
    <div className="flex flex-col h-full w-full bg-surface border-l border-museum-gray relative overflow-hidden select-none">
      {/* Sandbox Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-surface/90 backdrop-blur-md border-b border-museum-gray z-20">
        <div className="flex items-center gap-2">
          {/* Device Toggle */}
          <div className="flex items-center bg-surface-container p-0.5 rounded-xl border border-museum-gray">
            <button
              type="button"
              onClick={() => setDeviceMode('desktop')}
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                deviceMode === 'desktop'
                  ? 'bg-surface-container-lowest text-primary shadow-xs font-semibold'
                  : 'text-secondary hover:text-on-background'
              }`}
              title="Desktop Pro Display"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeviceMode('mobile')}
              className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                deviceMode === 'mobile'
                  ? 'bg-surface-container-lowest text-primary shadow-xs font-semibold'
                  : 'text-secondary hover:text-on-background'
              }`}
              title="Mobile Device (375x667)"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Health Badge */}
          <div>
            {(healthStatus === 'healthy' || isLive) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono-code bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                200 OK LIVE
              </span>
            )}
            {healthStatus === 'booting' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono-code bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                BOOTING
              </span>
            )}
            {healthStatus === 'unhealthy' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono-code bg-error-container/40 text-error border border-error/30 font-semibold">
                <AlertTriangle className="w-3 h-3 text-error" />
                UNHEALTHY
              </span>
            )}
            {healthStatus === 'idle' && !isLive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono-code bg-surface-container text-secondary border border-museum-gray font-medium">
                STANDBY
              </span>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleReload}
            disabled={!isLive || isBuilding}
            className="p-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background hover:border-primary/40 hover:shadow-[0_2px_8px_rgba(255,68,0,0.06)] disabled:opacity-40 transition-all cursor-pointer shadow-2xs"
            title="Reload Sandbox Frame"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isIframeLoading ? 'animate-spin text-primary' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleTearOff}
            disabled={!isLive}
            className="p-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background hover:border-primary/40 hover:shadow-[0_2px_8px_rgba(255,68,0,0.06)] disabled:opacity-40 transition-all cursor-pointer shadow-2xs"
            title="Tear-Off Open in New Window"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownloadMockupHtml}
            disabled={!mockupHtml}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-museum-gray bg-surface-container-lowest text-on-background hover:border-primary/40 disabled:opacity-40 transition-all cursor-pointer shadow-2xs text-[11px] font-body-md font-medium"
            title="Download Live Mockup sebagai HTML"
          >
            <Download className="w-3 h-3 text-primary" />
            <span className="hidden sm:inline">HTML</span>
          </button>

          {/* Reset Guardrail Button */}
          {!showResetConfirm ? (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              disabled={!sandboxId && !previewUrl}
              className="p-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest text-error/70 hover:text-error hover:border-error/40 hover:bg-error-container/20 disabled:opacity-30 transition-all cursor-pointer shadow-2xs"
              title="Tear-off Reset Guardrail"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex items-center gap-1 bg-error-container/30 border border-error/40 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  if (onReset) onReset();
                }}
                className="px-2 py-0.5 text-[10px] font-mono-code font-bold text-white bg-error rounded hover:bg-error/90 transition-colors cursor-pointer"
              >
                Reset?
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-1.5 py-0.5 text-[10px] text-secondary hover:text-on-background cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Live Mockup Status Strip */}
      {isLive && (
        <div className="bg-surface-container border-b border-museum-gray px-3.5 py-2 z-20 flex items-center justify-between gap-2 text-on-background">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
            <span className="font-body-md text-xs font-semibold text-on-background">
              {hasRemotePreview ? 'Live Sandbox' : 'Interactive IR Mockup'}
            </span>
            <span className="bg-primary/10 text-primary text-[10px] font-mono-code font-semibold px-1.5 py-0.5 rounded border border-primary/20">
              {hasRemotePreview ? (sandboxId || 'HTTP') : 'srcDoc'}
            </span>
          </div>
          {onBuildTrigger && (
            <button
              type="button"
              onClick={onBuildTrigger}
              disabled={isBuilding}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-lowest hover:bg-surface-container-high text-on-background text-xs font-body-md font-medium border border-museum-gray transition-colors cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3 h-3 text-primary" />
              <span>{isBuilding ? 'Menyegarkan...' : 'Refresh Mockup'}</span>
            </button>
          )}
        </div>
      )}

      {/* Frame Viewport */}
      <div className="flex-1 w-full h-full flex items-center justify-center p-3 overflow-hidden bg-surface-container/30">
        {isLive ? (
          <div
            className={`transition-transform duration-300 relative ${
              deviceMode === 'desktop'
                ? 'w-full h-full rounded-xl border border-museum-gray bg-surface-container-lowest shadow-md overflow-hidden'
                : 'w-[375px] h-[667px] max-h-full rounded-[40px] border-[10px] border-[#2A2929] bg-surface-container-lowest overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.12)] relative'
            }`}
          >
            {/* Mobile Camera Notch */}
            {deviceMode === 'mobile' && (
              <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-24 h-4 bg-[#2A2929] rounded-full z-30 flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-black/80 mr-1" />
                <div className="w-1.5 h-1.5 rounded-full bg-primary/40" />
              </div>
            )}

            <iframe
              key={iframeKey}
              src={previewUrl && previewUrl.startsWith('http') ? previewUrl : undefined}
              srcDoc={!previewUrl || !previewUrl.startsWith('http') ? mockupHtml : undefined}
              title="InstaBox Cloud Sandbox Preview"
              className="w-full h-full border-none bg-white"
              onLoad={() => setIsIframeLoading(false)}
              onError={() => setIsIframeLoading(false)}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
            />
          </div>
        ) : (
          /* Empty / Standby Placeholder */
          <div className="flex flex-col items-center justify-center text-center p-6 max-w-sm">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-3">
              <Monitor className="w-7 h-7 text-primary" />
            </div>
            <h4 className="text-sm font-bold text-on-background font-display-xl mb-1">
              Preview Siap
            </h4>
            <p className="text-xs text-secondary font-body-md mb-4 leading-relaxed">
              Jalankan preview mockup untuk menguji tampilan aplikasi.
            </p>
            {onBuildTrigger && (
              <button
                type="button"
                onClick={onBuildTrigger}
                disabled={isBuilding}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-body-md text-xs font-semibold hover:bg-primary-accent transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isBuilding ? 'Menyiapkan Preview...' : 'Jalankan Preview'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Boot Log Console Drawer */}
      <div
        className={`w-full bg-surface-container-lowest border-t border-museum-gray z-30 ${
          isConsoleOpen ? 'h-52' : 'h-9'
        }`}
      >
        {/* Drawer Toggle Header */}
        <button
          type="button"
          onClick={() => setIsConsoleOpen(!isConsoleOpen)}
          className="w-full h-9 flex items-center justify-between px-3.5 bg-surface-container/60 cursor-pointer hover:bg-surface-container transition-colors text-xs font-body-md text-secondary border-b border-museum-gray/60"
        >
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-primary" />
            <span className="font-semibold text-on-background">Logs</span>
            <span className="text-[11px] font-mono-code tabular-nums text-secondary">
              ({allLogs.length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isConsoleOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-secondary" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-secondary" />
            )}
          </div>
        </button>

        {/* Drawer Content */}
        {isConsoleOpen && (
          <div className="flex flex-col h-[calc(100%-36px)] p-2.5 bg-surface-container-lowest text-on-background font-mono-code text-[11px]">
            {/* Filter & Copy Controls */}
            <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-museum-gray">
              <input
                type="text"
                placeholder="Filter logs (e.g. 200, error, port)..."
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value)}
                className="flex-1 bg-surface-container border border-museum-gray rounded-lg px-2.5 py-1 text-[11px] text-on-background outline-none focus:border-primary placeholder:text-secondary/60"
              />
              <button
                type="button"
                onClick={handleCopyLogs}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high border border-museum-gray text-on-background text-[11px] transition-colors cursor-pointer"
              >
                {copiedLogs ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLogs ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Logs List */}
            <div className="flex-1 overflow-y-auto space-y-0.5 pr-1 text-on-surface-variant product-scroll">
              {filteredLogs.length === 0 ? (
                <div className="text-secondary italic py-2 text-center text-[11px]">
                  No log output yet
                </div>
              ) : (
                filteredLogs.map((log, idx) => {
                  const logStr = typeof log === 'string' ? log : `[${log.timestamp || 'LOG'}] ${log.message || ''}`;
                  const isErr = logStr.toLowerCase().includes('error') || logStr.toLowerCase().includes('unhealthy');
                  const isOk = logStr.toLowerCase().includes('200') || logStr.toLowerCase().includes('listening') || logStr.toLowerCase().includes('healthy') || logStr.toLowerCase().includes('ready');

                  return (
                    <div
                      key={idx}
                      className={`leading-relaxed ${
                        isErr
                          ? 'text-rose-700 font-semibold'
                          : isOk
                          ? 'text-emerald-700 font-semibold'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {logStr}
                    </div>
                  );
                })
              )}
              <div ref={logsEndRef} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
