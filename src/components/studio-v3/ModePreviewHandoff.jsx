import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Download,
  FolderGit2,
  Copy,
  Check,
  Terminal,
  ShieldCheck,
  Server,
  Rocket,
  RefreshCw,
  ExternalLink,
  StopCircle,
  Loader2,
  Package,
} from 'lucide-react';
import SandboxFrame from '../studio/SandboxFrame';
import VerboseProcessPanel from './VerboseProcessPanel';

function formatRemainingHours(ms) {
  const hours = Math.max(0, Math.round(Number(ms || 0) / (1000 * 60 * 60)));
  if (hours <= 0) return 'Kedaluwarsa';
  return `Sisa ~${hours} jam`;
}

export default function ModePreviewHandoff({
  state,
  busyAction,
  processState,
  onRetryAction,
  onDismissError,
  instaboxStatus,
  instaboxPreviews,
  instaboxManualCmd,
  onToggleTask,
  onExportZip,
  onOpenGitHub,
  onCheckInstaboxStatus,
  onDeployInstabox,
  onStopInstabox,
  onDownloadTarball,
}) {
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const tasks = state.tasks || [];
  const doneCount = tasks.filter((t) => t.done).length;

  const gzipKb = Math.max(1, Math.ceil((state.previewGzipBytes || 0) / 1024));
  const maxKb = Math.floor((state.maxPreviewGzipBytes || 900 * 1024) / 1024);
  const sizeRatio = Math.min(100, Math.round((gzipKb / maxKb) * 100));

  const isCheckingStatus = busyAction === 'instabox-status';
  const isDeploying = busyAction === 'instabox-deploy';
  const isDownloadingTarball = busyAction === 'instabox-tarball';

  const transportLabel =
    instaboxStatus?.transport === 'cli'
      ? 'CLI Lokal (~/.local/bin/instabox)'
      : instaboxStatus?.transport === 'api'
        ? 'API HTTPS (api.instabox.sh)'
        : 'Mode Tarball Manual (bridge.py)';

  const handleCopyMcp = () => {
    navigator.clipboard.writeText(state.mcpConfig || '{}');
    setCopiedMcp(true);
    window.setTimeout(() => setCopiedMcp(false), 1800);
  };

  const handleCopyCmd = () => {
    if (!instaboxManualCmd) return;
    navigator.clipboard.writeText(instaboxManualCmd);
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 lg:px-8 py-5 flex-1 min-h-0 flex flex-col gap-4">
      <VerboseProcessPanel
        processState={processState}
        onRetry={onRetryAction}
        onDismissError={onDismissError}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[640px]">
        {/* Left 7 cols: Strictly Sandboxed Multi-View Interactive Preview */}
        <section className="lg:col-span-7 bg-surface-container-lowest border border-museum-gray rounded-xl overflow-hidden h-[660px] flex flex-col">
          <SandboxFrame
            mockupHtml={state.mockupHtml}
            blueprint={{ floorplan: state.floorplan, contract: state.contract }}
            projectName={state.projectName}
            detectedArchetype={state.detectedArchetype}
            prompt={state.idea}
            healthStatus="healthy"
            logs={[
              ...(state.logs || []),
              `[Preview Sandbox] iframe sandbox="allow-scripts allow-forms" (origin terisolasi)`,
              `[InstaBox Budget] ${gzipKb} KB / ${maxKb} KB gzip (${sizeRatio}% kapasitas)`,
            ]}
          />
        </section>

        {/* Right 5 cols: Hybrid InstaBox Metal Preview Bridge + Agent Handoff Exports */}
        <aside className="lg:col-span-5 flex flex-col gap-4">
          {/* InstaBox Metal VPS Preview Bridge */}
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-museum-gray">
              <div>
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-primary" />
                  <h2 className="font-display-xl text-sm font-bold text-on-background">
                    Deploy Preview Sementara · InstaBox Metal
                  </h2>
                </div>
                <p className="text-[11px] font-mono-code text-secondary mt-1">
                  {transportLabel} · TTL 24 Jam
                </p>
              </div>
              <button
                type="button"
                onClick={onCheckInstaboxStatus}
                disabled={isCheckingStatus}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-[11px] font-semibold text-on-background cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${isCheckingStatus ? 'animate-spin text-primary' : ''}`} />
                <span>Cek Metal</span>
              </button>
            </div>

            {/* Bundle Size Budget Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono-code tabular-nums">
                <span className="text-secondary">Ukuran Preview Tarball (Batas InstaBox)</span>
                <span className="font-semibold text-on-background">
                  {gzipKb} KB / {maxKb} KB
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${sizeRatio > 90 ? 'bg-amber-600' : 'bg-emerald-600'}`}
                  style={{ width: `${Math.max(4, sizeRatio)}%` }}
                />
              </div>
              <div className="text-[11px] text-secondary">
                Port dilindungi: <span className="font-mono-code text-on-background">{(instaboxStatus?.reservedPorts || [3000, 3001, 8088]).join(', ')}</span> · Auto-wake jika instance suspended.
              </div>
            </div>

            {instaboxStatus?.metal?.message && (
              <div className="text-xs text-secondary bg-background border border-museum-gray rounded-lg px-3 py-2 leading-relaxed">
                {instaboxStatus.metal.message}
              </div>
            )}

            {/* Deploy & Tarball Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onDeployInstabox}
                disabled={isDeploying}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeploying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                <span>{isDeploying ? 'Mendeploy...' : 'Deploy ke InstaBox'}</span>
              </button>

              <button
                type="button"
                onClick={onDownloadTarball}
                disabled={isDownloadingTarball}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-on-background text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDownloadingTarball ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5 text-primary" />}
                <span>Unduh Tarball (.tar.gz)</span>
              </button>
            </div>

            {/* Active InstaBox Previews List */}
            {instaboxPreviews.length > 0 && (
              <div className="pt-2 border-t border-museum-gray space-y-2">
                <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary font-semibold">
                  Preview Aktif / Riwayat ({instaboxPreviews.length})
                </div>
                <div className="space-y-2 max-h-[180px] overflow-y-auto">
                  {instaboxPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg border border-museum-gray bg-background flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-on-background truncate">
                          <span className="truncate">{item.projectName}</span>
                          <span className="font-mono-code text-[10px] text-secondary tabular-nums">
                            :{item.port}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-code text-secondary truncate">
                          {item.status === 'active' ? formatRemainingHours(item.remainingMs) : item.status} · {Math.ceil((item.sizeBytes || 0) / 1024)} KB · {item.transport}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.status === 'active' && item.previewUrl && (
                          <a
                            href={item.previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-museum-gray bg-surface-container-lowest hover:border-primary text-[11px] font-semibold text-primary"
                          >
                            <span>Buka</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {item.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => onStopInstabox(item.id)}
                            disabled={isDeploying}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-red-200 bg-red-50/70 hover:bg-red-100 text-[11px] font-semibold text-red-700 cursor-pointer"
                            title="Hentikan & Unpublish Port"
                          >
                            <StopCircle className="w-3 h-3" />
                            <span>Stop</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Manual bridge.py fallback command */}
            {instaboxManualCmd && (
              <div className="pt-2 border-t border-museum-gray space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono-code uppercase text-secondary font-semibold">
                    Perintah Manual bridge.py
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCmd}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  >
                    {copiedCmd ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCmd ? 'Tersalin' : 'Salin Perintah'}</span>
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-background border border-museum-gray font-mono-code text-[11px] text-on-background overflow-x-auto leading-relaxed">
                  <code>{instaboxManualCmd}</code>
                </pre>
              </div>
            )}
          </div>

          {/* Export Full Agent Pack & MCP */}
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display-xl text-sm font-bold text-on-background">
                Export Full Agent Handoff Pack
              </h2>
              <span className="font-mono-code text-xs text-secondary tabular-nums">
                {state.files.length} file
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportZip}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-on-background hover:bg-on-background/90 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh ZIP Agent Pack</span>
              </button>

              <button
                type="button"
                onClick={onOpenGitHub}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-on-background text-xs font-semibold transition-colors cursor-pointer"
              >
                <FolderGit2 className="w-3.5 h-3.5 text-primary" />
                <span>Push GitHub</span>
              </button>
            </div>

            <div className="pt-2 border-t border-museum-gray space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-code uppercase text-secondary font-semibold">
                  <Terminal className="w-3.5 h-3.5 text-primary" />
                  <span>Konfigurasi MCP (Cursor / Claude)</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyMcp}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  {copiedMcp ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedMcp ? 'Tersalin' : 'Salin JSON'}</span>
                </button>
              </div>
              <pre className="p-2.5 rounded-lg bg-background border border-museum-gray font-mono-code text-[11px] text-on-background overflow-x-auto leading-relaxed max-h-[120px]">
                <code>{state.mcpConfig}</code>
              </pre>
            </div>

            {/* Phased Build Checklist */}
            {tasks.length > 0 && (
              <div className="pt-2 border-t border-museum-gray space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-on-background">Checklist Fase Build</span>
                  <span className="font-mono-code text-[11px] text-primary font-semibold tabular-nums">
                    {doneCount}/{tasks.length} selesai
                  </span>
                </div>
                <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="w-full flex items-start gap-2 p-2 rounded-lg border border-museum-gray bg-background hover:border-primary/40 text-left transition-colors cursor-pointer"
                    >
                      {task.done ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5" />
                      )}
                      <span className={`text-xs leading-snug ${task.done ? 'line-through text-secondary' : 'text-on-background'}`}>
                        {task.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px] text-secondary pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Preview berjalan pada sandbox terisolasi tanpa akses cookie atau storage induk.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
