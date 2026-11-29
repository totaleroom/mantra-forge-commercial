import React, { useState, Suspense, lazy } from 'react';
import {
  FileCode,
  FileText,
  Check,
  Copy,
  Search,
  Sparkles,
  Wand2,
  AlertCircle,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';

const CodeEditor = lazy(() => import('../CodeEditor'));

export default function StudioCodeEditorView({
  files = [],
  onFilesChange,
  validation = null,
}) {
  const [activeFilePath, setActiveFilePath] = useState(files[0]?.path || '');
  const [filterQuery, setFilterQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [localFiles, setLocalFiles] = useState(files);

  // Chat-to-Patch state
  const [patchInstruction, setPatchInstruction] = useState('');
  const [patchLoading, setPatchLoading] = useState(false);
  const [patchFeedback, setPatchFeedback] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [prevFiles, setPrevFiles] = useState(files);

  if (files !== prevFiles) {
    setPrevFiles(files);
    setLocalFiles(files);
    if (files.length > 0 && !files.some((f) => f.path === activeFilePath)) {
      setActiveFilePath(files[0].path);
    }
  }

  const activeFile = localFiles.find((f) => f.path === activeFilePath) || localFiles[0] || null;

  if (localFiles.length === 0) {
    return (
      <div className="flex-1 h-full flex flex-col items-center justify-center p-8 text-center bg-surface">
        <FileCode className="w-9 h-9 text-primary mb-3" />
        <h3 className="text-sm font-bold text-on-background font-display-xl mb-1">
          Belum Ada Berkas Tersintesis
        </h3>
        <p className="text-xs text-secondary max-w-md leading-relaxed">
          Jalankan sintesis BYOK dari Tahap 2 atau tombol Sintesis untuk menghasilkan PRD, skema Prisma, OpenAPI 3.1, dan berkas handoff agen secara dinamis.
        </p>
      </div>
    );
  }

  const handleContentChange = (newContent) => {
    const updated = localFiles.map((f) =>
      f.path === activeFilePath ? { ...f, content: newContent } : f
    );
    setLocalFiles(updated);
    if (onFilesChange) onFilesChange(updated);
  };

  const handleCopyContent = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Execute Conversational Patch via POST /api/agentic/patch
  const handleExecutePatch = async (instructionToRun) => {
    const text = (instructionToRun || patchInstruction).trim();
    if (!text || patchLoading) return;

    setPatchLoading(true);
    setPatchFeedback(null);

    const userTurn = { role: 'user', text };
    setChatHistory((prev) => [...prev, userTurn]);
    setPatchInstruction('');

    try {
      const res = await fetch('/api/agentic/patch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: text,
          files: localFiles,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Patch execution failed');
      }

      setLocalFiles(data.updatedFiles);
      if (onFilesChange) onFilesChange(data.updatedFiles);

      const agentTurn = {
        role: 'agent',
        text: data.reply,
        patchesCount: data.patches?.length || 0,
      };
      setChatHistory((prev) => [...prev, agentTurn]);

      setPatchFeedback({
        type: 'success',
        message: data.reply,
        count: data.patches?.length || 0,
      });

      // If the currently viewed file was patched, keep focus; otherwise if prisma was touched, switch to it
      if (data.patches && data.patches.length > 0) {
        const touched = data.patches[0].path;
        if (data.updatedFiles.some((f) => f.path === touched)) {
          setActiveFilePath(touched);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setPatchFeedback({ type: 'error', message: msg });
      setChatHistory((prev) => [...prev, { role: 'agent', text: `Error: ${msg}`, isError: true }]);
    } finally {
      setPatchLoading(false);
    }
  };

  const filteredFiles = localFiles.filter((f) =>
    f.path.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <div className="flex h-full w-full bg-surface overflow-hidden select-none border-t border-museum-gray/40">
      {/* Left File Tree Sidebar */}
      <div className="w-56 shrink-0 border-r border-museum-gray bg-surface-container/20 flex flex-col overflow-hidden">
        {/* Search Input */}
        <div className="p-2 border-b border-museum-gray/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-secondary absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search files..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full bg-surface-container-lowest border border-museum-gray rounded-lg pl-8 pr-2 py-1 text-[11px] font-mono-code text-on-background outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* File List */}
        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          <div className="px-2 py-1 text-[10px] font-mono-code uppercase tracking-wider text-secondary font-bold flex items-center justify-between">
            <span>Project Files</span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-surface-container">
              {filteredFiles.length}
            </span>
          </div>

          {filteredFiles.map((f) => {
            const isActive = f.path === activeFilePath;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => setActiveFilePath(f.path)}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-mono-code text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary/10 text-primary font-bold border border-primary/20 shadow-2xs'
                    : 'text-secondary hover:text-on-background hover:bg-surface-container/50 border border-transparent'
                }`}
              >
                {f.type === 'markdown' ? (
                  <FileText className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                ) : (
                  <FileCode className="w-3.5 h-3.5 shrink-0 text-blue-500" />
                )}
                <span className="truncate">{f.path}</span>
                {(f.validationStatus || validation?.[f.key || f.path]?.status) && (
                  <span
                    className={`ml-auto text-[9px] font-mono-code uppercase px-1 rounded ${
                      (f.validationStatus || validation?.[f.key || f.path]?.status) === 'fail'
                        ? 'bg-red-100 text-red-700'
                        : (f.validationStatus || validation?.[f.key || f.path]?.status) === 'warn'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {f.validationStatus || validation?.[f.key || f.path]?.status}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Code Editor Panel */}
      <div className="flex-1 flex flex-col overflow-hidden bg-surface-container-lowest">
        {/* File Tab Header */}
        <div className="h-10 shrink-0 bg-surface-container/60 border-b border-museum-gray px-3 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-mono-code text-on-background font-semibold flex items-center gap-1.5 truncate">
              <FileCode className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{activeFile?.path}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyContent}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-body-md font-medium text-secondary hover:text-on-background bg-surface-container-lowest border border-museum-gray hover:bg-surface-container transition-colors cursor-pointer"
              title="Copy file content"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 overflow-hidden relative bg-surface-container-lowest">
          <Suspense
            fallback={
              <div className="p-4 text-xs font-mono-code text-secondary">
                Loading editor...
              </div>
            }
          >
            <CodeEditor
              content={activeFile?.content || ''}
              filename={activeFile?.path}
              onChange={handleContentChange}
              theme="light"
            />
          </Suspense>
        </div>

        {/* Bottom Multi-Turn Chat-to-Patch Dock */}
        <div className="shrink-0 border-t border-museum-gray bg-surface-container/50 p-2.5 space-y-2">
          {/* Quick preset chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] font-body-md">
            <span className="text-secondary font-semibold shrink-0 flex items-center gap-1">
              <Wand2 className="w-3 h-3 text-primary" />
              Patch Presets:
            </span>
            <button
              type="button"
              onClick={() => handleExecutePatch('Tambahkan model WebhookLog di schema.prisma dan route POST /api/webhooks')}
              className="px-2 py-0.5 rounded-md bg-surface-container-lowest hover:bg-surface-container text-on-background border border-museum-gray hover:border-primary/40 transition-colors shrink-0 cursor-pointer"
            >
              + Webhook Model & Route
            </button>
            <button
              type="button"
              onClick={() => handleExecutePatch('Tambahkan model AuditLog dengan timestamp dan actor di schema.prisma')}
              className="px-2 py-0.5 rounded-md bg-surface-container-lowest hover:bg-surface-container text-on-background border border-museum-gray hover:border-primary/40 transition-colors shrink-0 cursor-pointer"
            >
              + Prisma AuditLog
            </button>
            <button
              type="button"
              onClick={() => handleExecutePatch('Tambahkan file src/components/DashboardMetrics.jsx')}
              className="px-2 py-0.5 rounded-md bg-surface-container-lowest hover:bg-surface-container text-on-background border border-museum-gray hover:border-primary/40 transition-colors shrink-0 cursor-pointer"
            >
              + New Metrics Component
            </button>
          </div>

          {/* Feedback banner */}
          {patchFeedback && (
            <div
              className={`p-2 rounded-lg text-xs font-body-md flex items-center justify-between ${
                patchFeedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-1.5 truncate">
                {patchFeedback.type === 'success' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                )}
                <span className="truncate">{patchFeedback.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setPatchFeedback(null)}
                className="text-xs text-secondary hover:text-on-background px-1 cursor-pointer"
                aria-label="Tutup pesan"
              >
                ✕
              </button>
            </div>
          )}

          {/* Chat Turn History (Collapsible) */}
          {showHistory && (
            <div className="max-h-32 overflow-y-auto space-y-1.5 p-2 rounded-lg bg-surface-container-lowest border border-museum-gray text-xs font-body-md product-scroll">
              {chatHistory.map((msg, i) => (
                <div key={i} className="flex gap-2 leading-relaxed">
                  <span className={`font-semibold shrink-0 ${msg.role === 'user' ? 'text-primary' : 'text-emerald-700'}`}>
                    {msg.role === 'user' ? 'User:' : 'Agent:'}
                  </span>
                  <span className="text-on-background">{msg.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleExecutePatch();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <input
                type="text"
                value={patchInstruction}
                onChange={(e) => setPatchInstruction(e.target.value)}
                placeholder="Minta agent patch file (misal: 'Add WebhookLog model')..."
                className="w-full bg-surface-container-lowest border border-museum-gray focus:border-primary rounded-xl pl-3 pr-8 py-2 text-base sm:text-xs font-body-md text-on-background outline-none placeholder:text-secondary/60"
              />
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                aria-label="Toggle riwayat patch"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary hover:text-on-background p-0.5 cursor-pointer"
                title="Toggle Turn History"
              >
                {showHistory ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={patchLoading || !patchInstruction.trim()}
              className="min-h-[36px] px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-accent text-white text-xs font-body-md font-semibold transition-colors shadow-sm disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{patchLoading ? 'Patching...' : 'Patch'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
