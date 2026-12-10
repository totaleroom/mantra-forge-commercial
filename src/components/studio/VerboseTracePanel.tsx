import { Activity, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { VerboseTraceEvent } from '../../lib/studioTypes.js';

interface VerboseTracePanelProps {
  events: VerboseTraceEvent[];
  busyLabel: string | null;
}

const PHASE_BADGE: Record<VerboseTraceEvent['phase'], string> = {
  init: 'bg-[#f0eded] text-[#444748]',
  tool: 'bg-sky-50 text-sky-800',
  thinking: 'bg-amber-50 text-amber-800',
  loop: 'bg-purple-50 text-purple-800',
  validate: 'bg-emerald-50 text-emerald-800',
  done: 'bg-[#15803d]/10 text-[#15803d]',
  error: 'bg-[#b91c1c]/10 text-[#b91c1c]',
};

export function VerboseTracePanel({ events, busyLabel }: VerboseTracePanelProps) {
  const [expanded, setExpanded] = useState(false);

  if (events.length === 0 && !busyLabel) {
    return null;
  }

  return (
    <section
      aria-label="Jejak eksekusi Studio"
      className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] text-xs shadow-xs"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#fcf9f8] rounded-2xl"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Activity
            className={`h-4 w-4 shrink-0 ${busyLabel ? 'animate-pulse text-[#FF4400]' : 'text-[#444748]'}`}
          />
          <span className="font-semibold text-[#1c1b1b] truncate">
            {busyLabel || `Jejak Pipeline (${events.length} langkah)`}
          </span>
          {events.length > 0 && (
            <span className="hidden sm:inline truncate font-mono text-[11px] text-[#6b6969]">
              · Terakhir: {events[events.length - 1]?.title}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#444748] shrink-0">
          {expanded ? 'Tutup' : 'Detail'}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[#f0eded] max-h-64 overflow-y-auto divide-y divide-[#f6f3f2] px-4 py-2 product-scroll">
          {events.map((ev) => (
            <div key={ev.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      PHASE_BADGE[ev.phase] || PHASE_BADGE.init
                    }`}
                  >
                    {ev.phase}
                  </span>
                  <span className="font-semibold text-[#1c1b1b]">{ev.title}</span>
                  {ev.toolName && (
                    <span className="font-mono text-[10px] text-[#6b6969]">[{ev.toolName}]</span>
                  )}
                </div>
                {ev.detail && <p className="text-[11px] text-[#444748]">{ev.detail}</p>}
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-[#6b6969] shrink-0">
                {typeof ev.iteration === 'number' && <span>#{ev.iteration}</span>}
                {typeof ev.score === 'number' && (
                  <span className="font-semibold text-[#15803d]">{ev.score}/100</span>
                )}
                {typeof ev.durationMs === 'number' && <span>{ev.durationMs}ms</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
