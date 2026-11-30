import React, { useState, useMemo } from 'react';
import { ArrowRight, CheckCircle2, FileCode2, Layers, MonitorPlay } from 'lucide-react';
import { DEMO_SCENARIOS, generateDemoProject } from '../../lib/studioV3Engine';

const TABS = [
  { id: 'idea', label: 'Ide & Stack', icon: Layers },
  { id: 'files', label: 'Context Pack', icon: FileCode2 },
  { id: 'preview', label: 'Live Preview', icon: MonitorPlay },
];

export default function LandingHeroDemo({ onLaunchScenario }) {
  const [scenarioId, setScenarioId] = useState(DEMO_SCENARIOS[0].id);
  const [activeTab, setActiveTab] = useState('idea');
  const [selectedFile, setSelectedFile] = useState('CLAUDE.md');

  const project = useMemo(() => generateDemoProject({ scenarioId }), [scenarioId]);
  const activeFileObj = useMemo(
    () => project.files.find((f) => f.path === selectedFile) || project.files[0],
    [project.files, selectedFile]
  );

  return (
    <div className="w-full rounded-2xl border border-museum-gray bg-surface-container-lowest overflow-hidden flex flex-col">
      {/* Top Scenario Switcher Bar */}
      <div className="px-4 py-3 border-b border-museum-gray bg-surface flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {DEMO_SCENARIOS.map((sc) => {
            const active = sc.id === scenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setScenarioId(sc.id);
                  setSelectedFile('CLAUDE.md');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-on-background text-white font-semibold'
                    : 'text-secondary hover:text-on-background bg-surface-container'
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>

        <span className="font-mono-code text-[11px] text-secondary tabular-nums">
          Skor {project.validation.score}/100 · {project.files.length} file
        </span>
      </div>

      {/* Mode Tabs */}
      <div className="px-4 pt-3 border-b border-museum-gray flex items-center gap-4 bg-surface-container-lowest">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`pb-2.5 inline-flex items-center gap-1.5 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-primary text-on-background font-semibold'
                  : 'border-transparent text-secondary hover:text-on-background'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-primary' : 'text-secondary'}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Viewport */}
      <div className="p-4 h-[380px] overflow-y-auto bg-background">
        {activeTab === 'idea' && (
          <div className="space-y-4">
            <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 space-y-1.5">
              <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
                {project.projectName} · {project.archetype}
              </div>
              <p className="text-xs text-on-background leading-relaxed m-0">
                {project.idea}
              </p>
            </div>

            <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-4 space-y-2.5">
              <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
                Stack Rekomendasi (AI Pick)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {Object.entries(project.stack).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-background border border-museum-gray">
                    <span className="font-mono-code text-[10px] uppercase text-secondary">{k}</span>
                    <span className="font-medium text-on-background truncate">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-secondary px-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {project.contract.entities.length} entitas Prisma · {project.contract.endpoints.length} endpoint API tervalidasi
              </span>
            </div>
          </div>
        )}

        {activeTab === 'files' && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 h-full">
            <div className="sm:col-span-5 space-y-1">
              {project.files.map((f) => {
                const active = activeFileObj?.path === f.path;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setSelectedFile(f.path)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg font-mono-code text-[11px] transition-colors cursor-pointer truncate ${
                      active
                        ? 'bg-primary/10 text-primary font-semibold border border-primary/25'
                        : 'bg-surface-container-lowest text-on-background border border-museum-gray hover:border-primary/40'
                    }`}
                  >
                    {f.path}
                  </button>
                );
              })}
            </div>
            <div className="sm:col-span-7 bg-surface-container-lowest border border-museum-gray rounded-xl p-3 overflow-auto">
              <div className="font-mono-code text-[10px] text-secondary pb-2 mb-2 border-b border-museum-gray">
                {activeFileObj?.path}
              </div>
              <pre className="font-mono-code text-[11px] text-on-background whitespace-pre-wrap leading-relaxed m-0">
                {(activeFileObj?.content || '').slice(0, 650)}
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'preview' && (
          <div className="w-full h-full rounded-xl border border-museum-gray overflow-hidden bg-white">
            <iframe
              title={`Preview ${project.projectName}`}
              srcDoc={project.mockupHtml}
              sandbox="allow-scripts allow-forms"
              className="w-full h-full border-0"
            />
          </div>
        )}
      </div>

      {/* Footer CTA into Studio V3 Demo Mode */}
      <div className="px-4 py-3 border-t border-museum-gray bg-surface flex items-center justify-between gap-3">
        <span className="text-[11px] text-secondary">
          Tanpa login · Tanpa API key untuk Demo Mode
        </span>
        <button
          type="button"
          onClick={() => onLaunchScenario?.(scenarioId)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Coba Skenario Ini di Studio</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
