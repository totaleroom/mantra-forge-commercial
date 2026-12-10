import { Tabs } from '@base-ui/react/tabs';
import { Link, createFileRoute } from '@tanstack/react-router';
import {
  Activity,
  ArrowLeft,
  Bug,
  Network,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BrandLogo } from '../components/ui/BrandLogo.js';
import { useAuth } from '../context/AuthContext.js';
import { orpc } from '../lib/orpc.js';

export const Route = createFileRoute('/admin')({
  component: AdminPage,
});

interface TelemetryData {
  totalUsers: number;
  totalWorkspaces: number;
  totalPacks: number;
  totalPresets: number;
  activePreviews: number;
  averageLatencyMs: number;
  rateLimitGenerationsPerDay: number;
  activeConnections: number;
  recentErrors24h: number;
  uptimeSec: number;
  memoryRssMB: number;
  bunVersion: string;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  subscriptionTier: string;
  isWhitelistedSuperadmin?: boolean;
}

interface SystemDagData {
  nodes: Array<{
    id: string;
    name: string;
    layer: string;
    status: string;
    latencyMs: number;
    throughput: string;
    description: string;
  }>;
  edges: Array<{ from: string; to: string; label: string }>;
}

interface EventRow {
  id: string;
  level: string;
  source: string;
  message: string;
  path?: string | null;
  createdAt: string | Date;
}

function AdminPage() {
  const { user, loading: authLoading, isSuperAdmin } = useAuth();
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [requireActivation, setRequireActivation] = useState(false);
  const [dag, setDag] = useState<SystemDagData | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [devFlagsJson, setDevFlagsJson] = useState('');
  const [tierFeaturesJson, setTierFeaturesJson] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAllAdminData = useCallback(async () => {
    if (!isSuperAdmin) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const [statsRes, usersRes, dagRes, eventsRes, flagsRes, tierRes] = await Promise.all([
        orpc.admin.stats(),
        orpc.admin.users(),
        orpc.admin.systemDag(),
        orpc.admin.events({ limit: 80 }),
        fetch('/api/admin/dev-flags', { credentials: 'include' }).then((r) => r.json()),
        fetch('/api/admin/tier-features', { credentials: 'include' }).then((r) => r.json()),
      ]);
      setTelemetry(statsRes.telemetry as TelemetryData);
      setUsers((usersRes.users || []) as AdminUserRow[]);
      setRequireActivation(Boolean(usersRes.requireAdminActivation));
      setDag({ nodes: dagRes.nodes || [], edges: dagRes.edges || [] });
      setEvents((eventsRes.events || []) as EventRow[]);
      setDevFlagsJson(JSON.stringify(flagsRes.flags || {}, null, 2));
      setTierFeaturesJson(JSON.stringify(tierRes.features || {}, null, 2));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat konsol admin.');
    } finally {
      setBusy(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;
    void (async () => {
      try {
        const [statsRes, usersRes, dagRes, eventsRes, flagsRes, tierRes] = await Promise.all([
          orpc.admin.stats(),
          orpc.admin.users(),
          orpc.admin.systemDag(),
          orpc.admin.events({ limit: 80 }),
          fetch('/api/admin/dev-flags', { credentials: 'include' }).then((r) => r.json()),
          fetch('/api/admin/tier-features', { credentials: 'include' }).then((r) => r.json()),
        ]);
        if (cancelled) return;
        setTelemetry(statsRes.telemetry as TelemetryData);
        setUsers((usersRes.users || []) as AdminUserRow[]);
        setRequireActivation(Boolean(usersRes.requireAdminActivation));
        setDag({ nodes: dagRes.nodes || [], edges: dagRes.edges || [] });
        setEvents((eventsRes.events || []) as EventRow[]);
        setDevFlagsJson(JSON.stringify(flagsRes.flags || {}, null, 2));
        setTierFeaturesJson(JSON.stringify(tierRes.features || {}, null, 2));
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat konsol admin.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin]);

  const handleToggleUserStatus = async (u: AdminUserRow) => {
    const activate = u.accountStatus !== 'active';
    const endpoint = activate
      ? `/api/admin/users/${u.id}/activate`
      : `/api/admin/users/${u.id}/deactivate`;
    const res = await fetch(endpoint, { method: 'POST', credentials: 'include' });
    if (!res.ok) {
      setErrorMsg('Gagal mengubah status akun pengguna.');
      return;
    }
    setNotice(`Status ${u.email} diubah menjadi ${activate ? 'active' : 'suspended'}.`);
    await loadAllAdminData();
  };

  const handleUpdateRoleOrTier = async (
    userId: string,
    patch: { role?: 'member' | 'admin'; subscriptionTier?: 'free' | 'pro' | 'team' }
  ) => {
    try {
      await orpc.admin.updateUserStatus({ id: userId, ...patch });
      setNotice('Perubahan hak akses disimpan.');
      await loadAllAdminData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui pengguna.');
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    try {
      await orpc.admin.deleteUser({ id: userId });
      setNotice(`Pengguna ${email} dihapus.`);
      await loadAllAdminData();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pengguna.');
    }
  };

  const handleToggleRequireActivation = async () => {
    const next = !requireActivation;
    const res = await fetch('/api/admin/settings/activation', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requireAdminActivation: next }),
    });
    if (res.ok) {
      setRequireActivation(next);
      setNotice(`Kebijakan aktivasi admin disetel ke ${next ? 'wajib' : 'otomatis aktif'}.`);
    }
  };

  const handleClearOldEvents = async () => {
    await orpc.admin.events({ clearOld: true, limit: 80 });
    setNotice('Event log lebih dari 24 jam dibersihkan.');
    await loadAllAdminData();
  };

  const handleSaveFlags = async () => {
    setErrorMsg(null);
    try {
      const parsedFlags = JSON.parse(devFlagsJson) as Record<string, unknown>;
      const parsedTier = JSON.parse(tierFeaturesJson) as Record<string, unknown>;
      const [r1, r2] = await Promise.all([
        fetch('/api/admin/dev-flags', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsedFlags),
        }),
        fetch('/api/admin/tier-features', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsedTier),
        }),
      ]);
      if (!r1.ok || !r2.ok) throw new Error('Gagal menyimpan konfigurasi flag.');
      setNotice('Konfigurasi dev flags dan tier features disimpan.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'JSON konfigurasi tidak valid.');
    }
  };

  if (authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#fcf9f8] text-xs text-[#444748]">
        Memeriksa sesi superadmin...
      </main>
    );
  }

  if (!user || !isSuperAdmin) {
    return (
      <main className="min-h-screen museum-grid flex flex-col items-center justify-center px-4">
        <div className="max-w-md rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-7 text-center space-y-4 shadow-sm">
          <ShieldAlert className="mx-auto h-8 w-8 text-[#FF4400]" />
          <h1 className="text-xl font-bold text-[#1c1b1b]">Akses Terbatas Superadmin</h1>
          <p className="text-xs text-[#444748]">
            {user
              ? `Akun ${user.email} tidak memiliki peran admin untuk membuka konsol operasi.`
              : 'Masuk terlebih dahulu menggunakan akun superadmin terdaftar.'}
          </p>
          <div className="flex justify-center gap-2">
            {!user && (
              <Link
                to="/signin"
                className="rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white"
              >
                Masuk Akun
              </Link>
            )}
            <Link
              to="/studio"
              search={{ demo: 'saas-crm' }}
              className="rounded-xl border border-[#eae7e7] px-4 py-2 text-xs font-semibold text-[#1c1b1b]"
            >
              Kembali ke Studio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#fcf9f8] text-[#1c1b1b]">
      <header className="sticky top-0 z-20 border-b border-[#eae7e7] bg-[#fcf9f8]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/">
              <BrandLogo />
            </Link>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#1c1b1b] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FF4400]" />
              Admin Cockpit
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadAllAdminData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#eae7e7] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c1b1b] hover:bg-[#f0eded]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
            <Link
              to="/studio"
              search={{ demo: 'saas-crm' }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#FF4400] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[#b91c1c]/30 bg-[#b91c1c]/10 px-4 py-2.5 text-xs text-[#b91c1c]"
          >
            {errorMsg}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="rounded-xl border border-[#15803d]/30 bg-[#15803d]/10 px-4 py-2.5 text-xs text-[#15803d]"
          >
            {notice}
          </div>
        )}

        <Tabs.Root defaultValue="telemetry" className="space-y-4">
          <Tabs.List className="flex flex-wrap gap-1 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-1.5">
            <Tabs.Tab
              value="telemetry"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Activity className="h-3.5 w-3.5" />
              Telemetri
            </Tabs.Tab>
            <Tabs.Tab
              value="users"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Users className="h-3.5 w-3.5" />
              Pengguna ({users.length})
            </Tabs.Tab>
            <Tabs.Tab
              value="dag"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Network className="h-3.5 w-3.5" />
              System DAG
            </Tabs.Tab>
            <Tabs.Tab
              value="events"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Bug className="h-3.5 w-3.5" />
              Bug Traps ({events.length})
            </Tabs.Tab>
            <Tabs.Tab
              value="flags"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#444748] data-[selected]:bg-[#1c1b1b] data-[selected]:text-white"
            >
              <Sliders className="h-3.5 w-3.5" />
              Feature Flags
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="telemetry" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {telemetry &&
              [
                { label: 'Total Pengguna', value: telemetry.totalUsers },
                { label: 'Total Context Pack', value: telemetry.totalPacks },
                { label: 'Preview 24 Jam Aktif', value: telemetry.activePreviews },
                { label: 'Sesi Aktif', value: telemetry.activeConnections },
                { label: 'Generasi 24 Jam', value: telemetry.rateLimitGenerationsPerDay },
                { label: 'Error 24 Jam', value: telemetry.recentErrors24h },
                { label: 'Memori RSS (MB)', value: telemetry.memoryRssMB },
                { label: 'Runtime Bun', value: telemetry.bunVersion },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-5"
                >
                  <div className="text-xs text-[#6b6969]">{card.label}</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#1c1b1b]">
                    {card.value}
                  </div>
                </div>
              ))}
          </Tabs.Panel>

          <Tabs.Panel value="users" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4 text-xs">
              <div>
                <div className="font-bold text-[#1c1b1b]">Aktivasi Pendaftar Baru</div>
                <div className="text-[#444748]">
                  Saat aktif, pendaftar baru berstatus pending hingga diaktifkan admin.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleRequireActivation()}
                className={`rounded-xl px-3.5 py-2 font-semibold ${
                  requireActivation
                    ? 'bg-[#FF4400] text-white'
                    : 'border border-[#eae7e7] bg-[#fcf9f8] text-[#1c1b1b]'
                }`}
              >
                {requireActivation ? 'Wajib Approval Admin: ON' : 'Wajib Approval Admin: OFF'}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#eae7e7] bg-[#ffffff]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#f0eded] bg-[#fcf9f8] font-mono text-[11px] uppercase text-[#444748]">
                  <tr>
                    <th className="px-4 py-3">Pengguna</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Tier</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f6f3f2]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1c1b1b]">{u.name || 'No Name'}</div>
                        <div className="font-mono text-[11px] text-[#6b6969]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          onChange={(e) =>
                            void handleUpdateRoleOrTier(u.id, {
                              role: e.target.value as 'member' | 'admin',
                            })
                          }
                          className="rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-2 py-1 text-xs"
                        >
                          <option value="member">member</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Tier for ${u.email}`}
                          value={u.subscriptionTier || 'free'}
                          onChange={(e) =>
                            void handleUpdateRoleOrTier(u.id, {
                              subscriptionTier: e.target.value as 'free' | 'pro' | 'team',
                            })
                          }
                          className="rounded-lg border border-[#eae7e7] bg-[#fcf9f8] px-2 py-1 text-xs"
                        >
                          <option value="free">free</option>
                          <option value="pro">pro</option>
                          <option value="team">team</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            u.accountStatus === 'active'
                              ? 'bg-[#15803d]/10 text-[#15803d]'
                              : 'bg-[#b91c1c]/10 text-[#b91c1c]'
                          }`}
                        >
                          {u.accountStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleUserStatus(u)}
                            className="rounded-lg border border-[#eae7e7] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#f0eded]"
                          >
                            {u.accountStatus === 'active' ? 'Suspend' : 'Aktifkan'}
                          </button>
                          {!u.isWhitelistedSuperadmin && u.id !== user.id && (
                            <button
                              type="button"
                              aria-label={`Hapus ${u.email}`}
                              onClick={() => void handleDeleteUser(u.id, u.email)}
                              className="rounded-lg border border-[#eae7e7] p-1 text-[#b91c1c] hover:bg-[#f0eded]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tabs.Panel>

          <Tabs.Panel value="dag" className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              {dag?.nodes.map((node) => (
                <div
                  key={node.id}
                  className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-[#FF4400]">
                      {node.layer}
                    </span>
                    <span className="font-mono text-[10px] text-[#15803d]">{node.status}</span>
                  </div>
                  <div className="text-xs font-bold text-[#1c1b1b]">{node.name}</div>
                  <p className="text-[11px] text-[#444748]">{node.description}</p>
                  <div className="pt-1 font-mono text-[10px] text-[#6b6969]">{node.throughput}</div>
                </div>
              ))}
            </div>
          </Tabs.Panel>

          <Tabs.Panel value="events" className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleClearOldEvents()}
                className="rounded-xl border border-[#eae7e7] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#f0eded]"
              >
                Bersihkan Log Lama (&gt;24 jam)
              </button>
            </div>
            <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] divide-y divide-[#f6f3f2]">
              {events.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6b6969]">
                  Tidak ada catatan error.
                </div>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="p-3.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[10px]">
                        <span className="rounded bg-[#f0eded] px-1.5 py-0.5 font-semibold uppercase text-[#1c1b1b]">
                          {ev.level}
                        </span>
                        <span className="text-[#FF4400]">{ev.source}</span>
                        {ev.path && <span className="text-[#6b6969]">{ev.path}</span>}
                      </div>
                      <span className="font-mono text-[10px] text-[#6b6969]">
                        {new Date(ev.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <p className="text-[#1c1b1b]">{ev.message}</p>
                  </div>
                ))
              )}
            </div>
          </Tabs.Panel>

          <Tabs.Panel value="flags" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4 space-y-2">
                <label htmlFor="dev-flags-json" className="block text-xs font-bold text-[#1c1b1b]">
                  Dev Flags (JSON)
                </label>
                <textarea
                  id="dev-flags-json"
                  rows={14}
                  value={devFlagsJson}
                  onChange={(e) => setDevFlagsJson(e.target.value)}
                  className="w-full rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3 font-mono text-[11px]"
                />
              </div>

              <div className="rounded-2xl border border-[#eae7e7] bg-[#ffffff] p-4 space-y-2">
                <label
                  htmlFor="tier-features-json"
                  className="block text-xs font-bold text-[#1c1b1b]"
                >
                  Tier Features Matrix (JSON)
                </label>
                <textarea
                  id="tier-features-json"
                  rows={14}
                  value={tierFeaturesJson}
                  onChange={(e) => setTierFeaturesJson(e.target.value)}
                  className="w-full rounded-xl border border-[#eae7e7] bg-[#fcf9f8] p-3 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleSaveFlags()}
                className="rounded-xl bg-[#FF4400] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF5511]"
              >
                Simpan Konfigurasi Flags
              </button>
            </div>
          </Tabs.Panel>
        </Tabs.Root>
      </main>
    </div>
  );
}
