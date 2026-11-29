import React, { useState, useRef, useEffect } from 'react';
import {
  Workflow,
  FolderGit2,
  Download,
  Sliders,
  User,
  LogOut,
  ChevronDown,
  Sparkles,
  Share2,
  Layers,
  Code2,
  Monitor,
  Key,
} from 'lucide-react';
import StudioJourneySteps from './StudioJourneySteps';

function GithubIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

const WORKBENCH_TABS = [
  { id: 'blueprint', label: 'Blueprint', icon: Layers },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'sandbox', label: 'Sandbox', icon: Monitor },
];

export default function StudioHeader({
  projectTitle,
  onProjectTitleChange,
  viewMode,
  onToggleViewMode,
  currentStep,
  maxReachedStep,
  onStepChange,
  activeCenterTab,
  onCenterTabChange,
  projectsCount = 0,
  onOpenProjects,
  onOpenTemplates,
  onQuickExport,
  onOpenGithubExport,
  onOpenUniversalHandoff,
  onOpenSettings,
  session,
  onOpenAuth,
  onSignOut,
  byokConfig = null,
  onOpenByok,
}) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const exportRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setExportMenuOpen(false);
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  return (
    <header className="h-14 shrink-0 bg-surface/95 backdrop-blur-md border-b border-museum-gray px-3 sm:px-5 flex items-center justify-between gap-2 z-30">
      {/* Left: Brand & Project Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg viewBox="0 0 512 512" aria-hidden="true" className="w-6 h-6 shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M 100,380 L 100,180 L 200,240 L 256,160 L 312,240 L 412,180 L 412,380 L 350,330 L 256,380 L 162,330 Z" fill="#FF4400" />
            <path d="M 380,60 L 386,95 L 415,80 L 392,100 L 420,120 L 386,105 L 380,140 L 374,105 L 340,120 L 368,100 L 345,80 L 374,95 Z" fill="#F7D060" />
          </svg>
          <span className="font-display-xl text-sm font-bold tracking-tight text-on-background hidden sm:inline">
            MANTRA / FORGE
          </span>
        </div>

        <div className="h-4 w-px bg-museum-gray hidden sm:block shrink-0" />

        <input
          type="text"
          value={projectTitle}
          onChange={(e) => onProjectTitleChange?.(e.target.value)}
          aria-label="Nama proyek"
          className="bg-transparent border-b border-transparent hover:border-museum-gray focus:border-primary text-xs font-body-md font-semibold text-on-background outline-none max-w-[130px] sm:max-w-[180px] truncate transition-colors py-1"
          title="Klik untuk ubah nama proyek"
        />
      </div>

      {/* Center: Guided Stepper OR Workbench Center Switcher */}
      <div className="hidden md:flex items-center justify-center">
        {viewMode === 'sequence' ? (
          <StudioJourneySteps
            currentStep={currentStep}
            maxReachedStep={maxReachedStep}
            onStepChange={onStepChange}
          />
        ) : (
          <div
            role="tablist"
            aria-label="Tampilan Workbench"
            className="flex items-center gap-1 bg-surface-container border border-museum-gray p-1 rounded-xl"
          >
            {WORKBENCH_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeCenterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onCenterTabChange?.(tab.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-body-md font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-surface-container-lowest text-primary shadow-2xs border-b-2 border-primary'
                      : 'text-secondary hover:text-on-background'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: BYOK Status, Mode Switcher, Projects, Export Menu, Settings, Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenByok}
          className={`flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-body-md font-medium transition-colors cursor-pointer border ${
            byokConfig?.verified && byokConfig?.selectedModel
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : byokConfig?.apiKey
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-surface-container border-museum-gray text-secondary hover:text-on-background'
          }`}
          title="Konfigurasi & Test API Key AI BYOK"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              byokConfig?.verified
                ? 'bg-emerald-600'
                : byokConfig?.apiKey
                ? 'bg-amber-600'
                : 'bg-museum-gray'
            }`}
          />
          <Key className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline max-w-[120px] truncate font-mono-code text-[11px]">
            {byokConfig?.selectedModel || 'Setup BYOK'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleViewMode}
          className={`flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-body-md font-medium transition-colors cursor-pointer border ${
            viewMode === 'workbench'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-surface-container border-museum-gray text-secondary hover:text-on-background'
          }`}
          title="Toggle antara Guided Sequence dan Expert Workbench"
        >
          <Workflow className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{viewMode === 'sequence' ? 'IDE Workbench' : 'Guided Sequence'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenProjects}
          className="flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-body-md font-medium text-on-background bg-surface-container border border-museum-gray hover:border-primary/40 transition-colors cursor-pointer"
          title="Lihat riwayat proyek tersimpan"
        >
          <FolderGit2 className="w-3.5 h-3.5 text-primary" />
          <span className="hidden sm:inline">Projects</span>
          {projectsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-mono-code font-semibold tabular-nums">
              {projectsCount}
            </span>
          )}
        </button>

        {/* Consolidated Export / Templates Menu */}
        <div className="relative" ref={exportRef}>
          <button
            type="button"
            onClick={() => setExportMenuOpen((v) => !v)}
            aria-expanded={exportMenuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-xl text-xs font-body-md font-semibold text-white bg-on-background hover:bg-black transition-colors cursor-pointer shadow-xs"
            title="Export ZIP, Push GitHub, Agent Handoff & Templates"
          >
            <Download className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>

          {exportMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-56 bg-surface-container-lowest border border-museum-gray rounded-xl shadow-xl p-1.5 z-50 text-xs font-body-md space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onQuickExport?.();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-container text-on-background text-left transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-primary" />
                <span>Export Pack ZIP</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenGithubExport?.();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-container text-on-background text-left transition-colors cursor-pointer"
              >
                <GithubIcon className="w-3.5 h-3.5 text-on-background" />
                <span>Push to GitHub</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenUniversalHandoff?.();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-container text-on-background text-left transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-primary" />
                <span>Agent Handoff</span>
              </button>
              <div className="my-1 border-t border-museum-gray" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenTemplates?.();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-container text-secondary hover:text-on-background text-left transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>Templates</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Pengaturan workspace"
          className="flex items-center justify-center min-h-[36px] min-w-[36px] px-2.5 py-1 rounded-xl text-xs font-body-md font-medium text-on-background bg-surface-container border border-museum-gray hover:border-on-background/40 transition-colors cursor-pointer"
          title="System Configuration & Subscription Tier Controls"
        >
          <Sliders className="w-3.5 h-3.5 text-on-background" />
          <span className="hidden lg:inline ml-1.5">Settings</span>
        </button>

        {/* User Profile / Sign In */}
        {session?.user ? (
          <div className="relative" ref={userRef}>
            <button
              type="button"
              onClick={() => setUserDropdownOpen((v) => !v)}
              className="flex items-center gap-2 min-h-[36px] p-1 pr-2.5 rounded-xl border border-museum-gray bg-surface-container-lowest hover:border-primary/40 transition-colors cursor-pointer text-xs font-body-md"
            >
              <div className="w-6 h-6 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-[11px]">
                {session.user.name?.[0]?.toUpperCase() || session.user.email?.[0]?.toUpperCase() || 'U'}
              </div>
              <span className="max-w-[80px] sm:max-w-[100px] truncate font-semibold text-on-background text-xs hidden sm:inline">
                {session.user.name || session.user.email.split('@')[0]}
              </span>
              <ChevronDown className="w-3 h-3 text-secondary" />
            </button>

            {userDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-52 bg-surface-container-lowest border border-museum-gray rounded-xl shadow-xl p-2 z-50 text-xs font-body-md space-y-1">
                <div className="px-2 py-1.5 border-b border-museum-gray/60">
                  <div className="font-semibold text-on-background truncate">{session.user.name || 'User'}</div>
                  <div className="text-[11px] text-secondary truncate">{session.user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(false);
                    onSignOut?.();
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-50 text-rose-700 text-left transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-xl text-xs font-body-md font-semibold text-primary border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}
