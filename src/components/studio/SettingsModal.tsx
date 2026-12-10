import { Link } from '@tanstack/react-router';
import { Check, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import {
  DEFAULT_TIER_FEATURES,
  TIER_FEATURE_LABELS,
  TIER_FEATURE_ORDER,
  getSettingsAccess,
  getVisibleSettingsSections,
} from '../../data/settingsConstants.js';
import type { ByokConfig } from '../../lib/byokClient.js';
import { ModalDialog } from '../ui/ModalDialog.js';

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  byokCfg: ByokConfig | null;
  onOpenByok: () => void;
}

export function SettingsModal({ open, onOpenChange, byokCfg, onOpenByok }: SettingsModalProps) {
  const { user, billingTier, signOut } = useAuth();
  const access = getSettingsAccess({ user, billingTier });
  const visibleSections = getVisibleSettingsSections(access);
  const featureSet =
    DEFAULT_TIER_FEATURES[access.isTeamTier ? 'team' : 'free'] || DEFAULT_TIER_FEATURES.free;

  return (
    <ModalDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Pengaturan Workspace & Paket"
      description="Ringkasan akun aktif, kapabilitas paket, endpoint oRPC/OpenAPI, dan akses MCP."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-4 space-y-1.5">
            <div className="font-bold text-[#1c1b1b]">Status Akun</div>
            {user ? (
              <>
                <div className="text-sm font-semibold text-[#1c1b1b]">
                  {user.name || user.email}
                </div>
                <div className="text-[#444748]">{user.email}</div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="rounded bg-[#1c1b1b] px-2 py-0.5 font-mono text-[10px] uppercase text-white">
                    {access.billingTier}
                  </span>
                  {access.superadmin && (
                    <span className="rounded bg-[#FF4400]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF4400]">
                      Superadmin
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-[#1c1b1b]">Tamu (Demo Instan)</div>
                <p className="text-[#444748]">
                  Semua tahap Studio dapat dicoba tanpa login. Masuk untuk menyimpan pack ke cloud.
                </p>
              </>
            )}
          </div>

          <div className="rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-4 space-y-2">
            <div className="font-bold text-[#1c1b1b]">Koneksi AI &amp; API</div>
            <div className="text-[#444748]">
              BYOK:{' '}
              <span className="font-mono font-semibold text-[#1c1b1b]">
                {byokCfg?.apiKey
                  ? `${byokCfg.providerId} / ${byokCfg.selectedModel}`
                  : 'Belum diatur'}
              </span>
            </div>
            <div className="font-mono text-[11px] text-[#6b6969]">
              oRPC: /rpc · OpenAPI: /api/openapi.json · MCP: /mcp
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onOpenByok();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-[#ffffff] px-3 py-1.5 font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Atur BYOK
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#eae7e7] bg-[#ffffff] p-4 space-y-3">
          <div className="font-bold text-[#1c1b1b]">Kapabilitas Aktif ({access.billingTier})</div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {TIER_FEATURE_ORDER.map((key) => {
              const enabled = Boolean(featureSet[key]);
              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg bg-[#fcf9f8] px-2.5 py-1.5"
                >
                  <span className="text-[#444748]">{TIER_FEATURE_LABELS[key] || key}</span>
                  {enabled ? (
                    <Check className="h-3.5 w-3.5 text-[#15803d]" />
                  ) : (
                    <X className="h-3.5 w-3.5 text-[#6b6969]/60" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0eded] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/docs"
              onClick={() => onOpenChange(false)}
              className="rounded-lg border border-[#eae7e7] px-3 py-1.5 font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              Dokumentasi Platform
            </Link>
            {visibleSections.some((s) => s.id === 'superadmin') && (
              <Link
                to="/admin"
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FF4400]/10 px-3 py-1.5 font-semibold text-[#FF4400] hover:bg-[#FF4400]/20"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            )}
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => {
                void signOut();
                onOpenChange(false);
              }}
              className="rounded-lg border border-[#eae7e7] px-3 py-1.5 font-semibold text-[#b91c1c] hover:bg-[#f0eded]"
            >
              Keluar
            </button>
          ) : (
            <Link
              to="/signin"
              onClick={() => onOpenChange(false)}
              className="rounded-lg bg-[#1c1b1b] px-3.5 py-1.5 font-semibold text-white"
            >
              Masuk Akun
            </Link>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
