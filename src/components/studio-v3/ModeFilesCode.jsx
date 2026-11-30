import React, { useState, useMemo } from 'react';
import {
  Search,
  FileCode2,
  FileText,
  Database,
  Copy,
  Check,
  Wand2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Download,
} from 'lucide-react';
import CodeEditor from '../CodeEditor';
import VerboseProcessPanel from './VerboseProcessPanel';

const FILE_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'agent-rules', label: 'Agent Rules' },
  { id: 'spec-design', label: 'Specs & Design' },
  { id: 'architecture-schema', label: 'Schema & API' },
  { id: 'starter-code', label: 'Starter Code' },
  { id: 'preview', label: 'Preview' },
];

function fileIcon(path) {
  if (path.endsWith('.prisma')) return Database;
  if (path.endsWith('.md') || path.endsWith('.mdc') || path.startsWith('.')) return FileText;
  return FileCode2;
}

export default function ModeFilesCode({
  state,
  activeFilePath,
  onSelectFile,
  onUpdateFile,
  onApplyPatch,
  busyAction,
  processState,
  onRetryAction,
  onDismissError,
  hasByok,
  onExportZip,
  onNextStage,
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [copied, setCopied] = useState(false);
  const [patchPrompt, setPatchPrompt] = useState('');

  const files = useMemo(() => state.files || [], [state.files]);
  const isPatching = busyAction === 'patch';

  const categoryCounts = useMemo(() => {
    const counts = { all: files.length };
    for (const f of files) {
      const cat = f.category || 'starter-code';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files.filter((f) => {
      if (category !== 'all' && (f.category || 'starter-code') !== category) return false;
      if (!q) return true;
      return f.path.toLowerCase().includes(q) || (f.category || '').toLowerCase().includes(q);
    });
  }, [files, category, search]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === activeFilePath) || filteredFiles[0] || files[0] || null,
    [files, filteredFiles, activeFilePath],
  );

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content || '');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handlePatchSubmit = async (e) => {
    e.preventDefault();
    if (!patchPrompt.trim() || isPatching) return;
    await onApplyPatch(patchPrompt);
    setPatchPrompt('');
  };

  const completenessScore = state.completeness?.score ?? state.validation?.score ?? 100;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 lg:px-8 py-5 flex-1 min-h-0 flex flex-col gap-4">
      <VerboseProcessPanel
        processState={processState}
        onRetry={onRetryAction}
        onDismissError={onDismissError}
      />

      {/* Top Category Filter Bar & Bundle Summary */}
      <div className="bg-surface-container-lowest border border-museum-gray rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto">
          {FILE_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-on-background text-white font-semibold'
                    : 'text-secondary hover:text-on-background hover:bg-surface-container'
                }`}
              >
                {cat.label}{' '}
                <span className="font-mono-code text-[11px] tabular-nums opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-mono-code tabular-nums text-secondary">
            {files.length} file · Kelengkapan {completenessScore}% · Preview {Math.ceil((state.previewGzipBytes || 0) / 1024)} KB
          </span>
          <button
            type="button"
            onClick={onExportZip}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-xs font-semibold text-on-background cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span>Unduh ZIP</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-[560px]">
        {/* Left 3 cols: File Explorer + Completeness Checklist */}
        <aside className="lg:col-span-3 flex flex-col gap-3">
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-3 flex flex-col gap-2.5 max-h-[420px]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-secondary absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari file bundle..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-museum-gray bg-background text-xs text-on-background outline-none focus:border-primary"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1">
              {filteredFiles.map((file) => {
                const Icon = fileIcon(file.path);
                const selected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => onSelectFile(file.path)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-primary/10 text-primary font-semibold border border-primary/25'
                        : 'text-on-background hover:bg-surface-container border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono-code truncate">{file.path}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Completeness Checklist */}
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
                Handoff Readiness
              </span>
              <span className="text-lg font-bold font-mono-code tabular-nums text-primary">
                {completenessScore}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${completenessScore}%` }}
              />
            </div>
            <ul className="space-y-1 pt-1">
              {(state.completeness?.checks || state.validation?.checks || []).slice(0, 6).map((c) => {
                const ok = Boolean(c.ready ?? c.passed);
                return (
                  <li key={c.id} className="flex items-center gap-1.5 text-[11px] text-secondary">
                    {ok ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                    )}
                    <span className="truncate">{c.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Center 6 cols: CodeMirror 6 Editor */}
        <section className="lg:col-span-6 bg-surface-container-lowest border border-museum-gray rounded-xl flex flex-col overflow-hidden min-h-[480px]">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-museum-gray bg-surface">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono-code text-xs font-semibold text-on-background truncate">
                {activeFile?.path || 'Pilih file'}
              </span>
              <span className="text-[11px] font-mono-code text-secondary tabular-nums whitespace-nowrap">
                · {activeFile?.content?.length?.toLocaleString('id-ID') || 0} chars
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-museum-gray bg-surface-container-lowest hover:border-primary text-xs font-medium text-on-background cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-[420px]">
            {activeFile && (
              <CodeEditor
                content={activeFile.content}
                filename={activeFile.path}
                theme="light"
                onChange={(val) => onUpdateFile(activeFile.path, val)}
              />
            )}
          </div>
        </section>

        {/* Right 3 cols: Contextual BYOK AI Patch Assistant */}
        <aside className="lg:col-span-3 flex flex-col gap-3">
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 flex flex-col gap-3 flex-1">
            <div className="flex items-center gap-2 pb-2 border-b border-museum-gray">
              <Wand2 className="w-4 h-4 text-primary" />
              <h2 className="font-display-xl text-sm font-bold text-on-background">
                AI Patch Kontekstual
              </h2>
            </div>

            <p className="text-xs text-secondary leading-relaxed">
              Revisi lintas file langsung pada bundle menggunakan BYOK AI aktif.
            </p>

            <form onSubmit={handlePatchSubmit} className="space-y-2.5">
              <textarea
                rows={4}
                value={patchPrompt}
                onChange={(e) => setPatchPrompt(e.target.value)}
                placeholder="Contoh: Tambahkan aturan validasi input, rate-limit, atau alur approval baru pada ARCHITECTURE.md dan API_CONTRACT.md..."
                className="w-full px-3 py-2 rounded-lg border border-museum-gray bg-background text-xs text-on-background outline-none focus:border-primary resize-none"
              />
              <button
                type="submit"
                disabled={isPatching || !patchPrompt.trim() || !hasByok}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-on-background hover:bg-on-background/90 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
              >
                {isPatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-primary" />}
                <span>{isPatching ? 'Menerapkan Patch...' : 'Terapkan Patch BYOK'}</span>
              </button>
            </form>

            <div className="pt-3 border-t border-museum-gray space-y-1.5">
              <div className="text-[10px] font-mono-code uppercase tracking-wider text-secondary">
                Saran Patch Cepat
              </div>
              {[
                'Tambahkan aturan isolasi tenant & RBAC ketat pada AGENTS.md',
                'Tambahkan checklist uji edge-case dan pemulihan error di TESTING_PLAN.md',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPatchPrompt(suggestion)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary/40 text-[11px] text-secondary hover:text-on-background transition-colors cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <div className="mt-auto pt-3 border-t border-museum-gray">
              <button
                type="button"
                onClick={onNextStage}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Lanjut ke Preview &amp; InstaBox</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
