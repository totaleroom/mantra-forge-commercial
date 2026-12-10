import { Tabs } from '@base-ui/react/tabs';
import { ArrowRight, Check, Copy, FileCode2, Network, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BundleFile, FloorplanGraph, QualityReport } from '../../lib/studioTypes.js';
import { ArchitectureGraph } from './ArchitectureGraph.js';
import { CodeEditor } from './CodeEditor.js';

interface StageBundleProps {
  files: BundleFile[];
  activeFilePath: string;
  onSelectFile: (path: string) => void;
  onUpdateFile: (path: string, content: string) => void;
  floorplan: FloorplanGraph | null;
  qualityReport: QualityReport | null;
  busy: boolean;
  onApplyPatch: (instruction: string) => Promise<void>;
  onProceedPreview: () => void;
}

export function StageBundle({
  files,
  activeFilePath,
  onSelectFile,
  onUpdateFile,
  floorplan,
  qualityReport,
  busy,
  onApplyPatch,
  onProceedPreview,
}: StageBundleProps) {
  const [patchInput, setPatchInput] = useState('');
  const [copied, setCopied] = useState(false);

  const activeFile = useMemo(
    () => files.find((f) => f.path === activeFilePath) || files[0] || null,
    [activeFilePath, files]
  );

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patchInput.trim() || busy) return;
    const text = patchInput.trim();
    setPatchInput('');
    await onApplyPatch(text);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            Stage 04 · Cross-Builder Context Pack ({files.length} Berkas)
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
            Inspeksi kode, skema Drizzle, dan patch cepat
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {qualityReport && (
            <span className="rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-1.5 font-mono text-xs font-semibold text-[#15803d]">
              Quality {qualityReport.score}/100
            </span>
          )}
          <button
            type="button"
            onClick={onProceedPreview}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511]"
          >
            Preview &amp; Handoff
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <Tabs.Root
        defaultValue="files"
        className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#f0eded] pb-3">
          <Tabs.List className="inline-flex rounded-xl bg-[#f6f3f2] p-1">
            <Tabs.Tab
              value="files"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              File Bundle &amp; Editor
            </Tabs.Tab>
            <Tabs.Tab
              value="graph"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Network className="h-3.5 w-3.5" />
              Architecture Graph
            </Tabs.Tab>
          </Tabs.List>

          {activeFile && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] px-3 py-1.5 text-xs font-medium text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[#15803d]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Disalin' : `Salin ${activeFile.name}`}
            </button>
          )}
        </div>

        <Tabs.Panel value="files" className="grid gap-4 lg:grid-cols-12">
          <aside className="lg:col-span-4 max-h-[480px] overflow-y-auto rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-2 space-y-1 product-scroll">
            {files.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectFile(file.path)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'bg-[#1c1b1b] font-semibold text-white'
                      : 'text-[#1c1b1b] hover:bg-[#f0eded]'
                  }`}
                >
                  <span className="truncate font-mono">{file.path}</span>
                  <span
                    className={`ml-2 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      selected ? 'bg-white/15 text-white' : 'bg-[#eae7e7] text-[#444748]'
                    }`}
                  >
                    {file.category}
                  </span>
                </button>
              );
            })}
          </aside>

          <div className="lg:col-span-8">
            {activeFile ? (
              <CodeEditor
                filePath={activeFile.path}
                value={activeFile.content}
                onChange={(next) => onUpdateFile(activeFile.path, next)}
              />
            ) : (
              <div className="flex h-[480px] items-center justify-center rounded-xl border border-dashed border-[#eae7e7] text-xs text-[#6b6969]">
                Belum ada file di bundle.
              </div>
            )}
          </div>
        </Tabs.Panel>

        <Tabs.Panel value="graph">
          <ArchitectureGraph floorplan={floorplan} />
        </Tabs.Panel>
      </Tabs.Root>

      {/* Surgical Patch Prompt */}
      <form
        onSubmit={handlePatchSubmit}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-3"
      >
        <input
          type="text"
          value={patchInput}
          onChange={(e) => setPatchInput(e.target.value)}
          placeholder="Instruksi patch (contoh: Tambahkan tabel AuditLog di Drizzle schema atau ubah tema aksen emerald)"
          className="min-w-[240px] flex-1 rounded-xl border border-[#eae7e7] bg-[#fcf9f8] px-3.5 py-2 text-xs text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !patchInput.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1c1b1b] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          Terapkan Patch
        </button>
      </form>
    </div>
  );
}
