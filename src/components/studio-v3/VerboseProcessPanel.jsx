import React, { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Brain,
  RefreshCw,
  ShieldCheck,
  Terminal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';

const PHASE_META = {
  init: { label: 'INIT', color: 'text-secondary', icon: Terminal },
  tool: { label: 'TOOL', color: 'text-sky-700', icon: Wrench },
  thinking: { label: 'THINK', color: 'text-primary', icon: Brain },
  loop: { label: 'LOOP', color: 'text-amber-700', icon: RefreshCw },
  validate: { label: 'AUDIT', color: 'text-emerald-700', icon: ShieldCheck },
  done: { label: 'DONE', color: 'text-emerald-700', icon: CheckCircle2 },
  error: { label: 'ERROR', color: 'text-red-700', icon: AlertTriangle },
};

function formatElapsed(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function VerboseProcessPanel({
  processState,
  onRetry,
  onDismissError,
  compactWhenIdle = true,
}) {
  const { status, actionLabel, startedAt, finishedAt, events = [], error } = processState || {};
  const [now, setNow] = useState(() => Date.now());
  const [collapsedForRun, setCollapsedForRun] = useState(0);
  const logContainerRef = useRef(null);

  const isRunning = status === 'running';
  const isError = status === 'error';
  const isDone = status === 'done';

  const runKey = startedAt || 1;
  const expanded = isError ? true : collapsedForRun !== runKey;
  const setExpanded = (updater) => {
    const next = typeof updater === 'function' ? updater(expanded) : Boolean(updater);
    setCollapsedForRun(next ? 0 : runKey);
  };

  // Tick elapsed timer smoothly while active
  useEffect(() => {
    if (!isRunning) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Auto-scroll verbose log feed to latest event
  useEffect(() => {
    const el = logContainerRef.current;
    if (el && expanded) {
      el.scrollTop = el.scrollHeight;
    }
  }, [events.length, expanded]);

  if (!status || status === 'idle') {
    if (compactWhenIdle && events.length === 0 && !error) return null;
  }

  const elapsedMs = isRunning
    ? Math.max(0, now - (startedAt || now))
    : Math.max(0, (finishedAt || startedAt || 0) - (startedAt || 0));

  const latest = events[events.length - 1] || null;
  const toolCount = events.filter((e) => e.phase === 'tool').length;
  const loopCount = events.filter((e) => e.phase === 'loop').length;

  return (
    <section
      role="status"
      aria-live="polite"
      data-testid="verbose-process-panel"
      className={`rounded-xl border transition-colors overflow-hidden ${
        isError
          ? 'bg-red-50/80 border-red-300'
          : isRunning
            ? 'bg-surface-container-lowest border-primary/45 shadow-xs'
            : 'bg-surface-container-lowest border-museum-gray'
      }`}
    >
      {/* Header Row */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface/70 border-b border-museum-gray/80">
        <div className="flex items-center gap-2.5 min-w-0">
          {isRunning ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
          ) : isError ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-on-background">
                {actionLabel || 'Proses Orkestrasi AI'}
              </span>
              <span
                className={`font-mono-code text-[10px] font-semibold uppercase tracking-wider ${
                  isError ? 'text-red-700' : isRunning ? 'text-primary' : 'text-emerald-700'
                }`}
              >
                {isRunning ? 'Sedang Berjalan' : isError ? 'Gagal' : 'Selesai'}
              </span>
            </div>
            {latest && (
              <p className="text-[11px] text-secondary truncate max-w-2xl mt-0.5">
                {latest.title} — {latest.detail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 font-mono-code text-[11px] text-secondary tabular-nums">
            <span>{formatElapsed(elapsedMs)}</span>
            <span>·</span>
            <span>{events.length} langkah</span>
            {toolCount > 0 && (
              <>
                <span>·</span>
                <span>{toolCount} tool</span>
              </>
            )}
            {loopCount > 0 && (
              <>
                <span>·</span>
                <span>{loopCount} loop</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-museum-gray bg-background hover:border-primary/50 text-[11px] font-medium text-on-background cursor-pointer"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{expanded ? 'Ringkas' : 'Detail Log'}</span>
          </button>
        </div>
      </div>

      {/* Inline Error Banner + Retry */}
      {isError && error && (
        <div className="px-4 py-3 bg-red-50 border-b border-red-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-red-900 leading-relaxed min-w-0 flex-1">
            <strong>Penyebab Error:</strong> {error}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Coba Lagi</span>
              </button>
            )}
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                className="px-2.5 py-1.5 rounded-lg border border-red-300 bg-white text-red-800 text-xs font-medium cursor-pointer"
              >
                Tutup
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Verbose Step Stream */}
      {expanded && events.length > 0 && (
        <div
          ref={logContainerRef}
          className="max-h-56 overflow-y-auto px-4 py-3 space-y-2 bg-background/60 font-mono-code text-[11px]"
        >
          {events.map((ev, idx) => {
            const meta = PHASE_META[ev.phase] || PHASE_META.init;
            const Icon = meta.icon;
            const timeStr = ev.ts ? new Date(ev.ts).toLocaleTimeString('id-ID', { hour12: false }) : '';
            const isLastRunning = isRunning && idx === events.length - 1;
            return (
              <div
                key={ev.id || idx}
                className={`flex items-start gap-2.5 px-2.5 py-2 rounded-lg border ${
                  ev.phase === 'error'
                    ? 'bg-red-50/70 border-red-200'
                    : isLastRunning
                      ? 'bg-primary/5 border-primary/25'
                      : 'bg-surface-container-lowest border-museum-gray/70'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${meta.color}`} />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[10px] text-secondary tabular-nums">{timeStr}</span>
                    <span className={`font-bold uppercase tracking-wider text-[10px] ${meta.color}`}>
                      [{meta.label}]
                    </span>
                    <span className="font-sans text-xs font-semibold text-on-background">
                      {ev.title}
                    </span>
                    {ev.toolName && (
                      <span className="text-[10px] text-sky-800 bg-sky-50 border border-sky-200 rounded px-1.5 py-0.2">
                        {ev.toolName}
                      </span>
                    )}
                    {typeof ev.score === 'number' && (
                      <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.2 tabular-nums">
                        Skor {ev.score}/100
                      </span>
                    )}
                    {typeof ev.durationMs === 'number' && ev.durationMs > 0 && (
                      <span className="text-[10px] text-secondary tabular-nums">
                        {(ev.durationMs / 1000).toFixed(1)}s
                      </span>
                    )}
                  </div>
                  {ev.detail && (
                    <p className="font-sans text-[11px] text-secondary leading-relaxed">
                      {ev.detail}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          {isRunning && (
            <div className="flex items-center gap-2 text-[11px] text-primary px-2 py-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Menunggu langkah berikutnya dari orkestrator server (koneksi tetap hidup)...</span>
            </div>
          )}
          {isDone && (
            <div className="text-[10px] text-secondary px-2 pt-0.5">
              Seluruh jejak proses tersimpan untuk audit alur kerja Anda.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
