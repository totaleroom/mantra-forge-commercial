import React from 'react';
import {
  Sparkles,
  MessageSquareMore,
  Layers,
  FolderCode,
  Rocket,
  Lock,
  Check,
  Key,
  Download,
  Settings,
  BookOpen,
  CloudUpload,
  LogIn,
  Shield,
} from 'lucide-react';
import { isSuperAdmin } from '../../data/settingsConstants';

export const STUDIO_STAGES = [
  { id: 'brief', step: '1', label: 'Brief & AI', icon: Sparkles },
  { id: 'grill', step: '2', label: 'Grill Me', icon: MessageSquareMore },
  { id: 'stack', step: '3', label: 'Stack & Spec', icon: Layers },
  { id: 'bundle', step: '4', label: 'Bundle Handoff', icon: FolderCode },
  { id: 'preview', step: '5', label: 'Preview & InstaBox', icon: Rocket },
];

export default function StudioV3Header({
  projectName,
  onProjectNameChange,
  activeStage,
  gates,
  onSelectStage,
  hasByok,
  byokModel,
  onOpenByok,
  onExportZip,
  canExportZip,
  onSaveCloud,
  isSavingCloud,
  onOpenSettings,
  onOpenAdmin,
  onOpenDocs,
  onGoLanding,
  session,
  onOpenSignIn,
}) {
  const admin = isSuperAdmin(session?.user);

  return (
    <header className="sticky top-0 z-40 h-14 w-full bg-surface border-b border-museum-gray px-4 lg:px-6 flex items-center justify-between gap-3 shrink-0">
      {/* Zone 1: Brand + Editable Project Title */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onGoLanding}
          className="flex items-center gap-2 text-on-background hover:text-primary transition-colors cursor-pointer shrink-0"
          title="Kembali ke Landing Page"
        >
          <svg viewBox="0 0 512 512" className="w-5 h-5 shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M 100,380 L 100,180 L 200,240 L 256,160 L 312,240 L 412,180 L 412,380 L 350,330 L 256,380 L 162,330 Z" fill="#FF4400" />
            <path d="M 380,60 L 386,95 L 415,80 L 392,100 L 420,120 L 386,105 L 380,140 L 374,105 L 340,120 L 368,100 L 345,80 L 374,95 Z" fill="#F7D060" />
          </svg>
          <span className="font-display-xl font-bold text-base tracking-tight whitespace-nowrap">Mantra</span>
        </button>

        <span className="hidden sm:inline text-museum-gray select-none">/</span>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          placeholder="Proyek Baru"
          aria-label="Nama Proyek"
          className="hidden sm:block bg-transparent text-sm font-semibold text-on-background outline-none border-b border-transparent focus:border-primary px-1 py-0.5 w-[124px] xl:w-[148px] truncate"
        />
      </div>

      {/* Zone 2: 5-Stage Guided Pipeline Stepper */}
      <nav
        aria-label="Tahapan Workflow Studio"
        className="hidden lg:flex items-center gap-1 bg-surface-container/80 p-1 rounded-lg border border-museum-gray min-w-0 overflow-x-auto"
      >
        {STUDIO_STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const active = activeStage === stage.id;
          const unlocked = Boolean(gates?.[stage.id]);
          const currentIdx = STUDIO_STAGES.findIndex((s) => s.id === activeStage);
          const completed = unlocked && idx < currentIdx;

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onSelectStage(stage.id)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-surface-container-lowest text-on-background border border-museum-gray font-semibold cursor-pointer'
                  : unlocked
                    ? 'text-secondary hover:text-on-background border border-transparent font-medium cursor-pointer'
                    : 'text-secondary/50 border border-transparent font-medium cursor-not-allowed'
              }`}
            >
              {!unlocked ? (
                <Lock className="w-3 h-3 text-secondary/50 shrink-0" />
              ) : completed ? (
                <Check className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : (
                <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-primary' : 'text-secondary'}`} />
              )}
              <span className="font-mono-code text-[11px] tabular-nums opacity-70">{stage.step}.</span>
              <span>{stage.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenByok}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            hasByok
              ? 'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:border-emerald-500'
              : 'border-primary/40 bg-primary/5 text-primary hover:bg-primary/10'
          }`}
          title="Konfigurasi API Key BYOK AI"
        >
          <Key className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono-code text-[11px]">
            {hasByok ? (byokModel?.slice(0, 14) || 'BYOK Siap') : 'Hubungkan AI'}
          </span>
        </button>

        {admin && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-primary/40 bg-surface-container-lowest hover:border-primary text-xs font-semibold text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Panel Admin & Aktivasi User"
          >
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">Admin</span>
          </button>
        )}

        {session?.user && (
          <button
            type="button"
            onClick={onSaveCloud}
            disabled={isSavingCloud || !canExportZip}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest hover:border-primary/50 text-xs font-medium text-on-background transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
            title="Simpan ke Workspace Cloud"
          >
            <CloudUpload className="w-3.5 h-3.5 text-primary" />
            <span>{isSavingCloud ? 'Menyimpan...' : 'Simpan'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportZip}
          disabled={!canExportZip}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export ZIP</span>
        </button>

        <button
          type="button"
          onClick={onOpenDocs}
          className="p-2 rounded-lg border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background transition-colors cursor-pointer"
          title="Dokumentasi"
          aria-label="Dokumentasi"
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-lg border border-museum-gray bg-surface-container-lowest text-secondary hover:text-on-background transition-colors cursor-pointer"
          title="Pengaturan Studio"
          aria-label="Pengaturan Studio"
        >
          <Settings className="w-4 h-4" />
        </button>

        {!session?.user && (
          <button
            type="button"
            onClick={onOpenSignIn}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest hover:bg-surface-container text-xs font-medium text-on-background transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Masuk</span>
          </button>
        )}
      </div>
    </header>
  );
}

export function StudioV3MobileNav({ activeStage, gates, onSelectStage }) {
  return (
    <div className="lg:hidden flex items-center gap-1.5 px-3 py-2 bg-surface border-b border-museum-gray overflow-x-auto">
      {STUDIO_STAGES.map((stage) => {
        const Icon = stage.icon;
        const active = activeStage === stage.id;
        const unlocked = Boolean(gates?.[stage.id]);
        return (
          <button
            key={stage.id}
            type="button"
            onClick={() => onSelectStage(stage.id)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
              active
                ? 'bg-on-background text-white font-semibold cursor-pointer'
                : unlocked
                  ? 'bg-surface-container text-on-background cursor-pointer'
                  : 'bg-surface-container/60 text-secondary/50 cursor-not-allowed'
            }`}
          >
            {unlocked ? <Icon className="w-3.5 h-3.5" /> : <Lock className="w-3 h-3" />}
            <span>
              {stage.step}. {stage.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
