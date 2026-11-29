import React, { useState } from 'react';
import {
  Workflow,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  Code2,
  Monitor,
  Columns,
  Download,
  RefreshCw,
} from 'lucide-react';
import ArchitectureGraphView from './ArchitectureGraphView';
import SandboxFrame from './SandboxFrame';
import StudioCodeEditorView from './StudioCodeEditorView';

const SUB_TABS = [
  { id: 'split', label: 'Split View', icon: Columns },
  { id: 'sandbox', label: 'Sandbox', icon: Monitor },
  { id: 'dag', label: 'DAG Architecture', icon: Workflow },
  { id: 'code', label: 'Code', icon: Code2 },
];

export default function Step3InstaBoxView({
  blueprint,
  mockupHtml = '',
  previewUrl,
  sandboxId,
  healthStatus,
  executionLogs = [],
  studioFiles = [],
  onStudioFilesChange,
  projectTitle = '',
  isBuilding = false,
  onBuildTrigger,
  onRestartSandbox,
  onBackToSocratic,
  onProceedToTasks,
  onExportGithub,
  onExportZip,
  onOpenUniversalHandoff,
  prompt = '',
  detectedArchetype = '',
  validation = null,
  validationSummary = null,
  completeness = null,
  errorMessage = null,
  onRetrySynthesize,
}) {
  const [activeSubTab, setActiveSubTab] = useState('split'); // 'split' | 'sandbox' | 'dag' | 'code'

  const nodeCount = blueprint?.floorplan?.nodes?.length ?? 0;
  const edgeCount = blueprint?.floorplan?.edges?.length ?? 0;

  return (
    <div className="flex-1 w-full h-full flex flex-col overflow-hidden">
      {/* Human Checkpoint Gate Banner */}
      <div className="shrink-0 bg-surface-container border-b border-museum-gray px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-body-md font-bold text-on-background">
                Tahap 3 • Dokumentasi, Blueprint &amp; Sandbox
              </span>
              {completeness && (
                <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                  Kelengkapan {completeness.score}%
                </span>
              )}
              {validationSummary && (
                <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-surface-container-lowest border border-museum-gray text-on-background font-semibold">
                  Validasi {validationSummary.passed}/{validationSummary.total}
                </span>
              )}
            </div>
            <p className="text-xs font-body-md text-secondary mt-0.5">
              {studioFiles.length > 0
                ? `${studioFiles.length} berkas tersintesis untuk ${projectTitle || 'proyek aktif'}.`
                : 'Tinjau arsitektur, jalankan sintesis BYOK, atau uji sandbox.'}
            </p>
          </div>
        </div>

        {/* View Mode Controls & Primary Action */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Sub tabs — single row horizontal scroll, available on both mobile and desktop */}
          <div
            role="tablist"
            aria-label="Tampilan Tahap 3"
            className="flex items-center gap-1 bg-surface-container-lowest border border-museum-gray p-1 rounded-xl text-xs font-body-md overflow-x-auto max-w-full"
          >
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 font-medium ${
                    isSelected
                      ? 'bg-primary/10 text-primary border-b-2 border-primary'
                      : 'text-secondary hover:text-on-background'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onBackToSocratic}
            className="flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-medium border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background hover:bg-surface-container cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Socratic</span>
          </button>

          {(studioFiles.length > 0 || Boolean(mockupHtml)) && onExportZip && (
            <button
              type="button"
              onClick={onExportZip}
              className="flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-body-md font-semibold border border-museum-gray bg-surface-container-lowest text-on-background hover:border-primary/40 cursor-pointer transition-colors"
              title="Download seluruh berkas dokumentasi dan Live Mockup (ZIP)"
            >
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>Download ZIP</span>
            </button>
          )}

          <button
            type="button"
            onClick={onProceedToTasks}
            className="flex items-center gap-2 min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-body-md font-semibold bg-primary text-white hover:bg-primary-accent transition-colors cursor-pointer shadow-sm"
          >
            <span>Lanjut ke Tasks & Handoff</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {errorMessage && !isBuilding && (
        <div className="shrink-0 mx-4 mt-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-body-md flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            <span>Sintesis gagal: {errorMessage}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToSocratic}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-800 font-semibold cursor-pointer"
            >
              Kembali ke PRD
            </button>
            {onRetrySynthesize && (
              <button
                type="button"
                onClick={onRetrySynthesize}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Coba Sintesis Ulang</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Body */}
      {isBuilding ? (
        <div className="flex-1 flex items-center justify-center p-6 bg-background">
          <div className="max-w-md w-full rounded-2xl border border-museum-gray bg-surface-container-lowest p-6 text-center space-y-3 shadow-sm">
            <div className="mx-auto w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <h3 className="text-sm font-bold text-on-background font-display-xl">
              Mensintesis Arsitektur, Living Docs &amp; Live Mockup
            </h3>
            <p className="text-xs text-secondary leading-relaxed">
              Model BYOK sedang menyusun Project IR, skema Prisma, OpenAPI 3.1, dokumen handoff IDE, dan prototipe interaktif.
            </p>
          </div>
        </div>
      ) : activeSubTab === 'code' ? (
        <div role="tabpanel" className="flex-1 w-full overflow-hidden">
          <StudioCodeEditorView files={studioFiles} onFilesChange={onStudioFilesChange} validation={validation} />
        </div>
      ) : (
        <div role="tabpanel" className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Interactive DAG Architecture View */}
          {(activeSubTab === 'split' || activeSubTab === 'dag') && (
            <div
              className={`h-full border-r border-museum-gray bg-surface flex flex-col overflow-hidden ${
                activeSubTab === 'split' ? 'lg:col-span-5' : 'lg:col-span-12'
              }`}
            >
              <div className="shrink-0 px-4 py-2 bg-surface-container-lowest border-b border-museum-gray flex items-center justify-between text-xs font-body-md">
                <span className="font-semibold text-on-background flex items-center gap-1.5">
                  <Workflow className="w-3.5 h-3.5 text-primary" />
                  <span>Interactive Runtime DAG</span>
                </span>
                <span className="text-[11px] font-mono-code tabular-nums text-secondary">
                  {nodeCount} Nodes • {edgeCount} Data Edges
                </span>
              </div>
              <div className="flex-1 overflow-hidden relative">
                <ArchitectureGraphView
                  floorplan={blueprint?.floorplan}
                  contract={blueprint?.contract}
                  isLoading={isBuilding}
                />
              </div>
            </div>
          )}

          {/* Right: Live InstaBox Sandbox Frame */}
          {(activeSubTab === 'split' || activeSubTab === 'sandbox') && (
            <div
              className={`h-full bg-surface-container-lowest flex flex-col overflow-hidden ${
                activeSubTab === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <SandboxFrame
                mockupHtml={mockupHtml}
                blueprint={blueprint}
                previewUrl={previewUrl}
                sandboxId={sandboxId}
                healthStatus={healthStatus}
                logs={executionLogs}
                onReset={onRestartSandbox}
                onBuildTrigger={onBuildTrigger}
                isBuilding={isBuilding}
                projectName={projectTitle}
                detectedArchetype={detectedArchetype}
                prompt={prompt}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
