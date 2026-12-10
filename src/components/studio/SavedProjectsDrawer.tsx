import { Link } from '@tanstack/react-router';
import { CloudUpload, FolderOpen, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import type { CloudPackSummary } from '../../lib/studioTypes.js';
import { ModalDialog } from '../ui/ModalDialog.js';

interface SavedProjectsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  packs: CloudPackSummary[];
  loading: boolean;
  busy: boolean;
  onRefresh: () => Promise<void>;
  onSaveCurrent: () => Promise<void>;
  onLoadPack: (id: string) => Promise<void>;
  onDeletePack: (id: string) => Promise<void>;
}

export function SavedProjectsDrawer({
  open,
  onOpenChange,
  packs,
  loading,
  busy,
  onRefresh,
  onSaveCurrent,
  onLoadPack,
  onDeletePack,
}: SavedProjectsDrawerProps) {
  const { user } = useAuth();

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Pack Cloud Tersimpan"
      description="Simpan dan muat Context Pack langsung ke basis data SQLite Mantra Forge."
      maxWidthClass="max-w-2xl"
    >
      {!user ? (
        <div className="rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#1c1b1b]">
            Masuk untuk menyinkronkan pack ke cloud
          </p>
          <p className="text-xs text-[#444748]">
            Mode Demo Instan dan unduh ZIP/Tar.gz bekerja tanpa akun. Sinkronisasi cloud membutuhkan
            akun aktif.
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <Link
              to="/signin"
              onClick={() => onOpenChange(false)}
              className="rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511]"
            >
              Masuk Akun
            </Link>
            <Link
              to="/signup"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border border-[#eae7e7] bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              Daftar Baru
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onSaveCurrent()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4400] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#FF5511] disabled:opacity-50"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Simpan Pack Aktif
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onRefresh()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#eae7e7] bg-[#ffffff] px-3 py-2 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang
            </button>
          </div>

          {packs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cac4d0] bg-[#fcf9f8] p-6 text-center text-xs text-[#6b6969]">
              {loading
                ? 'Memuat daftar pack...'
                : 'Belum ada pack tersimpan. Klik "Simpan Pack Aktif" untuk menyimpan hasil Studio saat ini.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto product-scroll">
              {packs.map((pack) => (
                <div
                  key={pack.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#1c1b1b] truncate">
                        {pack.projectName}
                      </span>
                      <span className="rounded bg-[#ffffff] border border-[#eae7e7] px-1.5 py-0.5 font-mono text-[10px] text-[#444748]">
                        {pack.mode || 'app'}
                      </span>
                      {typeof pack.fileCount === 'number' && (
                        <span className="font-mono text-[10px] text-[#6b6969]">
                          {pack.fileCount} berkas
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#444748] truncate">
                      {pack.oneLiner || pack.idea}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void onLoadPack(pack.id);
                        onOpenChange(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1c1b1b] px-2.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Buka
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Hapus ${pack.projectName}`}
                      onClick={() => void onDeletePack(pack.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#eae7e7] bg-[#ffffff] text-[#444748] hover:text-[#b91c1c]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
}
