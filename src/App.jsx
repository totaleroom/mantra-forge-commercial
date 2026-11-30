import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import MantraLanding from './MantraLanding';
import SeoHead from './components/SeoHead';
import { authClient } from './lib/auth-client';
import { AppSettingsProvider } from './context/AppSettingsContext';
import CommandPalette from './components/Common/CommandPalette';
import { isSuperAdmin } from './data/settingsConstants';

const StudioV3Shell = lazy(() => import('./components/studio-v3/StudioV3Shell'));
const DocumentationView = lazy(() => import('./views/DocumentationView'));
const AdminPanelView = lazy(() => import('./components/admin/AdminPanelView'));

function ViewLoadingFallback({ label = 'Memuat…' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="font-mono-code text-xs text-secondary tracking-wider">{label}</p>
    </div>
  );
}

function resolveViewFromLocation() {
  if (typeof window === 'undefined') return 'landing';
  const pathname = window.location.pathname;
  const params = new URLSearchParams(window.location.search);

  if (pathname === '/reset-password' || params.has('token')) return 'reset-password';
  if (pathname === '/studio' || pathname === '/studio-v2' || pathname === '/workspace' || pathname === '/editor') {
    return 'studio';
  }
  if (pathname === '/admin') return 'admin';
  if (pathname === '/docs') return 'docs';
  if (pathname === '/signin' || pathname === '/auth') return 'signin';
  if (pathname === '/signup') return 'signup';
  if (pathname === '/forgot-password') return 'forgot-password';
  return 'landing';
}

export default function App() {
  const [view, setView] = useState(resolveViewFromLocation);
  const { data: session, isPending } = authClient.useSession();

  // Auth form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isFreshAuthDb, setIsFreshAuthDb] = useState(false);

  // Admin Override states
  const [adminEmail, setAdminEmail] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  // Forgot / Reset Password states
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const navigateTo = useCallback((nextView, path) => {
    if (typeof window !== 'undefined' && path) {
      window.history.pushState(null, '', path);
    }
    setView(nextView);
  }, []);

  const openStudio = useCallback(
    (scenarioId) => {
      const target = scenarioId ? `/studio?demo=${encodeURIComponent(scenarioId)}` : '/studio';
      navigateTo('studio', target);
    },
    [navigateTo]
  );

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => setView(resolveViewFromLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Global Command Palette (Ctrl/Cmd + K) & Admin Override (Ctrl+Shift+A)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setView('admin-override');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activeView = session && (view === 'signin' || view === 'signup') ? 'studio' : view;

  // Keep browser URL synced when an authenticated user lands on /signin or /signup
  useEffect(() => {
    if (session && (view === 'signin' || view === 'signup') && window.location.pathname !== '/studio') {
      window.history.replaceState({}, '', '/studio');
    }
  }, [session, view]);

  useEffect(() => {
    if (view !== 'signin') return undefined;
    let cancelled = false;
    fetch('/api/auth/diagnostics')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.totalUsers === 'number') {
          setIsFreshAuthDb(data.totalUsers === 0);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [view]);

  const formatAuthError = (err, fallback) => {
    const raw = String(err?.message || err?.statusText || '').trim();
    const code = String(err?.code || '').toUpperCase();
    if (code === 'INVALID_EMAIL_OR_PASSWORD' || /invalid email or password/i.test(raw)) {
      return isFreshAuthDb
        ? 'Belum ada akun terdaftar di workspace ini. Klik "Daftar akun baru" terlebih dahulu.'
        : 'Email atau password tidak cocok. Jika belum pernah mendaftar di server ini, klik "Daftar akun baru".';
    }
    if (code === 'USER_ALREADY_EXISTS' || /already exists/i.test(raw)) {
      return 'Email ini sudah terdaftar. Silakan masuk dengan password Anda.';
    }
    if (code === 'PASSWORD_TOO_SHORT' || /password.*short/i.test(raw)) {
      return 'Password minimal 8 karakter.';
    }
    if (code === 'INVALID_ORIGIN' || /invalid origin/i.test(raw)) {
      return 'Origin permintaan ditolak oleh server auth. Muat ulang halaman lalu coba kembali.';
    }
    return raw || fallback;
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await authClient.signIn.email({ email: email.trim(), password });
      if (res.error) {
        setAuthError(formatAuthError(res.error, 'Gagal masuk'));
      } else {
        navigateTo('studio', '/studio');
      }
    } catch (err) {
      setAuthError(formatAuthError(err, 'Terjadi kesalahan jaringan saat masuk'));
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await authClient.signUp.email({ email: email.trim(), password, name: name.trim() });
      if (res.error) {
        setAuthError(formatAuthError(res.error, 'Gagal mendaftar'));
      } else {
        setIsFreshAuthDb(false);
        navigateTo('studio', '/studio');
      }
    } catch (err) {
      setAuthError(formatAuthError(err, 'Terjadi kesalahan jaringan saat mendaftar'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await authClient.signOut();
    navigateTo('landing', '/');
  };

  const handleAdminOverrideSubmit = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminLoading(true);
    try {
      const API_BASE = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${API_BASE}/api/admin/verify-totp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, code: totpCode }),
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verifikasi admin gagal');
      // Server sets HttpOnly signed cookie directly — never mirror session tokens to localStorage
      window.location.href = '/studio';
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Terjadi kesalahan saat verifikasi');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotSuccess('');
    setForgotLoading(true);
    try {
      const res = await authClient.forgetPassword({
        email: forgotEmail,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (res.error) {
        setForgotError(res.error.message || 'Gagal mengirim permintaan reset');
      } else {
        setForgotSuccess('Instruksi reset password telah dibuat.');
      }
    } catch {
      setForgotError('Terjadi kesalahan tak terduga');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    if (newPassword !== confirmPassword) {
      setResetError('Konfirmasi password tidak cocok');
      return;
    }
    if (newPassword.length < 8) {
      setResetError('Password minimal 8 karakter');
      return;
    }
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setResetError('Token reset tidak ditemukan.');
      return;
    }
    setResetLoading(true);
    try {
      const res = await authClient.resetPassword({ newPassword, token });
      if (res.error) {
        setResetError(res.error.message || 'Gagal mereset password');
      } else {
        setResetSuccess('Password berhasil diperbarui. Mengalihkan ke halaman masuk...');
        window.setTimeout(() => navigateTo('signin', '/signin'), 2000);
      }
    } catch {
      setResetError('Terjadi kesalahan tak terduga');
    } finally {
      setResetLoading(false);
    }
  };

  const globalCommands = [
    { id: 'landing', name: 'Buka Landing Page', description: 'Kembali ke beranda Mantra Forge', icon: '🏠', action: () => navigateTo('landing', '/') },
    { id: 'studio', name: 'Buka Studio V3', description: 'Masuk ke workspace unified Studio V3', icon: '⚡', action: () => openStudio() },
    { id: 'docs', name: 'Buka Dokumentasi', description: 'Panduan & changelog publik Mantra Forge', icon: '📖', action: () => navigateTo('docs', '/docs') },
    {
      id: 'byok',
      name: 'Konfigurasi BYOK AI',
      description: 'Hubungkan API Key OpenAI, Anthropic, Gemini, atau OpenRouter',
      icon: '🔑',
      action: () => {
        openStudio();
        window.setTimeout(() => document.dispatchEvent(new CustomEvent('mantra-open-byok')), 120);
      },
    },
    {
      id: 'settings',
      name: 'Pengaturan Studio',
      description: 'Kelola akun, MCP, dan status sistem',
      icon: '⚙️',
      action: () => {
        openStudio();
        window.setTimeout(() => document.dispatchEvent(new CustomEvent('mantra-open-settings')), 120);
      },
    },
    ...(isSuperAdmin(session?.user)
      ? [{ id: 'admin-panel', name: 'Panel Admin & Aktivasi User', description: 'Kelola aktivasi user, role, tier, dan registry superadmin', icon: '🛡️', action: () => navigateTo('admin', '/admin') }]
      : []),
    ...(session ? [{ id: 'logout', name: 'Keluar', description: 'Akhiri sesi aktif', icon: '🚪', action: handleLogout }] : []),
  ];

  return (
    <div className="min-h-screen bg-background text-on-background font-body-md">
      <SeoHead view={activeView} />
      {isPending && ['signin', 'signup', 'admin-override', 'reset-password', 'forgot-password'].includes(activeView) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-xs" aria-live="polite" aria-busy="true">
          <p className="font-mono-code text-xs text-secondary">Memeriksa sesi…</p>
        </div>
      )}

      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        commands={globalCommands}
      />

      {activeView === 'landing' && (
        <MantraLanding
          session={session}
          onStartStudio={openStudio}
          onNavigateDocs={() => navigateTo('docs', '/docs')}
        />
      )}

      {activeView === 'studio' && (
        <Suspense fallback={<ViewLoadingFallback label="Memuat Studio V3…" />}>
          <AppSettingsProvider session={session}>
            <StudioV3Shell
              session={session}
              onNavigateLanding={() => navigateTo('landing', '/')}
              onNavigateDocs={() => navigateTo('docs', '/docs')}
              onNavigateAdmin={() => navigateTo('admin', '/admin')}
              onNavigateSignIn={() => navigateTo('signin', '/signin')}
              onLogout={handleLogout}
            />
          </AppSettingsProvider>
        </Suspense>
      )}

      {activeView === 'admin' && (
        <Suspense fallback={<ViewLoadingFallback label="Memuat Panel Admin…" />}>
          <AdminPanelView
            session={session}
            onBackStudio={() => openStudio()}
            onNavigateSignIn={() => navigateTo('signin', '/signin')}
          />
        </Suspense>
      )}

      {activeView === 'docs' && (
        <Suspense fallback={<ViewLoadingFallback label="Memuat Dokumentasi…" />}>
          <DocumentationView
            session={session}
            onBack={() => openStudio()}
          />
        </Suspense>
      )}

      {activeView === 'signin' && (
        <AuthCard
          title="Masuk ke Mantra Forge"
          subtitle="Sinkronkan Context Pack ke cloud workspace dan ekspor langsung ke GitHub."
          error={authError}
          onBack={() => navigateTo('landing', '/')}
        >
          {isFreshAuthDb && !authError && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
              Database preview ini masih kosong (0 akun). Silakan klik{' '}
              <button
                type="button"
                onClick={() => navigateTo('signup', '/signup')}
                className="font-semibold underline text-primary cursor-pointer bg-transparent border-0 p-0"
              >
                Daftar akun baru
              </button>{' '}
              untuk membuat akun pertama Anda.
            </div>
          )}
          <form onSubmit={handleSignIn} className="space-y-3.5">
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="Alamat Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
          <div className="mt-5 flex items-center justify-between text-xs text-secondary">
            <button type="button" onClick={() => navigateTo('signup', '/signup')} className="text-primary font-semibold hover:underline cursor-pointer bg-transparent border-0 p-0">
              Daftar akun baru
            </button>
            <button type="button" onClick={() => navigateTo('forgot-password', '/forgot-password')} className="hover:text-on-background cursor-pointer bg-transparent border-0 p-0">
              Lupa password?
            </button>
          </div>
        </AuthCard>
      )}

      {activeView === 'signup' && (
        <AuthCard
          title="Buat Akun Mantra Forge"
          subtitle="Simpan riwayat Context Pack dan kelola workspace tim."
          error={authError}
          onBack={() => navigateTo('landing', '/')}
        >
          <form onSubmit={handleSignUp} className="space-y-3.5">
            <input
              type="text"
              required
              autoComplete="name"
              placeholder="Nama Lengkap"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="Alamat Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="Password (minimal 8 karakter)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary hover:bg-primary-accent text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Membuat akun...' : 'Daftar Sekarang'}
            </button>
          </form>
          <div className="mt-5 text-center text-xs text-secondary">
            Sudah punya akun?{' '}
            <button type="button" onClick={() => navigateTo('signin', '/signin')} className="text-primary font-semibold hover:underline cursor-pointer bg-transparent border-0 p-0">
              Masuk
            </button>
          </div>
        </AuthCard>
      )}

      {activeView === 'forgot-password' && (
        <AuthCard
          title="Pemulihan Password"
          subtitle="Masukkan email terdaftar untuk menerima tautan reset password."
          error={forgotError}
          success={forgotSuccess}
          onBack={() => navigateTo('signin', '/signin')}
        >
          <form onSubmit={handleForgotPassword} className="space-y-3.5">
            <input
              type="email"
              required
              placeholder="Alamat Email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={forgotLoading}
              className="w-full py-2.5 rounded-lg bg-on-background text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {forgotLoading ? 'Mengirim...' : 'Kirim Tautan Reset'}
            </button>
          </form>
        </AuthCard>
      )}

      {activeView === 'reset-password' && (
        <AuthCard
          title="Atur Ulang Password"
          subtitle="Masukkan password baru untuk akun Anda."
          error={resetError}
          success={resetSuccess}
          onBack={() => navigateTo('signin', '/signin')}
        >
          <form onSubmit={handleResetPassword} className="space-y-3.5">
            <input
              type="password"
              required
              placeholder="Password Baru (min 8 karakter)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <input
              type="password"
              required
              placeholder="Konfirmasi Password Baru"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={resetLoading}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {resetLoading ? 'Menyimpan...' : 'Perbarui Password'}
            </button>
          </form>
        </AuthCard>
      )}

      {activeView === 'admin-override' && (
        <AuthCard
          title="Akses Admin"
          subtitle="Verifikasi kredensial superadmin melalui TOTP atau kunci admin."
          error={adminError}
          onBack={() => navigateTo('landing', '/')}
        >
          <form onSubmit={handleAdminOverrideSubmit} className="space-y-3.5">
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="Email Superadmin"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm outline-none focus:border-primary"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Kode TOTP / Kunci Admin"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-museum-gray bg-background text-sm font-mono-code outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={adminLoading}
              className="w-full py-2.5 rounded-lg bg-on-background text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {adminLoading ? 'Memverifikasi...' : 'Masuk Superadmin'}
            </button>
          </form>
        </AuthCard>
      )}
    </div>
  );
}

function AuthCard({ title, subtitle, error, success, onBack, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-background">
      <div className="w-full max-w-md bg-surface-container-lowest border border-museum-gray rounded-2xl p-7">
        <div className="font-mono-code text-[11px] uppercase tracking-wider text-primary font-semibold mb-2">
          Mantra Forge
        </div>
        <h1 className="font-display-xl text-2xl font-bold text-on-background mb-1.5">{title}</h1>
        <p className="text-xs text-secondary mb-6 leading-relaxed">{subtitle}</p>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
            {success}
          </div>
        )}

        {children}

        <div className="mt-6 pt-4 border-t border-museum-gray">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-mono-code text-secondary hover:text-primary cursor-pointer bg-transparent border-0 p-0"
          >
            ← Kembali
          </button>
        </div>
      </div>
    </div>
  );
}
