import { useState, useEffect } from 'react';
import {
  X,
  User,
  Key,
  Terminal,
  Activity,
  Bug,
  Shield,
  LogOut,
  LogIn,
  Copy,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { isSuperAdmin } from '../../data/settingsConstants';
import { isByokConfigured } from '../../lib/byokClient';
import HealthDiagnosticsPanel from './HealthDiagnosticsPanel';
import LogsBugTrapPanel from './LogsBugTrapPanel';
import AdminPanelView from '../admin/AdminPanelView';

export default function SettingsModal({
  isOpen,
  onClose,
  session,
  byokConfig,
  onOpenByok,
  onOpenAdmin,
  onOpenSignIn,
  onLogout,
}) {
  const user = session?.user || null;
  const admin = isSuperAdmin(user);
  const [tab, setTab] = useState('account');
  const [telemetry, setTelemetry] = useState(null);
  const [billingStatus, setBillingStatus] = useState(null);
  const [authDiag, setAuthDiag] = useState(null);
  const [claimingAdmin, setClaimingAdmin] = useState(false);
  const [claimMsg, setClaimMsg] = useState('');
  const [copiedMcp, setCopiedMcp] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    fetch('/api/billing/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setBillingStatus(d);
      })
      .catch(() => {});

    fetch('/api/auth/diagnostics', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setAuthDiag(d);
      })
      .catch(() => {});

    if (admin) {
      fetch('/api/admin/telemetry', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.telemetry) setTelemetry(d.telemetry);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [isOpen, admin]);

  if (!isOpen) return null;

  const handleClaimFirstAdmin = async () => {
    setClaimingAdmin(true);
    setClaimMsg('');
    try {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MantraStudio' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setClaimMsg(data.error || 'Gagal mengklaim akses admin.');
      } else {
        setClaimMsg('Akses Superadmin berhasil diaktifkan. Muat ulang halaman untuk menerapkan.');
        setAuthDiag((prev) => (prev ? { ...prev, canClaimFirstAdmin: false, hasAdminAccount: true } : prev));
      }
    } catch {
      setClaimMsg('Gagal menghubungi server.');
    } finally {
      setClaimingAdmin(false);
    }
  };

  const tabs = [
    { id: 'account', label: 'Akun & Billing', icon: User },
    { id: 'byok', label: 'BYOK AI', icon: Key },
    { id: 'mcp', label: 'Integrasi MCP', icon: Terminal },
    { id: 'diagnostics', label: 'Health & Diagnostics', icon: Activity },
    { id: 'logs', label: 'Logs & Bug Trap', icon: Bug },
    ...(admin ? [{ id: 'admin', label: 'Admin & Aktivasi User', icon: Shield }] : []),
  ];

  const mcpUrl = `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/api/mcp`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Studio"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-surface-container-lowest border border-museum-gray rounded-2xl overflow-hidden shadow-lg flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-museum-gray bg-surface">
          <div>
            <h2 className="font-display-xl text-base font-bold text-on-background">
              Pengaturan &amp; Diagnostics Mantra Studio V3
            </h2>
            <p className="text-xs text-secondary mt-0.5">
              Kelola akun, payment gateway, BYOK, MCP, adaptive healthcheck, dan bug trap.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-secondary hover:text-on-background hover:bg-surface-container transition-colors cursor-pointer"
            aria-label="Tutup Pengaturan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col sm:flex-row flex-1 min-h-0">
          {/* Tab Rail */}
          <aside className="sm:w-52 border-b sm:border-b-0 sm:border-r border-museum-gray bg-surface p-2.5 flex sm:flex-col gap-1 overflow-x-auto shrink-0">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-surface-container-lowest text-primary border border-museum-gray font-semibold'
                      : 'text-secondary hover:text-on-background border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Active Tab Content */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4 text-xs">
            {tab === 'account' && (
              <div className="space-y-4">
                {user ? (
                  <>
                    <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-1">
                      <div className="text-sm font-bold text-on-background">{user.name || 'Pengguna Mantra'}</div>
                      <div className="font-mono-code text-secondary">{user.email}</div>
                      <div className="text-[11px] font-mono-code text-primary pt-1 uppercase">
                        Role: {user.role || 'member'} · Tier: {user.subscriptionTier || 'free'}
                      </div>
                    </div>

                    {authDiag?.canClaimFirstAdmin && !admin && (
                      <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                          <ShieldAlert className="w-4 h-4" />
                          <span>Setup Awal Deployment: Klaim Superadmin Pertama</span>
                        </div>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          Belum ada akun admin di database ini. Anda dapat mengklaim peran Superadmin satu kali untuk akun yang sedang login (otomatis terkunci setelah diklaim).
                        </p>
                        <button
                          type="button"
                          onClick={handleClaimFirstAdmin}
                          disabled={claimingAdmin}
                          className="px-3.5 py-1.5 rounded-lg bg-on-background text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {claimingAdmin ? 'Memproses...' : 'Klaim Akses Superadmin'}
                        </button>
                        {claimMsg && <div className="font-mono-code text-[11px] text-amber-900">{claimMsg}</div>}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLogout?.();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar dari Sesi</span>
                    </button>
                  </>
                ) : (
                  <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-3">
                    <div className="text-sm font-semibold text-on-background">Mode Tamu Aktif</div>
                    <p className="text-secondary leading-relaxed">
                      Anda dapat mencoba seluruh alur Demo Mode dan ekspor ZIP tanpa login. Masuk untuk menyimpan Context Pack ke cloud workspace, mengelola langganan, atau mendorong ke GitHub.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenSignIn}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-primary-accent cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Masuk / Daftar</span>
                    </button>
                  </div>
                )}

                {/* Payment Gateway Status Card */}
                <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-1.5">
                  <div className="text-xs font-bold text-on-background">Status Payment Gateway</div>
                  <div className="font-mono-code text-[11px] text-secondary space-y-1">
                    <div>
                      Mode Aktif:{' '}
                      <span className="text-on-background font-semibold uppercase">
                        {billingStatus?.provider || 'sandbox'}
                      </span>{' '}
                      ({billingStatus?.currency || 'USD'})
                    </div>
                    <div>
                      Dukungan siap pakai: Mayar.id (QRIS/VA/E-Wallet IDR) &amp; Polar.sh (Global USD). Atur env{' '}
                      <code>MAYAR_API_KEY</code> atau <code>POLAR_ACCESS_TOKEN</code> di VPS/Dokploy saat siap produksi.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'byok' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-museum-gray bg-background space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-on-background">Status BYOK</span>
                    <span className="font-mono-code text-[11px] font-semibold text-primary">
                      {isByokConfigured(byokConfig) ? 'Terhubung' : 'Belum Dikonfigurasi'}
                    </span>
                  </div>
                  {isByokConfigured(byokConfig) ? (
                    <div className="space-y-1 font-mono-code text-[11px] text-secondary">
                      <div>Provider: {byokConfig.providerId}</div>
                      <div>Model: {byokConfig.selectedModel}</div>
                      <div>Verified: {byokConfig.verified ? 'Ya' : 'Belum diuji'}</div>
                    </div>
                  ) : (
                    <p className="text-secondary leading-relaxed">
                      API Key Anda disimpan lokal di browser dan dikirim langsung saat sintesis. Tanpa key, Studio V3 tetap berjalan penuh dalam Demo Mode.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onOpenByok}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-on-background text-white font-semibold hover:bg-on-background/90 cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5 text-primary" />
                  <span>Kelola API Key &amp; Model BYOK</span>
                </button>
              </div>
            )}

            {tab === 'mcp' && (
              <div className="space-y-3">
                <p className="text-secondary leading-relaxed">
                  Hubungkan Cursor, Claude Code, atau agent kompatibel MCP lainnya ke endpoint SSE / Streamable HTTP Mantra Forge berikut:
                </p>
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg border border-museum-gray bg-background font-mono-code text-[11px]">
                  <span className="truncate text-on-background">{mcpUrl}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(mcpUrl);
                      setCopiedMcp(true);
                      window.setTimeout(() => setCopiedMcp(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-primary font-semibold cursor-pointer shrink-0"
                  >
                    {copiedMcp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMcp ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'diagnostics' && <HealthDiagnosticsPanel />}

            {tab === 'logs' && <LogsBugTrapPanel isAdmin={admin} />}

            {tab === 'admin' && admin && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-on-background">
                    Ringkasan Sistem &amp; Aktivasi Pengguna
                  </div>
                  {onOpenAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Buka Panel Admin Penuh (/admin)</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Total Users', value: telemetry?.totalUsers ?? '—' },
                    { label: 'Workspaces', value: telemetry?.totalWorkspaces ?? '—' },
                    { label: 'Context Packs', value: telemetry?.totalPacks ?? '—' },
                    { label: 'Active Sessions', value: telemetry?.activeConnections ?? '—' },
                  ].map((stat) => (
                    <div key={stat.label} className="p-3 rounded-xl border border-museum-gray bg-background">
                      <div className="text-[10px] font-mono-code uppercase text-secondary">{stat.label}</div>
                      <div className="text-lg font-bold font-mono-code tabular-nums text-on-background mt-1">
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>

                <AdminPanelView session={session} embedded />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
