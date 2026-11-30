import React, { useState } from 'react';
import {
  FileText,
  Network,
  Layers,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Loader2,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import ArchitectureGraphView from '../studio/ArchitectureGraphView';
import MarkdownContent from '../Documentation/MarkdownContent';
import VerboseProcessPanel from './VerboseProcessPanel';

const STACK_LAYERS = [
  { key: 'frontend', label: 'Frontend / UI' },
  { key: 'backend', label: 'Backend API' },
  { key: 'database', label: 'Database & ORM' },
  { key: 'auth', label: 'Auth & Security' },
  { key: 'mobile', label: 'Mobile / Cross-Platform' },
  { key: 'deploy', label: 'Deployment Target' },
];

export default function ModeSpecBlueprint({
  state,
  busyAction,
  processState,
  onRetryAction,
  onDismissError,
  onUpdateStackLayer,
  onUpdatePrd,
  onSynthesizeBundle,
  onBackToGrill,
}) {
  const [subTab, setSubTab] = useState('spec'); // 'spec' | 'blueprint'
  const [editingPrd, setEditingPrd] = useState(false);

  const isBuilding = busyAction === 'bundle';
  const rationale = state.stackRationale || {};
  const rationaleByLayer = rationale.rationaleByLayer || {};
  const keyRisks = Array.isArray(rationale.keyRisksMitigated) ? rationale.keyRisksMitigated : [];
  const qr = state.qualityReport || null;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 lg:px-8 py-5 flex flex-col gap-4 flex-1 min-h-0">
      {/* Sub-mode switcher & Primary Build CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest border border-museum-gray rounded-xl px-4 py-3">
        <div className="flex items-center gap-1 bg-surface-container p-1 rounded-lg border border-museum-gray">
          <button
            type="button"
            onClick={() => setSubTab('spec')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'spec'
                ? 'bg-surface-container-lowest text-on-background border border-museum-gray font-semibold'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>AI Pick Stack &amp; PRD</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('blueprint')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              subTab === 'blueprint'
                ? 'bg-surface-container-lowest text-on-background border border-museum-gray font-semibold'
                : 'text-secondary hover:text-on-background'
            }`}
          >
            <Network className="w-3.5 h-3.5 text-primary" />
            <span>Architecture Graph</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToGrill}
            className="px-3 py-2 rounded-lg border border-museum-gray bg-background hover:border-secondary text-xs font-medium text-on-background cursor-pointer whitespace-nowrap"
          >
            Tinjau Grill Me
          </button>

          <button
            type="button"
            onClick={onSynthesizeBundle}
            disabled={isBuilding}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isBuilding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>
              {isBuilding
                ? 'Menyintesis 15+ File & Preview...'
                : 'Bangun Full Agent Bundle (15+ File)'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Verbose Execution Console */}
      <VerboseProcessPanel
        processState={processState}
        onRetry={onRetryAction}
        onDismissError={onDismissError}
      />

      {subTab === 'spec' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 min-h-0">
          {/* Left 5 cols: Quality Audit + AI Stack Recommendation + Rationale + Mitigated Risks */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {qr && (
              <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-3.5 h-3.5 text-primary" />
                    <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-on-background">
                      Audit Orkestrasi (Tool + Thinking + Loop)
                    </span>
                  </div>
                  <span className="font-mono-code text-[11px] text-emerald-700 font-semibold tabular-nums">
                    Stack {qr.stackScore}/100 · PRD {qr.prdScore}/100
                  </span>
                </div>
                <div className="text-[11px] text-secondary flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-code">
                  <span>Stack Loop: {qr.stackIterations}x</span>
                  <span>·</span>
                  <span>PRD Loop: {qr.prdIterations}x</span>
                  {Array.isArray(qr.toolsUsed) && qr.toolsUsed.length > 0 && (
                    <>
                      <span>·</span>
                      <span>Tools: {qr.toolsUsed.join(', ')}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-museum-gray">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <h2 className="font-display-xl text-sm font-bold text-on-background">
                    Rekomendasi Stack AI &amp; Rasional
                  </h2>
                </div>
                {rationale.model && (
                  <span className="font-mono-code text-[11px] text-secondary truncate max-w-[140px]">
                    {rationale.model}
                  </span>
                )}
              </div>

              {rationale.tradeOffSummary && (
                <p className="text-xs text-on-background leading-relaxed bg-background border border-museum-gray rounded-lg p-3">
                  {rationale.tradeOffSummary}
                </p>
              )}

              <div className="space-y-3">
                {STACK_LAYERS.map((layer) => (
                  <div key={layer.key} className="space-y-1">
                    <label
                      htmlFor={`stack-edit-${layer.key}`}
                      className="block text-[11px] font-mono-code uppercase tracking-wider text-secondary"
                    >
                      {layer.label}
                    </label>
                    <input
                      id={`stack-edit-${layer.key}`}
                      type="text"
                      value={state.stack?.[layer.key] || ''}
                      onChange={(e) => onUpdateStackLayer(layer.key, e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-museum-gray bg-background text-xs font-semibold text-on-background outline-none focus:border-primary"
                    />
                    {rationaleByLayer[layer.key] && (
                      <p className="text-[11px] text-secondary leading-snug">
                        {rationaleByLayer[layer.key]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {keyRisks.length > 0 && (
              <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider font-mono-code text-on-background">
                    Risiko Grill-Me yang Termitigasi
                  </h3>
                </div>
                <ul className="space-y-1.5">
                  {keyRisks.map((risk, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-secondary leading-snug">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right 7 cols: PRD.md Viewer / Editor */}
          <div className="lg:col-span-7 bg-surface-container-lowest border border-museum-gray rounded-xl flex flex-col overflow-hidden min-h-[520px]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-museum-gray bg-surface">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <span className="font-mono-code text-xs font-semibold text-on-background">PRD.md</span>
                <span className="text-[11px] font-mono-code text-secondary">
                  · Selaras dengan Stack Terpilih &amp; Keputusan Grill Me
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingPrd((v) => !v)}
                className="px-2.5 py-1 rounded-md border border-museum-gray bg-surface-container-lowest hover:border-primary text-xs font-medium text-on-background cursor-pointer"
              >
                {editingPrd ? 'Lihat Pratinjau' : 'Edit Markdown'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {editingPrd ? (
                <textarea
                  value={state.prdMarkdown}
                  onChange={(e) => onUpdatePrd(e.target.value)}
                  className="w-full h-full min-h-[440px] font-mono-code text-xs text-on-background bg-background border border-museum-gray rounded-lg p-3 outline-none focus:border-primary resize-none"
                />
              ) : (
                <MarkdownContent content={state.prdMarkdown || '_PRD belum tersedia._'} />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-museum-gray rounded-xl overflow-hidden h-[580px]">
          <ArchitectureGraphView
            floorplan={state.floorplan}
            contract={state.contract}
          />
        </div>
      )}
    </div>
  );
}
