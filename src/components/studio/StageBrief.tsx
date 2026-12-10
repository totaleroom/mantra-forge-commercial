import { ArrowRight, Layers, Sparkles, Wand2 } from 'lucide-react';
import { BRIEF_PRESETS } from '../../data/briefPresets.js';
import { DEMO_SCENARIOS } from '../../lib/studioV3Engine.js';

interface StageBriefProps {
  scenarioId: string;
  onSelectScenario: (id: string) => void;
  projectName: string;
  onChangeProjectName: (v: string) => void;
  idea: string;
  onChangeIdea: (v: string) => void;
  mode: 'app' | 'agent';
  onChangeMode: (m: 'app' | 'agent') => void;
  busy: boolean;
  onRunGrill: () => void;
  onQuickGenerateDemo: () => void;
}

export function StageBrief({
  scenarioId,
  onSelectScenario,
  projectName,
  onChangeProjectName,
  idea,
  onChangeIdea,
  mode,
  onChangeMode,
  busy,
  onRunGrill,
  onQuickGenerateDemo,
}: StageBriefProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#FF4400]">
            Stage 01 · Product Brief
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1c1b1b]">
            Deskripsikan produk atau agen AI yang ingin dibangun
          </h1>
          <p className="mt-1 text-sm text-[#444748]">
            Mulai langsung dengan Mode Demo tanpa API key, atau aktifkan kunci BYOK Anda untuk
            sintesis LLM kustom.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[#eae7e7] bg-[#ffffff] p-1">
          {(['app', 'agent'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMode(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                mode === m ? 'bg-[#1c1b1b] text-white' : 'text-[#444748] hover:bg-[#f0eded]'
              }`}
            >
              {m === 'app' ? 'Full-Stack App' : 'Autonomous Agent'}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Scenario Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#444748]">Skenario Instan:</span>
        {DEMO_SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => onSelectScenario(sc.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              scenarioId === sc.id
                ? 'border-[#1c1b1b] bg-[#1c1b1b] text-white'
                : 'border-[#eae7e7] bg-[#ffffff] text-[#444748] hover:border-[#1c1b1b]'
            }`}
          >
            {sc.label}
          </button>
        ))}
        {BRIEF_PRESETS.slice(0, 3).map((bp) => (
          <button
            key={bp.id}
            type="button"
            onClick={() => {
              onChangeProjectName(bp.projectName);
              onChangeIdea(bp.brief);
            }}
            className="rounded-lg border border-dashed border-[#cac4d0] bg-[#fcf9f8] px-3 py-1.5 text-xs font-medium text-[#444748] hover:border-[#1c1b1b] hover:text-[#1c1b1b]"
          >
            + {bp.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5 shadow-xs space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="studio-project-name"
              className="block text-xs font-semibold text-[#1c1b1b]"
            >
              Nama Proyek
            </label>
            <input
              id="studio-project-name"
              type="text"
              value={projectName}
              onChange={(e) => onChangeProjectName(e.target.value)}
              placeholder="Contoh: KarsaFlow CRM"
              className="mt-1.5 w-full rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-3 py-2 text-sm text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <div className="w-full rounded-lg border border-[#eae7e7] bg-[#f6f3f2] px-3 py-2 text-xs text-[#444748]">
              <span className="font-mono text-[10px] uppercase text-[#6b6969]">Default Output</span>
              <div className="font-semibold text-[#1c1b1b]">Drizzle + OpenAPI 3.1 + SPEC</div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label
              htmlFor="studio-brief-input"
              className="block text-xs font-semibold text-[#1c1b1b]"
            >
              Product Brief / Persyaratan Utama
            </label>
            <span className="font-mono text-[11px] text-[#6b6969]">
              {idea.trim() ? idea.trim().split(/\s+/).length : 0} kata
            </span>
          </div>
          <textarea
            id="studio-brief-input"
            rows={7}
            value={idea}
            onChange={(e) => onChangeIdea(e.target.value)}
            placeholder="Jelaskan masalah pengguna, entitas inti, pembagian peran, dan fitur prioritas..."
            className="mt-1.5 w-full rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3.5 text-sm leading-relaxed text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#f0eded]">
          <button
            type="button"
            disabled={busy || idea.trim().length < 10}
            onClick={onQuickGenerateDemo}
            className="inline-flex items-center gap-2 rounded-xl border border-[#eae7e7] bg-[#fcf9f8] px-4 py-2.5 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded] disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4 text-[#FF4400]" />
            Generate Bundle + Preview Sekarang
          </button>

          <button
            type="button"
            disabled={busy || idea.trim().length < 15}
            onClick={onRunGrill}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF4400] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            Lanjut ke Grill-Me
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: 'Cross-Builder Standard',
            desc: 'SPEC.md, DESIGN.md, HANDOFF.md, AGENTS.md, dan .cursor/rules siap lintas builder.',
          },
          {
            title: 'Drizzle + oRPC Default',
            desc: 'Skema Drizzle SQLite/Postgres + OpenAPI 3.1 tervalidasi otomatis.',
          },
          {
            title: '24h Hosted Preview',
            desc: 'Publikasikan hasil preview interaktif ke URL sandbox aman tanpa setup eksternal.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-xl border border-[#eae7e7] bg-[#ffffff] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1c1b1b]">
              <Layers className="h-3.5 w-3.5 text-[#FF4400]" />
              {card.title}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#444748]">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
