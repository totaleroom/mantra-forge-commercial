import React from 'react';
import {
  Sparkles,
  ArrowRight,
  Key,
  Loader2,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Server,
} from 'lucide-react';
import { BRIEF_PRESETS } from '../../data/briefPresets';
import VerboseProcessPanel from './VerboseProcessPanel';

export default function ModeIdeaStack({
  state,
  hasByok,
  byokConfig,
  busyAction,
  processState,
  onRetryAction,
  onDismissError,
  onUpdateField,
  onLoadPreset,
  onStartGrillMe,
  onOpenByok,
}) {
  const isStarting = busyAction === 'grill';
  const wordCount = state.idea?.trim() ? state.idea.trim().split(/\s+/).length : 0;
  const headingCount = (state.idea || '').split('\n').filter((line) => /^#{1,3}\s+/.test(line.trim())).length;

  return (
    <div className="max-w-6xl mx-auto w-full px-4 lg:px-8 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left 8 cols: General-Purpose Product Brief Input */}
      <section className="lg:col-span-8 flex flex-col gap-5">
        <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 lg:p-6 space-y-4">
          <div>
            <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
              Tahap 1 · Brief Produk Umum &amp; Koneksi BYOK AI
            </div>
            <h1 className="font-display-xl text-xl font-bold text-on-background tracking-tight mt-1">
              Jelaskan atau Tempel Prompt Aplikasi Apa Pun
            </h1>
            <p className="text-xs text-secondary mt-1 leading-relaxed">
              Mantra Forge bersifat <strong>general-purpose</strong> untuk berbagai jenis sistem (SaaS, POS, Klinik, E-Commerce, Logistik, CRM, Project Tracker, maupun aplikasi kustom). Orkestrator server akan membekali model AI Anda dengan <strong>Tool Analisa + Thinking + Critique Loop</strong> agar menghasilkan Stack, PRD, 15+ file Agent Handoff Pack, dan preview interaktif yang solid.
            </p>
          </div>

          {/* Optional Diverse Industry Presets */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono-code uppercase tracking-wider text-secondary">
              Contoh Brief Opsional (Bebas Pilih atau Tulis Sendiri)
            </div>
            <div className="flex flex-wrap gap-2">
              {BRIEF_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onLoadPreset(preset)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-background hover:border-primary text-[11px] font-semibold text-on-background transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3 h-3 text-primary" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Project Title */}
          <div>
            <label htmlFor="v3-project-name" className="block text-xs font-semibold text-on-background mb-1.5">
              Nama Proyek (Opsional — AI dapat mengusulkan otomatis)
            </label>
            <input
              id="v3-project-name"
              type="text"
              value={state.projectName}
              onChange={(e) => onUpdateField('projectName', e.target.value)}
              placeholder="Contoh: KopiKawan POS, MedikaFlow Clinic, LancarCRM..."
              className="w-full px-3.5 py-2 rounded-lg border border-museum-gray bg-background text-sm text-on-background outline-none focus:border-primary"
            />
          </div>

          {/* Idea Prompt */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="v3-idea-prompt" className="block text-xs font-semibold text-on-background">
                Brief Lengkap / Prompt Produk
              </label>
              <div className="flex items-center gap-2 text-[11px] font-mono-code tabular-nums text-secondary">
                <span>{wordCount.toLocaleString('id-ID')} kata</span>
                <span>·</span>
                <span>{headingCount} bagian</span>
                {state.idea?.trim() && (
                  <>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateField('projectName', '');
                        onUpdateField('idea', '');
                      }}
                      className="text-secondary hover:text-primary underline cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  </>
                )}
              </div>
            </div>
            <textarea
              id="v3-idea-prompt"
              rows={11}
              value={state.idea}
              onChange={(e) => onUpdateField('idea', e.target.value)}
              placeholder="Deskripsikan aplikasi yang ingin dibangun: siapa penggunanya, masalah utama, fitur inti, kebutuhan mobile/web, pembayaran, hak akses, atau tempel spesifikasi lengkap Anda..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm text-on-background leading-relaxed outline-none focus:border-primary resize-y"
            />
          </div>

          {/* Action Row */}
          <div className="pt-3 border-t border-museum-gray flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-secondary">
              {hasByok
                ? `Model aktif: ${byokConfig?.selectedModel || 'BYOK'}`
                : 'Mode strict BYOK AI: hubungkan API Key untuk memulai Deep Grill Me.'}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!hasByok && (
                <button
                  type="button"
                  onClick={onOpenByok}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-primary/50 bg-primary/5 hover:bg-primary/10 text-xs font-semibold text-primary transition-colors cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Konfigurasi API Key BYOK</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  const res = await onStartGrillMe();
                  if (res?.needsByok) onOpenByok();
                }}
                disabled={isStarting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isStarting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{isStarting ? 'Menjalankan Deep Grill Me...' : 'Mulai Deep Grill Me (BYOK AI)'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Live Verbose Execution Console */}
        <VerboseProcessPanel
          processState={processState}
          onRetry={onRetryAction}
          onDismissError={onDismissError}
        />
      </section>

      {/* Right 4 cols: BYOK Connection Card + Workflow Pipeline Overview */}
      <aside className="lg:col-span-4 flex flex-col gap-4">
        <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-museum-gray">
            <div className="flex items-center gap-2">
              <Key className={`w-4 h-4 ${hasByok ? 'text-emerald-600' : 'text-primary'}`} />
              <h2 className="font-display-xl text-sm font-bold text-on-background">
                Mesin AI (Wajib BYOK)
              </h2>
            </div>
            <span className={`font-mono-code text-[11px] font-semibold ${hasByok ? 'text-emerald-700' : 'text-amber-700'}`}>
              {hasByok ? 'Terhubung' : 'Belum Diatur'}
            </span>
          </div>

          {hasByok ? (
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-secondary">Provider</span>
                <span className="font-mono-code font-semibold text-on-background">{byokConfig?.providerId || byokConfig?.provider || 'custom'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-secondary">Model</span>
                <span className="font-mono-code font-semibold text-on-background truncate max-w-[180px]">
                  {byokConfig?.selectedModel}
                </span>
              </div>
              <p className="text-[11px] text-secondary pt-1 leading-relaxed">
                Model apa pun dibantu server dengan tool analisa domain, matriks stack, JSON repair, dan critique loop otomatis.
              </p>
            </div>
          ) : (
            <p className="text-xs text-secondary leading-relaxed">
              Seluruh sesi Grill Me, rekomendasi stack, PRD, dan sintesis 15+ file handoff dijalankan langsung oleh model BYOK Anda (OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, atau Custom Endpoint).
            </p>
          )}

          <button
            type="button"
            onClick={onOpenByok}
            className="w-full px-3 py-2 rounded-lg border border-museum-gray bg-background hover:border-primary text-xs font-semibold text-on-background transition-colors cursor-pointer"
          >
            {hasByok ? 'Ubah / Verifikasi API Key BYOK' : 'Hubungkan API Key BYOK'}
          </button>
        </div>

        <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5 space-y-3">
          <h2 className="font-display-xl text-sm font-bold text-on-background pb-2 border-b border-museum-gray">
            Alur 5 Tahap Agent Handoff
          </h2>
          <ol className="space-y-2.5 text-xs">
            {[
              { step: '1', title: 'Brief & BYOK AI', desc: 'Tulis ide aplikasi apa pun tanpa perlu mengerti istilah teknis.' },
              { step: '2', title: 'Deep Grill Me (Verbose)', desc: 'Jawab pertanyaan arsitektur kritis atau klik Rekomendasi AI.' },
              { step: '3', title: 'AI Pick Stack & PRD (Loop)', desc: 'Tool matriks + Thinking + Critique Loop menyusun stack & PRD 8 bab.' },
              { step: '4', title: 'Full Agent Bundle (15+ File)', desc: 'AGENTS.md, CLAUDE.md, DESIGN.md, Prisma, OpenAPI, starter code.' },
              { step: '5', title: 'Preview & InstaBox VPS', desc: 'Preview interaktif multi-view + deploy sementara 24 jam.' },
            ].map((item) => (
              <li key={item.step} className="flex items-start gap-2.5">
                <span className="font-mono-code text-[11px] font-bold text-primary tabular-nums mt-0.5">
                  0{item.step}
                </span>
                <div>
                  <div className="font-semibold text-on-background">{item.title}</div>
                  <div className="text-[11px] text-secondary leading-snug">{item.desc}</div>
                </div>
              </li>
            ))}
          </ol>

          <div className="pt-2.5 border-t border-museum-gray space-y-1.5 text-[11px] text-secondary">
            <div className="flex items-center gap-1.5 text-on-background font-medium">
              <Server className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>Bridge Hybrid InstaBox Metal (CLI / API / Tarball)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Port produksi 3000, 3001, 8088 otomatis dilindungi</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Batas bundle preview tervalidasi &le; 900 KB gzip</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
