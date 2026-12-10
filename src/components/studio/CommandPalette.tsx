import { useNavigate } from '@tanstack/react-router';
import {
  BookOpen,
  Download,
  FolderKanban,
  Globe,
  KeyRound,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import type { StudioStage } from '../../lib/studioTypes.js';
import { DEMO_SCENARIOS } from '../../lib/studioV3Engine.js';
import { ModalDialog } from '../ui/ModalDialog.js';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectStage: (stage: StudioStage) => void;
  onSelectScenario: (scenarioId: string) => void;
  onOpenByok: () => void;
  onOpenPacks: () => void;
  onPublish24h: () => Promise<unknown>;
  onDownloadZip: () => Promise<void>;
  onDownloadTarGz: () => Promise<void>;
}

interface PaletteCommand {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: 'stage' | 'scenario' | 'action' | 'route';
  run: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onSelectStage,
  onSelectScenario,
  onOpenByok,
  onOpenPacks,
  onPublish24h,
  onDownloadZip,
  onDownloadTarGz,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();

  const commands = useMemo<PaletteCommand[]>(() => {
    const base: PaletteCommand[] = [
      {
        id: 'st-1',
        group: 'Tahap Studio',
        label: 'Stage 1 · Product Brief',
        hint: 'Ide & preset demo',
        icon: 'stage',
        run: () => onSelectStage(1),
      },
      {
        id: 'st-2',
        group: 'Tahap Studio',
        label: 'Stage 2 · Socratic Grill-Me',
        hint: 'Kunci keputusan arsitektur',
        icon: 'stage',
        run: () => onSelectStage(2),
      },
      {
        id: 'st-3',
        group: 'Tahap Studio',
        label: 'Stage 3 · Golden Stack & PRD',
        hint: 'Tinjau stack & skor spesifikasi',
        icon: 'stage',
        run: () => onSelectStage(3),
      },
      {
        id: 'st-4',
        group: 'Tahap Studio',
        label: 'Stage 4 · Context Pack & Editor',
        hint: 'CodeMirror & arsitektur graf',
        icon: 'stage',
        run: () => onSelectStage(4),
      },
      {
        id: 'st-5',
        group: 'Tahap Studio',
        label: 'Stage 5 · Preview 24 Jam & Handoff',
        hint: 'Sandbox HTML5, GitHub & MCP',
        icon: 'stage',
        run: () => onSelectStage(5),
      },
      ...DEMO_SCENARIOS.map((sc) => ({
        id: `sc-${sc.id}`,
        group: 'Skenario Demo Instan',
        label: `Muat Demo: ${sc.label}`,
        hint: sc.projectName,
        icon: 'scenario' as const,
        run: () => {
          onSelectScenario(sc.id);
          onSelectStage(1);
        },
      })),
      {
        id: 'act-byok',
        group: 'Aksi Cepat',
        label: 'Atur BYOK AI Key',
        hint: 'OpenAI, Anthropic, Gemini, Custom',
        icon: 'action',
        run: onOpenByok,
      },
      {
        id: 'act-packs',
        group: 'Aksi Cepat',
        label: 'Buka Pack Cloud Tersimpan',
        hint: 'Muat atau simpan pack ke SQLite',
        icon: 'action',
        run: onOpenPacks,
      },
      {
        id: 'act-pub',
        group: 'Aksi Cepat',
        label: 'Publikasikan Preview 24 Jam',
        hint: 'Hasilkan tautan /p/:slug',
        icon: 'action',
        run: () => void onPublish24h(),
      },
      {
        id: 'act-zip',
        group: 'Aksi Cepat',
        label: 'Unduh Context Pack (.zip)',
        hint: 'Bundel penuh untuk IDE',
        icon: 'action',
        run: () => void onDownloadZip(),
      },
      {
        id: 'act-tgz',
        group: 'Aksi Cepat',
        label: 'Unduh Starter Preview (.tar.gz)',
        hint: 'Arsip ringan siap ekstrak',
        icon: 'action',
        run: () => void onDownloadTarGz(),
      },
      {
        id: 'nav-docs',
        group: 'Navigasi',
        label: 'Buka Dokumentasi Platform',
        hint: '/docs',
        icon: 'route',
        run: () => void navigate({ to: '/docs' }),
      },
      {
        id: 'nav-home',
        group: 'Navigasi',
        label: 'Kembali ke Beranda',
        hint: '/',
        icon: 'route',
        run: () => void navigate({ to: '/' }),
      },
    ];

    if (isSuperAdmin) {
      base.push({
        id: 'nav-admin',
        group: 'Navigasi',
        label: 'Buka Superadmin Cockpit',
        hint: '/admin',
        icon: 'route',
        run: () => void navigate({ to: '/admin' }),
      });
    }

    return base;
  }, [
    isSuperAdmin,
    navigate,
    onDownloadTarGz,
    onDownloadZip,
    onOpenByok,
    onOpenPacks,
    onPublish24h,
    onSelectScenario,
    onSelectStage,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q)
    );
  }, [commands, query]);

  const renderIcon = (icon: PaletteCommand['icon']) => {
    if (icon === 'stage') return <Layers className="h-3.5 w-3.5 text-[#FF4400]" />;
    if (icon === 'scenario') return <Sparkles className="h-3.5 w-3.5 text-[#FF4400]" />;
    if (icon === 'route') return <BookOpen className="h-3.5 w-3.5 text-[#444748]" />;
    return <Globe className="h-3.5 w-3.5 text-[#1c1b1b]" />;
  };

  return (
    <ModalDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
      title="Command Palette"
      description="Ketik untuk melompat antar tahap Studio, skenario demo, atau ekspor cepat (Ctrl/Cmd+K)."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#6b6969]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari perintah, tahap, atau skenario..."
            className="w-full rounded-xl border border-[#eae7e7] bg-[#fcf9f8] py-2.5 pl-9 pr-3 text-xs text-[#1c1b1b] focus:border-[#1c1b1b] focus:outline-none"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[#f6f3f2] product-scroll">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#6b6969]">
              Tidak ada perintah yang cocok dengan pencarian Anda.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  setQuery('');
                  onOpenChange(false);
                }}
                className="flex w-full items-center justify-between gap-3 px-2.5 py-2.5 text-left hover:bg-[#fcf9f8] rounded-lg"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {cmd.id === 'act-byok' ? (
                    <KeyRound className="h-3.5 w-3.5 text-[#1c1b1b]" />
                  ) : cmd.id === 'act-packs' ? (
                    <FolderKanban className="h-3.5 w-3.5 text-[#1c1b1b]" />
                  ) : cmd.id === 'act-zip' || cmd.id === 'act-tgz' ? (
                    <Download className="h-3.5 w-3.5 text-[#1c1b1b]" />
                  ) : cmd.id === 'nav-admin' ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#FF4400]" />
                  ) : (
                    renderIcon(cmd.icon)
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1c1b1b] truncate">{cmd.label}</div>
                    <div className="text-[11px] text-[#6b6969] truncate">{cmd.hint}</div>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[#6b6969]">{cmd.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
