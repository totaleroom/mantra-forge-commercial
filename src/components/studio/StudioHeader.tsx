import { Link } from '@tanstack/react-router';
import {
  BookOpen,
  Command,
  FolderKanban,
  KeyRound,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import type { StudioStage } from '../../lib/studioTypes.js';
import { BrandLogo } from '../ui/BrandLogo.js';

const STAGE_ITEMS: Array<{ id: StudioStage; label: string }> = [
  { id: 1, label: '1. Brief' },
  { id: 2, label: '2. Grill Me' },
  { id: 3, label: '3. Stack & PRD' },
  { id: 4, label: '4. Bundle & Code' },
  { id: 5, label: '5. Preview' },
];

interface StudioHeaderProps {
  stage: StudioStage;
  onSelectStage: (stage: StudioStage) => void;
  demoMode: boolean;
  useLiveByok: boolean;
  onToggleDemoMode: (next: boolean) => void;
  onOpenByok: () => void;
  onOpenPacks: () => void;
  onOpenSettings: () => void;
  onOpenPalette: () => void;
}

export function StudioHeader({
  stage,
  onSelectStage,
  demoMode,
  useLiveByok,
  onToggleDemoMode,
  onOpenByok,
  onOpenPacks,
  onOpenSettings,
  onOpenPalette,
}: StudioHeaderProps) {
  const { user, isSuperAdmin } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-[#eae7e7] bg-[#fcf9f8]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-4">
          <Link to="/" className="hover:opacity-85">
            <BrandLogo />
          </Link>
          <div className="hidden items-center gap-1 rounded-xl border border-[#eae7e7] bg-[#ffffff] p-1 lg:flex">
            {STAGE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStage(item.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  stage === item.id
                    ? 'bg-[#1c1b1b] text-[#ffffff]'
                    : 'text-[#444748] hover:bg-[#f0eded]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleDemoMode(!demoMode)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              useLiveByok
                ? 'border-[#15803d]/30 bg-[#15803d]/10 text-[#15803d]'
                : 'border-[#FF4400]/30 bg-[#FF4400]/10 text-[#FF4400]'
            }`}
            title="Switch between Instant Demo Mode and BYOK AI"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {useLiveByok ? 'Live BYOK' : 'Demo Instan'}
          </button>

          <button
            type="button"
            onClick={onOpenByok}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#444748]" />
            <span className="hidden sm:inline">BYOK</span>
          </button>

          <button
            type="button"
            onClick={onOpenPacks}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <FolderKanban className="h-3.5 w-3.5 text-[#444748]" />
            <span className="hidden sm:inline">Cloud Packs</span>
          </button>

          <button
            type="button"
            onClick={onOpenPalette}
            className="hidden items-center gap-1 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-2.5 py-1.5 font-mono text-[11px] text-[#444748] hover:bg-[#f0eded] md:inline-flex"
            title="Open Command Palette (Ctrl+K)"
          >
            <Command className="h-3 w-3" />K
          </button>

          <Link
            to="/docs"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-2.5 py-1.5 text-xs font-medium text-[#1c1b1b] hover:bg-[#f0eded]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#444748]" />
            <span className="hidden sm:inline">Docs</span>
          </Link>

          {isSuperAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 rounded-lg border border-[#eae7e7] bg-[#1c1b1b] px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#FF4400]" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#eae7e7] bg-[#ffffff] text-[#444748] hover:bg-[#f0eded]"
          >
            <Settings className="h-4 w-4" />
          </button>

          {!user && (
            <Link
              to="/signin"
              className="rounded-lg bg-[#FF4400] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FF5511]"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>

      {/* Mobile stage strip */}
      <div className="flex gap-1 overflow-x-auto border-t border-[#f0eded] px-4 py-2 lg:hidden">
        {STAGE_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectStage(item.id)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
              stage === item.id
                ? 'bg-[#1c1b1b] text-white'
                : 'bg-[#ffffff] text-[#444748] border border-[#eae7e7]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </header>
  );
}
