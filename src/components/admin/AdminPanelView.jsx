import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Users,
  UserCheck,
  UserX,
  Clock,
  Search,
  RefreshCw,
  Trash2,
  ArrowLeft,
  Activity,
  Bug,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { isSuperAdmin } from '../../data/settingsConstants';
import HealthDiagnosticsPanel from '../SettingsModal/HealthDiagnosticsPanel';
import LogsBugTrapPanel from '../SettingsModal/LogsBugTrapPanel';

const STATUS_LABELS = {
  active: { label: 'Aktif', cls: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
  pending: { label: 'Menunggu Aktivasi', cls: 'text-amber-800 bg-amber-50 border-amber-200' },
  suspended: { label: 'Ditangguhkan', cls: 'text-red-800 bg-red-50 border-red-200' },
};

export default function AdminPanelView({
  session,
  onBackStudio,
  onNavigateSignIn,
  embedded = false,
}) {
  const user = session?.user || null;
  const admin = isSuperAdmin(user);

  const [tab, setTab] = useState('users'); // 'users' | 'diagnostics' | 'logs'
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, pending: 0, suspended: 0, admins: 0 });
  const [superadminRegistry, setSuperadminRegistry] = useState([]);
  const [requireActivation, setRequireActivation] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState('');
  const [togglingPolicy, setTogglingPolicy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchUsers = useCallback(async () => {
    if (!admin) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat daftar pengguna.');
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.superadminRegistry)) setSuperadminRegistry(data.superadminRegistry);
      setRequireActivation(Boolean(data.requireAdminActivation));
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Gagal memuat data admin.' });
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchUsers]);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const handleToggleActivationPolicy = async () => {
    setTogglingPolicy(true);
    try {
      const next = !requireActivation;
      const res = await fetch('/api/admin/settings/activation', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MantraStudio' },
        body: JSON.stringify({ requireAdminActivation: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah kebijakan aktivasi.');
      setRequireActivation(Boolean(data.requireAdminActivation));
      showToast(
        'success',
        next
          ? 'Mode Aktivasi Manual aktif: pendaftar baru akan berstatus Menunggu Aktivasi sampai disetujui admin.'
          : 'Mode Aktivasi Otomatis aktif: pendaftar baru langsung aktif.',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui pengaturan.');
    } finally {
      setTogglingPolicy(false);
    }
  };

  const handleQuickStatus = async (targetUser, action) => {
    setBusyUserId(targetUser.id);
    try {
      const endpoint =
        action === 'activate'
          ? `/api/admin/users/${encodeURIComponent(targetUser.id)}/activate`
          : `/api/admin/users/${encodeURIComponent(targetUser.id)}/deactivate`;
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MantraStudio' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status akun.');
      showToast(
        'success',
        action === 'activate'
          ? `Akun ${targetUser.email} berhasil diaktifkan.`
          : `Akun ${targetUser.email} berhasil ditangguhkan.`,
      );
      await fetchUsers();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status user.');
    } finally {
      setBusyUserId('');
    }
  };

  const handleUpdateUserField = async (targetUser, patch) => {
    setBusyUserId(targetUser.id);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUser.id)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MantraStudio' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memperbarui user.');
      showToast('success', `Perubahan untuk ${targetUser.email} tersimpan.`);
      await fetchUsers();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui user.');
    } finally {
      setBusyUserId('');
    }
  };

  const handleDeleteUser = async (targetUser) => {
    setBusyUserId(targetUser.id);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUser.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'MantraStudio' },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus user.');
      showToast('success', `User ${targetUser.email} telah dihapus.`);
      await fetchUsers();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menghapus user.');
    } finally {
      setBusyUserId('');
    }
  };

  const filteredUsers = users.filter((u) => {
    const st = u.accountStatus || 'active';
    if (statusFilter !== 'all' && st !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.role || '').toLowerCase().includes(q)
    );
  });

  if (!user) {
    return (
      <div className={embedded ? 'p-4' : 'min-h-screen flex items-center justify-center bg-background p-6'}>
        <div className="max-w-md w-full bg-surface-container-lowest border border-museum-gray rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-primary font-mono-code text-xs font-semibold uppercase">
            <Lock className="w-4 h-4" />
            <span>Akses Admin Terlindungi</span>
          </div>
          <h1 className="font-display-xl text-xl font-bold text-on-background">Masuk sebagai Superadmin</h1>
          <p className="text-xs text-secondary leading-relaxed">
            Panel Admin dan aktivasi pengguna hanya tersedia untuk akun Superadmin terverifikasi (seperti <code>yuradhyan@gmail.com</code>).
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onNavigateSignIn}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold cursor-pointer"
            >
              Masuk / Daftar Superadmin
            </button>
            {onBackStudio && (
              <button
                type="button"
                onClick={onBackStudio}
                className="px-3.5 py-2 rounded-lg border border-museum-gray bg-background text-xs font-medium text-on-background cursor-pointer"
              >
                Kembali ke Studio
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className={embedded ? 'p-4' : 'min-h-screen flex items-center justify-center bg-background p-6'}>
        <div className="max-w-md w-full bg-surface-container-lowest border border-museum-gray rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-mono-code text-xs font-semibold uppercase">
            <AlertTriangle className="w-4 h-4" />
            <span>403 · Akses Ditolak</span>
          </div>
          <h1 className="font-display-xl text-xl font-bold text-on-background">Hanya untuk Admin / Superadmin</h1>
          <p className="text-xs text-secondary leading-relaxed">
            Akun <strong>{user.email}</strong> berstatus <code>{user.role || 'member'}</code> dan tidak memiliki hak akses Panel Admin.
          </p>
          {onBackStudio && (
            <button
              type="button"
              onClick={onBackStudio}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-on-background text-white text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Studio V3</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-4' : 'min-h-screen bg-background text-on-background flex flex-col'}>
      {!embedded && (
        <header className="sticky top-0 z-30 h-14 bg-surface border-b border-museum-gray px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackStudio}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest hover:border-primary text-xs font-medium text-on-background cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Studio V3</span>
            </button>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <span className="font-display-xl font-bold text-sm tracking-tight">
                Mantra Forge · Admin &amp; Aktivasi User
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:inline font-mono-code text-[11px] text-secondary">
              {user.email} · <strong className="text-primary uppercase">SUPERADMIN</strong>
            </span>
            <button
              type="button"
              onClick={fetchUsers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-museum-gray bg-surface-container-lowest hover:border-primary text-xs font-semibold text-on-background cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-primary' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </header>
      )}

      <main className={embedded ? 'space-y-4' : 'max-w-7xl mx-auto w-full px-4 lg:px-8 py-6 space-y-5 flex-1'}>
        {!embedded && (
          <div className="flex flex-wrap items-center gap-1 bg-surface-container p-1 rounded-lg border border-museum-gray w-fit">
            {[
              { id: 'users', label: 'Manajemen & Aktivasi User', icon: Users },
              { id: 'diagnostics', label: 'Health & Diagnostics', icon: Activity },
              { id: 'logs', label: 'Logs & Bug Trap', icon: Bug },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-surface-container-lowest text-on-background border border-museum-gray font-semibold'
                      : 'text-secondary hover:text-on-background'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-primary" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`px-4 py-2.5 rounded-lg border text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {(tab === 'users' || embedded) && (
          <>
            {/* KPI Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Total User', value: summary.total, icon: Users, tone: 'text-on-background' },
                { label: 'Aktif', value: summary.active, icon: UserCheck, tone: 'text-emerald-700' },
                { label: 'Menunggu Aktivasi', value: summary.pending, icon: Clock, tone: 'text-amber-700' },
                { label: 'Ditangguhkan', value: summary.suspended, icon: UserX, tone: 'text-red-700' },
                { label: 'Admin / Superadmin', value: summary.admins, icon: Shield, tone: 'text-primary' },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="bg-surface-container-lowest border border-museum-gray rounded-xl p-3.5">
                    <div className="flex items-center justify-between text-[10px] font-mono-code uppercase text-secondary">
                      <span>{stat.label}</span>
                      <Icon className="w-3.5 h-3.5 opacity-70" />
                    </div>
                    <div className={`text-2xl font-bold font-mono-code tabular-nums mt-1 ${stat.tone}`}>
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Activation Policy + Superadmin Registry */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest border border-museum-gray rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-xs font-bold text-on-background">
                    Kebijakan Aktivasi Pendaftar Baru
                  </div>
                  <p className="text-[11px] text-secondary leading-relaxed">
                    Jika diaktifkan, setiap user baru yang mendaftar akan berstatus <strong>Menunggu Aktivasi (pending)</strong> dan belum dapat mengakses endpoint cloud/workspace sampai Anda klik <strong>Aktifkan</strong> di tabel bawah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleActivationPolicy}
                  disabled={togglingPolicy}
                  data-testid="toggle-require-activation"
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    requireActivation
                      ? 'bg-primary text-white border-primary hover:bg-primary-accent'
                      : 'bg-background text-on-background border-museum-gray hover:border-primary'
                  }`}
                >
                  {togglingPolicy
                    ? 'Menyimpan...'
                    : requireActivation
                      ? 'Aktivasi Manual: AKTIF'
                      : 'Aktivasi Manual: NONAKTIF'}
                </button>
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest border border-museum-gray rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-on-background">
                  <Shield className="w-3.5 h-3.5 text-primary" />
                  <span>Registry Superadmin Terdaftar</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {superadminRegistry.map((item) => {
                    const emailStr = typeof item === 'string' ? item : String(item?.email || '');
                    const isRegistered = typeof item === 'string' ? true : Boolean(item?.registered);
                    const isActive = typeof item === 'string' ? true : Boolean(item?.active);
                    return (
                      <span
                        key={emailStr}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-museum-gray bg-background font-mono-code text-[11px] text-on-background"
                      >
                        <CheckCircle2 className={`w-3 h-3 ${isActive ? 'text-emerald-600' : 'text-amber-600'}`} />
                        <span>{emailStr}</span>
                        <span className={`text-[10px] ${isActive ? 'text-emerald-700' : 'text-secondary'}`}>
                          {isActive ? '· Aktif' : isRegistered ? '· Terdaftar' : '· Siap Auto-Admin'}
                        </span>
                      </span>
                    );
                  })}
                </div>
                <p className="text-[11px] text-secondary">
                  Akun dalam daftar ini otomatis berstatus <code>admin</code> + <code>active</code> saat mendaftar atau masuk.
                </p>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="bg-surface-container-lowest border border-museum-gray rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-museum-gray bg-surface flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari email, nama, atau role..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-museum-gray bg-background text-xs text-on-background outline-none focus:border-primary"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: `Semua (${summary.total})` },
                    { id: 'active', label: `Aktif (${summary.active})` },
                    { id: 'pending', label: `Pending (${summary.pending})` },
                    { id: 'suspended', label: `Ditangguhkan (${summary.suspended})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        statusFilter === f.id
                          ? 'bg-on-background text-white font-semibold'
                          : 'bg-background border border-museum-gray text-secondary hover:text-on-background'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-museum-gray bg-surface/60 text-[11px] font-mono-code uppercase text-secondary">
                      <th className="py-2.5 px-4">Pengguna</th>
                      <th className="py-2.5 px-3">Status Akun</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Tier</th>
                      <th className="py-2.5 px-3">Workspace / Pack</th>
                      <th className="py-2.5 px-4 text-right">Aksi Aktivasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-museum-gray/70">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-secondary">
                          {loading ? 'Memuat daftar pengguna...' : 'Tidak ada pengguna yang cocok dengan filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const stKey = u.accountStatus || 'active';
                        const stMeta = STATUS_LABELS[stKey] || STATUS_LABELS.active;
                        const isBusy = busyUserId === u.id;
                        const isProtected = Boolean(u.isWhitelistedSuperadmin);
                        return (
                          <tr key={u.id} className="hover:bg-background/60">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-on-background flex items-center gap-1.5">
                                <span>{u.name || 'Tanpa Nama'}</span>
                                {isProtected && (
                                  <span className="font-mono-code text-[10px] text-primary font-semibold">
                                    SUPERADMIN
                                  </span>
                                )}
                              </div>
                              <div className="font-mono-code text-[11px] text-secondary">{u.email}</div>
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border font-mono-code text-[10px] font-semibold ${stMeta.cls}`}
                              >
                                {stMeta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <select
                                aria-label={`Role untuk ${u.email}`}
                                value={u.role || 'member'}
                                disabled={isBusy || isProtected}
                                onChange={(e) => handleUpdateUserField(u, { role: e.target.value })}
                                className="px-2 py-1 rounded border border-museum-gray bg-background text-xs font-mono-code disabled:opacity-50"
                              >
                                <option value="member">member</option>
                                <option value="admin">admin</option>
                              </select>
                            </td>
                            <td className="py-3 px-3">
                              <select
                                aria-label={`Tier untuk ${u.email}`}
                                value={u.subscriptionTier || 'free'}
                                disabled={isBusy}
                                onChange={(e) => handleUpdateUserField(u, { subscriptionTier: e.target.value })}
                                className="px-2 py-1 rounded border border-museum-gray bg-background text-xs font-mono-code disabled:opacity-50"
                              >
                                <option value="free">free</option>
                                <option value="pro">pro</option>
                                <option value="team">team</option>
                              </select>
                            </td>
                            <td className="py-3 px-3 font-mono-code text-[11px] text-secondary tabular-nums">
                              {u._count?.memberships ?? u._count?.workspaces ?? 0} ws · {u._count?.presets ?? u._count?.packs ?? 0} preset
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                {stKey !== 'active' ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleQuickStatus(u, 'activate')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                                  >
                                    <UserCheck className="w-3 h-3" />
                                    <span>Aktifkan</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy || isProtected}
                                    onClick={() => handleQuickStatus(u, 'deactivate')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                                    title={isProtected ? 'Superadmin terdaftar tidak dapat ditangguhkan' : 'Tangguhkan akun'}
                                  >
                                    <UserX className="w-3 h-3" />
                                    <span>Tangguhkan</span>
                                  </button>
                                )}

                                {!isProtected && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteUser(u)}
                                    className="p-1.5 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer disabled:opacity-40"
                                    title={`Hapus ${u.email}`}
                                    aria-label={`Hapus ${u.email}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {!embedded && tab === 'diagnostics' && (
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5">
            <HealthDiagnosticsPanel />
          </div>
        )}

        {!embedded && tab === 'logs' && (
          <div className="bg-surface-container-lowest border border-museum-gray rounded-xl p-5">
            <LogsBugTrapPanel isAdmin={admin} />
          </div>
        )}
      </main>
    </div>
  );
}
