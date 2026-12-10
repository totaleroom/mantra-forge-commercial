import {
  Check,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  Globe,
  PlugZap,
} from 'lucide-react';
import { useState } from 'react';
import { buildAgentHandoffConfig, MCP_HARNESSES } from '../../lib/mcpHandoffConfig.js';
import type { HostedPreviewInfo, StudioTask } from '../../lib/studioTypes.js';
import { SandboxFrame } from './SandboxFrame.js';

interface StagePreviewHandoffProps {
  projectName: string;
  mockupHtml: string;
  hostedPreview: HostedPreviewInfo | null;
  tasks: StudioTask[];
  onToggleTask: (taskId: string) => void;
  busy: boolean;
  onPublish24h: () => Promise<unknown>;
  onDownloadZip: () => Promise<void>;
  onDownloadTarGz: () => Promise<void>;
  onSaveCloud: () => Promise<void>;
  onSyncMcp: () => Promise<void>;
  onOpenGitHubExport: () => void;
}

export function StagePreviewHandoff({
  mockupHtml,
  hostedPreview,
  tasks,
  onToggleTask,
  busy,
  onPublish24h,
  onDownloadZip,
  onDownloadTarGz,
  onSaveCloud,
  onSyncMcp,
  onOpenGitHubExport,
}: StagePreviewHandoffProps) {
  const [selectedHarness, setSelectedHarness] = useState(MCP_HARNESSES[0].id);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handoffSnippet = buildAgentHandoffConfig(selectedHarness);

  const handleCopyPreviewUrl = async () => {
    if (!hostedPreview) return;
    const fullUrl =
      hostedPreview.previewUrl.startsWith('http') || typeof window === 'undefined'
        ? hostedPreview.previewUrl
        : `${window.location.origin}${hostedPreview.previewPath}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            Stage 05 · Live Sandbox &amp; Agent Handoff
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
            Bagikan preview 24 jam, ekspor pack, dan sinkronkan ke MCP
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !mockupHtml}
            onClick={() => void onPublish24h()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
          >
            <Globe className="h-3.5 w-3.5" />
            Publikasikan Preview 24 Jam
          </button>

          <button
            type="button"
            onClick={() => void onDownloadZip()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh ZIP
          </button>

          <button
            type="button"
            onClick={() => void onDownloadTarGz()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <Download className="h-3.5 w-3.5" />
            Tar.gz Preview
          </button>

          <button
            type="button"
            onClick={() => void onSaveCloud()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <CloudUpload className="h-3.5 w-3.5" />
            Simpan ke Cloud
          </button>

          <button
            type="button"
            onClick={() => void onSyncMcp()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3.5 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <PlugZap className="h-3.5 w-3.5 text-[#FF4400]" />
            Sinkron MCP
          </button>

          <button
            type="button"
            onClick={onOpenGitHubExport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c1b1b] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <FolderGit2 className="h-3.5 w-3.5" />
            Ekspor GitHub
          </button>
        </div>
      </div>

      {hostedPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#15803d]/30 bg-[#15803d]/10 px-4 py-3 text-xs">
          <div>
            <span className="font-bold text-[#15803d]">Preview 24h Aktif:</span>{' '}
            <span className="font-mono text-[#1c1b1b]">{hostedPreview.previewPath}</span>{' '}
            <span className="text-[#444748]">
              (kedaluwarsa {new Date(hostedPreview.expiresAt).toLocaleString('id-ID')})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPreviewUrl()}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#1c1b1b] border border-[#eae7e7]"
            >
              {copiedUrl ? (
                <Check className="h-3 w-3 text-[#15803d]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedUrl ? 'Tersalin' : 'Salin Link'}
            </button>
            <a
              href={hostedPreview.previewPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1c1b1b] px-2.5 py-1 text-xs font-semibold text-white"
            >
              Buka Tab
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      <SandboxFrame html={mockupHtml} hostedUrl={hostedPreview?.previewPath} />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Phased Checklist */}
        <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#1c1b1b]">
            Build Order Checklist
          </div>
          <div className="space-y-2">
            {tasks.map((task) => (
              <label
                key={task.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3 text-xs"
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => onToggleTask(task.id)}
                  className="mt-0.5 h-4 w-4 accent-[#FF4400]"
                />
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase text-[#FF4400]">
                    {task.phase}
                  </span>
                  <div
                    className={
                      task.done ? 'line-through text-[#6b6969]' : 'font-medium text-[#1c1b1b]'
                    }
                  >
                    {task.title}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* MCP Client Handoff */}
        <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1c1b1b]">
              Koneksi Agen Coding (/mcp)
            </span>
            <select
              value={selectedHarness}
              onChange={(e) => setSelectedHarness(e.target.value)}
              aria-label="Target coding agent"
              className="rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-2.5 py-1 text-xs font-semibold"
            >
              {MCP_HARNESSES.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-[#444748]">{handoffSnippet.instructions}</p>
          <pre className="max-h-56 overflow-auto rounded-xl bg-[#1c1b1b] p-3.5 font-mono text-[11px] text-stone-100">
            {handoffSnippet.snippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
