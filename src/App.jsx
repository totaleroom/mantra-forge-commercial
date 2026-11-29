import { useState, useEffect, lazy, Suspense } from 'react'
import MantraLanding from './MantraLanding'
import SeoHead from './components/SeoHead'
import { authClient, SESSION_COOKIE_NAME } from './lib/auth-client'
import { AppSettingsProvider } from './context/AppSettingsContext'
import CommandPalette from './components/Common/CommandPalette'
import FloatingProgressWidget from './components/FloatingProgressWidget'

const AIContextForge = lazy(() => import('./AIContextForge'))
const DocumentationView = lazy(() => import('./views/DocumentationView'))
const StudioV2Layout = lazy(() => import('./components/studio/StudioV2Layout'))

function ViewLoadingFallback({ label = 'Loading…' }) {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="font-mono-code text-[12px] text-secondary tracking-widest">{label}</p>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState(() => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      if (pathname === '/editor' || pathname === '/workspace') {
        return 'workspace';
      }
      if (pathname === '/landing') {
        return 'landing';
      }
      // Studio V2 is the primary autonomous engine; workspace handles deep stack selection and code editing
      const saved = localStorage.getItem('mantra_app_view');
      if (saved && ['workspace', 'studio-v2', 'signin', 'signup', 'forgot-password', 'docs'].includes(saved)) {
        return saved;
      }
      return 'studio-v2';
    }
    return 'studio-v2';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mantra_app_view', view);
    }
  }, [view]);

  const { data: session, isPending } = authClient.useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPasswordSignIn, setShowPasswordSignIn] = useState(false)
  const [showPasswordSignUp, setShowPasswordSignUp] = useState(false)

  // Admin Override States
  const [adminEmail, setAdminEmail] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [adminError, setAdminError] = useState('')
  const [adminLoading, setAdminLoading] = useState(false)

  // Forgot/Reset Password states
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotSuccess, setForgotSuccess] = useState('')
  const [forgotError, setForgotError] = useState('')
  const [forgotLoading, setForgotLoading] = useState(false)
  const [devResetLink, setDevResetLink] = useState('')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetLoading, setResetLoading] = useState(false)

  // Query parameter bypass token auto-login & password reset check
  useEffect(() => {
    const shouldRedirect = localStorage.getItem("mantra-redirect-workspace");
    if (shouldRedirect === "true") {
      localStorage.removeItem("mantra-redirect-workspace");
      setView("workspace");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const token = params.get("session_token");
    if (token) {
      document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax${import.meta.env.PROD ? '; Secure' : ''}`;
      localStorage.setItem(SESSION_COOKIE_NAME, token);
      params.delete("session_token");
      const newRelativePathQuery = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
      window.history.replaceState(null, '', newRelativePathQuery);
      window.location.reload();
      return;
    }

    if (window.location.pathname === '/studio-v2') {
      setView('studio-v2');
      return;
    }

    if (window.location.pathname === '/reset-password' || params.has('token')) {
      setView('reset-password');
    }
  }, []);

  // Listen to popstate for navigation between Studio V2, workspace, and landing
  useEffect(() => {
    const handlePopState = () => {
      const pathname = window.location.pathname;
      if (pathname === '/studio-v2' || pathname === '/') {
        setView('studio-v2');
      } else if (pathname === '/workspace' || pathname === '/legacy-workspace') {
        setView('workspace');
      } else if (pathname === '/landing') {
        setView('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Global Command Palette Shortcut (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (document.body.dataset.mantraWorkspaceEditor) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Keyboard shortcut Ctrl+Shift+A to open emergency admin override view
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setView('admin-override');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Redirect authenticated users to workspace if they try to access auth pages
  useEffect(() => {
    if (session && (view === 'signin' || view === 'signup')) {
      setView('workspace')
    }
  }, [session, view])

  // Workspace allows guest exploration of stack/editor with full features, gating only cloud sync
  useEffect(() => {
    // Keep guest session enabled so users can freely explore stacks, edit files, and build
  }, [isPending, session, view])

  const handleSignIn = async (e) => {
    e.preventDefault()
    setAuthError('')
    setLoading(true)
    try {
      const res = await authClient.signIn.email({
        email,
        password,
      })
      if (res.error) {
        setAuthError(res.error.message || 'Failed to sign in')
      } else {
        setView('workspace')
      }
    } catch (err) {
      setAuthError('An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleSignUp = async (e) => {
    e.preventDefault()
    setAuthError('')
    setLoading(true)
    try {
      const res = await authClient.signUp.email({
        email,
        password,
        name,
      })
      if (res.error) {
        setAuthError(res.error.message || 'Failed to register')
      } else {
        setView('workspace')
      }
    } catch (err) {
      setAuthError('An unexpected error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await authClient.signOut()
    localStorage.removeItem(SESSION_COOKIE_NAME)
    localStorage.removeItem("mantra-admin-override")
    setView('landing')
  }

  const handleAdminOverrideSubmit = async (e) => {
    e.preventDefault()
    setAdminError('')
    setAdminLoading(true)
    try {
      const API_BASE = import.meta.env.VITE_API_URL || "";
      const res = await fetch(`${API_BASE}/api/admin/verify-totp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, code: totpCode }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Bypass verification failed');
      }

      // Server sets HttpOnly session cookie; optional client mirror for dev tooling only.
      if (data.signedToken) {
        document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(data.signedToken)}; path=/; max-age=604800; SameSite=Lax${import.meta.env.PROD ? '; Secure' : ''}`;
        localStorage.setItem(SESSION_COOKIE_NAME, data.signedToken);
      } else if (data.token) {
        document.cookie = `${SESSION_COOKIE_NAME}=${data.token}; path=/; max-age=604800; SameSite=Lax${import.meta.env.PROD ? '; Secure' : ''}`;
        localStorage.setItem(SESSION_COOKIE_NAME, data.token);
      }

      localStorage.setItem("mantra-admin-override", "true");
      localStorage.setItem("mantra-redirect-workspace", "true");
      setView('workspace');
      window.location.reload();
    } catch (err) {
      setAdminError(err.message || 'An unexpected error occurred during override');
    } finally {
      setAdminLoading(false);
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault()
    setForgotError('')
    setForgotSuccess('')
    setForgotLoading(true)
    setDevResetLink('')

    try {
      const res = await authClient.forgetPassword({
        email: forgotEmail,
        redirectTo: window.location.origin + '/reset-password',
      })

      if (res.error) {
        setForgotError(res.error.message || 'Failed to submit request')
      } else {
        setForgotSuccess('Instructions to reset your password have been generated.')
        
        // Fetch the last reset link in dev mode so the user can easily click it!
        try {
          const API_BASE = import.meta.env.VITE_API_URL || "";
          const devRes = await fetch(`${API_BASE}/api/dev/last-reset-link`);
          const devData = await devRes.json();
          if (devData.lastResetLink) {
            setDevResetLink(devData.lastResetLink);
          }
        } catch (err) {
          console.warn('Could not fetch last reset link:', err);
        }
      }
    } catch (err) {
      setForgotError('An unexpected error occurred')
    } finally {
      setForgotLoading(false)
    }
  }

  const handleResetPassword = async (e) => {
    e.preventDefault()
    setResetError('')
    setResetSuccess('')
    
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match')
      return
    }

    if (newPassword.length < 8) {
      setResetError('Password must be at least 8 characters long')
      return
    }

    setResetLoading(true)
    try {
      const params = new URLSearchParams(window.location.search)
      const token = params.get('token')

      if (!token) {
        setResetError('Invalid or missing password reset token. Please request a new link.')
        setResetLoading(false)
        return
      }

      const res = await authClient.resetPassword({
        newPassword,
        token
      })

      if (res.error) {
        setResetError(res.error.message || 'Failed to reset password')
      } else {
        setResetSuccess('Your password has been reset successfully! Redirecting to sign in...')
        setTimeout(() => {
          setView('signin')
          // Clean up URL parameters
          window.history.replaceState(null, '', window.location.origin + window.location.pathname);
          setNewPassword('')
          setConfirmPassword('')
          setResetSuccess('')
        }, 3000)
      }
    } catch (err) {
      setResetError('An unexpected error occurred')
    } finally {
      setResetLoading(false)
    }
  }

  const globalCommands = [
    { id: 'home', name: 'Go to Dashboard', description: 'Return to the main workspace page', icon: '🏠', action: () => setView('workspace') },
    { id: 'history', name: 'View History', description: 'See your past generated context packs', icon: '📁', action: () => { setView('workspace'); setTimeout(() => document.dispatchEvent(new CustomEvent('mantra-open-history')), 100); } },
    { id: 'new', name: 'New Context Pack', description: 'Start a new generation session', icon: '✨', action: () => setView('workspace') },
    { id: 'settings', name: 'Open Settings & Preferences', description: 'Configure AI models and API keys', icon: '⚙️', action: () => { setView('workspace'); setTimeout(() => document.dispatchEvent(new CustomEvent('mantra-open-settings')), 100); } },
    { id: 'logout', name: 'Sign Out', description: 'End your current session', icon: '🚪', action: () => handleLogout() },
    { id: 'studio-v2', name: 'Studio V2 (Primary Autonomous Builder)', description: 'Launch the primary live agentic builder studio', icon: '⚡', action: () => { window.history.pushState(null, '', '/'); setView('studio-v2'); } },
    { id: 'workspace', name: 'Legacy Context Forge Workspace', description: 'Switch to the legacy multi-tenant context pack generator', icon: '🛠️', action: () => { window.history.pushState(null, '', '/workspace'); setView('workspace'); } },
  ];

  return (
    <div className="min-h-screen bg-background text-on-background relative overflow-hidden font-body-md">
      <SeoHead view={view} />
      {isPending && ['workspace', 'signin', 'signup', 'docs', 'admin-override', 'reset-password', 'forgot-password'].includes(view) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm" aria-live="polite" aria-busy="true">
          <p className="font-mono-code text-[12px] text-secondary tracking-widest">Checking session…</p>
        </div>
      )}
      <CommandPalette 
        isOpen={commandPaletteOpen} 
        onClose={() => setCommandPaletteOpen(false)} 
        commands={globalCommands} 
      />

      {/* Subtle Background Grid Pattern */}
      <div className="absolute inset-0 grid-pattern pointer-events-none opacity-60 z-0"></div>

      <div className={`view-transition-wrapper ${view} relative z-10`}>
        {view === 'admin-override' && (
          <div className="min-h-screen flex items-center justify-center px-margin-page py-12">
            <div className="w-full max-w-[420px] bg-[#1A1A1A]/90 backdrop-blur-xl border border-museum-gray rounded-xl p-8 relative group overflow-hidden shadow-sm flex flex-col items-center">
              <div className="absolute -inset-4 bg-ambient-glow opacity-100 blur-2xl pointer-events-none rounded-[32px]"></div>

              <div className="relative z-10 w-full flex flex-col items-center">
                <div className="font-label-caps text-[12px] tracking-[0.15em] text-[#7B61FF] mb-6 select-none font-medium">SUPERADMIN OVERRIDE</div>

                <h2 className="font-display-xl text-[32px] leading-[40px] text-white mb-2 text-center font-medium">Emergency Bypass</h2>
                <p className="font-body-sm text-[14px] text-gray-400 mb-8 text-center max-w-[280px]">
                  Provide your superadmin email and TOTP key or Master Bypass Password.
                </p>

                {adminError && (
                  <div className="w-full bg-[#ff0000]/10 border border-[#ff0000]/20 text-red-400 rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">warning</span>
                    <span>{adminError}</span>
                  </div>
                )}

                <form onSubmit={handleAdminOverrideSubmit} className="w-full flex flex-col gap-4">
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="Superadmin Email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full bg-black/50 border border-museum-gray focus:border-[#7B61FF]/50 focus:ring-1 focus:ring-[#7B61FF]/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-white transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <input
                    type="password"
                    name="code"
                    autoComplete="current-password"
                    placeholder="TOTP Code or Master Bypass Password"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className="w-full bg-black/50 border border-museum-gray focus:border-[#7B61FF]/50 focus:ring-1 focus:ring-[#7B61FF]/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-white transition-all duration-300 placeholder-secondary/40 text-center font-mono text-base"
                    required
                  />
                  <button
                    type="submit"
                    disabled={adminLoading}
                    className="w-full bg-[#7B61FF] text-white font-mono-code text-[14px] py-3.5 rounded-lg hover:bg-[#7B61FF]/90 transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/btn disabled:opacity-50 mt-2"
                  >
                    <span className="relative z-10">{adminLoading ? 'Verifying...' : 'Authenticate Override'}</span>
                  </button>
                </form>

                <div
                  onClick={() => setView('landing')}
                  className="font-mono-code text-[12px] text-secondary/60 hover:text-white transition-colors cursor-pointer mt-8 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                  <span>Back to landing</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'landing' && (
          <div className="view-fade-in">
            <MantraLanding
              session={session}
              onStartWorkspace={() => {
                window.history.pushState(null, '', '/');
                setView('studio-v2');
              }}
            />
          </div>
        )}

        {view === 'signin' && (
          <div className="min-h-screen flex items-center justify-center px-margin-page py-12">
            <div className="w-full max-w-[420px] bg-surface-container-lowest/80 backdrop-blur-xl border border-museum-gray rounded-xl p-8 relative group overflow-hidden shadow-sm flex flex-col items-center">
              {/* Soft primary glow ring */}
              <div className="absolute -inset-4 bg-ambient-glow opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-1000 pointer-events-none rounded-[32px]"></div>

              <div className="relative z-10 w-full flex flex-col items-center">
                <div className="font-label-caps text-[12px] tracking-[0.15em] text-primary mb-6 select-none font-medium">MANTRA / AUTH</div>

                <h2 className="font-display-xl text-[36px] leading-[44px] text-on-background mb-2 text-center font-medium">Welcome Back</h2>
                <p className="font-body-sm text-[14px] text-secondary mb-8 text-center max-w-[280px]">
                  Sign in to access your context packs and sync history.
                </p>

                {authError && (
                  <div className="w-full bg-error-container/10 border border-error/20 text-error rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">warning</span>
                    <span>{authError}</span>
                  </div>
                )}

                <form onSubmit={handleSignIn} className="w-full flex flex-col gap-4">
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <div className="relative w-full">
                    <input
                      type={showPasswordSignIn ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg pl-4 pr-10 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswordSignIn(!showPasswordSignIn)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer text-secondary/50 hover:text-primary transition-colors flex items-center justify-center p-1"
                    >
                      <span className="material-symbols-outlined text-[20px] select-none">
                        {showPasswordSignIn ? 'visibility' : 'visibility_off'}
                      </span>
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-on-background text-on-secondary font-mono-code text-[14px] py-3.5 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/btn disabled:opacity-50 mt-2"
                  >
                    <span className="relative z-10">{loading ? 'Signing In...' : 'Ignite Session'}</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000"></div>
                  </button>
                </form>

                <div className="text-xs text-secondary mt-8 flex flex-col gap-2 items-center">
                  <div>
                    Don't have an account?{' '}
                    <span
                      onClick={() => { setView('signup'); setAuthError(''); }}
                      className="text-primary hover:text-primary-accent font-semibold cursor-pointer underline underline-offset-4 decoration-primary/30 transition-colors"
                    >
                      Register
                    </span>
                  </div>
                  <div>
                    <span
                      onClick={() => { setView('forgot-password'); setForgotError(''); setForgotSuccess(''); setForgotEmail(''); setDevResetLink(''); }}
                      className="text-primary hover:text-primary-accent font-semibold cursor-pointer underline underline-offset-4 decoration-primary/30 transition-colors"
                    >
                      Forgot Password?
                    </span>
                  </div>
                  <div className="mt-2">
                    <span
                      onClick={() => { setView('admin-override'); setAuthError(''); }}
                      className="text-secondary/60 hover:text-secondary font-semibold cursor-pointer text-[10px] uppercase tracking-wider transition-colors"
                    >
                      Admin Access
                    </span>
                  </div>
                </div>

                <div
                  onClick={() => setView('landing')}
                  className="font-mono-code text-[12px] text-secondary/60 hover:text-primary transition-colors cursor-pointer mt-8 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                  <span>Back to gallery</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'signup' && (
          <div className="min-h-screen flex items-center justify-center px-margin-page py-12">
            <div className="w-full max-w-[420px] bg-surface-container-lowest/80 backdrop-blur-xl border border-museum-gray rounded-xl p-8 relative group overflow-hidden shadow-sm flex flex-col items-center">
              <div className="absolute -inset-4 bg-ambient-glow opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-1000 pointer-events-none rounded-[32px]"></div>

              <div className="relative z-10 w-full flex flex-col items-center">
                <div className="font-label-caps text-[12px] tracking-[0.15em] text-primary mb-6 select-none font-medium">MANTRA / AUTH</div>

                <h2 className="font-display-xl text-[36px] leading-[44px] text-on-background mb-2 text-center font-medium">Get Started</h2>
                <p className="font-body-sm text-[14px] text-secondary mb-8 text-center max-w-[280px]">
                  Create an account to persist and synchronize context packs.
                </p>

                {authError && (
                  <div className="w-full bg-error-container/10 border border-error/20 text-error rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">warning</span>
                    <span>{authError}</span>
                  </div>
                )}

                <form onSubmit={handleSignUp} className="w-full flex flex-col gap-4">
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Full Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <div className="relative w-full">
                    <input
                      type={showPasswordSignUp ? 'text' : 'password'}
                      name="password"
                      autoComplete="new-password"
                      placeholder="Password (min 8 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg pl-4 pr-10 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswordSignUp(!showPasswordSignUp)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-none cursor-pointer text-secondary/50 hover:text-primary transition-colors flex items-center justify-center p-1"
                    >
                      <span className="material-symbols-outlined text-[20px] select-none">
                        {showPasswordSignUp ? 'visibility' : 'visibility_off'}
                      </span>
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-on-background text-on-secondary font-mono-code text-[14px] py-3.5 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/btn disabled:opacity-50 mt-2"
                  >
                    <span className="relative z-10">{loading ? 'Creating Account...' : 'Ignite System'}</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000"></div>
                  </button>
                </form>

                <div className="text-xs text-secondary mt-8">
                  Already have an account?{' '}
                  <span
                    onClick={() => { setView('signin'); setAuthError(''); }}
                    className="text-primary hover:text-primary-accent font-semibold cursor-pointer underline underline-offset-4 decoration-primary/30 transition-colors"
                  >
                    Sign In
                  </span>
                </div>

                <div
                  onClick={() => setView('landing')}
                  className="font-mono-code text-[12px] text-secondary/60 hover:text-primary transition-colors cursor-pointer mt-8 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                  <span>Back to gallery</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'workspace' && (
          <div className="view-fade-in">
            <Suspense fallback={<ViewLoadingFallback label="Loading workspace…" />}>
              <AIContextForge
                onBackToLanding={() => setView('landing')}
                onNavigateStudioV2={() => {
                  window.history.pushState(null, '', '/');
                  setView('studio-v2');
                }}
                session={session}
                onLogout={handleLogout}
                onNavigateToDocs={() => setView('docs')}
              />
            </Suspense>
          </div>
        )}

        {view === 'docs' && session && (
          <div className="view-fade-in">
            <Suspense fallback={<ViewLoadingFallback label="Loading documentation…" />}>
              <DocumentationView
                session={session}
                onBack={() => setView('workspace')}
              />
            </Suspense>
          </div>
        )}

        {view === 'docs' && !session && (
          <div className="min-h-screen flex items-center justify-center">
            <div style={{ textAlign: 'center' }}>
              <p style={{ marginBottom: 16, color: '#666' }}>Sign in to access Platform Documentation.</p>
              <button onClick={() => setView('signin')} style={{ padding: '10px 20px', background: '#FF4400', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                Sign In
              </button>
            </div>
          </div>
        )}

        {view === 'forgot-password' && (
          <div className="min-h-screen flex items-center justify-center px-margin-page py-12">
            <div className="w-full max-w-[420px] bg-surface-container-lowest/80 backdrop-blur-xl border border-museum-gray rounded-xl p-8 relative group overflow-hidden shadow-sm flex flex-col items-center">
              <div className="absolute -inset-4 bg-ambient-glow opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-1000 pointer-events-none rounded-[32px]"></div>

              <div className="relative z-10 w-full flex flex-col items-center">
                <div className="font-label-caps text-[12px] tracking-[0.15em] text-primary mb-6 select-none font-medium">MANTRA / RECOVERY</div>

                <h2 className="font-display-xl text-[36px] leading-[44px] text-on-background mb-2 text-center font-medium">Forgot Password</h2>
                <p className="font-body-sm text-[14px] text-secondary mb-8 text-center max-w-[280px]">
                  Provide your email address and we'll help you reset your password.
                </p>

                {forgotError && (
                  <div className="w-full bg-error-container/10 border border-error/20 text-error rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">warning</span>
                    <span>{forgotError}</span>
                  </div>
                )}

                {forgotSuccess && (
                  <div className="w-full bg-success-container/10 border border-green-500/20 text-green-500 rounded-lg px-4 py-3 text-xs mb-6 flex flex-col gap-2">
                    <div className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-[16px] mt-0.5">check_circle</span>
                      <span>{forgotSuccess}</span>
                    </div>
                  </div>
                )}

                {devResetLink && (
                  <div className="w-full bg-primary-container/10 border border-primary/20 text-on-background rounded-lg px-4 py-3 text-xs mb-6 flex flex-col gap-1.5 animate-pulse">
                    <div className="font-mono text-[10px] text-primary font-bold">DEV HELPER (CLICK TO RESET):</div>
                    <a
                      href={devResetLink}
                      onClick={(e) => {
                        e.preventDefault();
                        window.location.href = devResetLink;
                      }}
                      className="text-primary hover:underline font-semibold break-all text-left"
                    >
                      {devResetLink}
                    </a>
                  </div>
                )}

                <form onSubmit={handleForgotPassword} className="w-full flex flex-col gap-4">
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    placeholder="Email Address"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full bg-on-background text-on-secondary font-mono-code text-[14px] py-3.5 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/btn disabled:opacity-50 mt-2"
                  >
                    <span className="relative z-10">{forgotLoading ? 'Submitting...' : 'Request Reset Link'}</span>
                  </button>
                </form>

                <div
                  onClick={() => setView('signin')}
                  className="font-mono-code text-[12px] text-secondary/60 hover:text-primary transition-colors cursor-pointer mt-8 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                  <span>Back to login</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'reset-password' && (
          <div className="min-h-screen flex items-center justify-center px-margin-page py-12">
            <div className="w-full max-w-[420px] bg-surface-container-lowest/80 backdrop-blur-xl border border-museum-gray rounded-xl p-8 relative group overflow-hidden shadow-sm flex flex-col items-center">
              <div className="absolute -inset-4 bg-ambient-glow opacity-0 group-hover:opacity-100 blur-2xl transition-opacity duration-1000 pointer-events-none rounded-[32px]"></div>

              <div className="relative z-10 w-full flex flex-col items-center">
                <div className="font-label-caps text-[12px] tracking-[0.15em] text-primary mb-6 select-none font-medium">MANTRA / RECOVERY</div>

                <h2 className="font-display-xl text-[36px] leading-[44px] text-on-background mb-2 text-center font-medium">Reset Password</h2>
                <p className="font-body-sm text-[14px] text-secondary mb-8 text-center max-w-[280px]">
                  Establish a new password for your account.
                </p>

                {resetError && (
                  <div className="w-full bg-error-container/10 border border-error/20 text-error rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">warning</span>
                    <span>{resetError}</span>
                  </div>
                )}

                {resetSuccess && (
                  <div className="w-full bg-success-container/10 border border-green-500/20 text-green-500 rounded-lg px-4 py-3 text-xs mb-6 flex items-start gap-2">
                    <span className="material-symbols-outlined text-[16px] mt-0.5">check_circle</span>
                    <span>{resetSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleResetPassword} className="w-full flex flex-col gap-4">
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="New Password (min 8 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <input
                    type="password"
                    name="confirm-password"
                    autoComplete="new-password"
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-background/50 border border-museum-gray focus:border-primary/50 focus:ring-1 focus:ring-primary/20 outline-none rounded-lg px-4 py-3 font-body-sm text-[14px] text-on-background transition-all duration-300 placeholder-secondary/40"
                    required
                  />
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full bg-on-background text-on-secondary font-mono-code text-[14px] py-3.5 rounded-lg hover:bg-liquid-chrome hover:text-on-background transition-colors duration-500 font-medium cursor-pointer shadow-sm relative overflow-hidden group/btn disabled:opacity-50 mt-2"
                  >
                    <span className="relative z-10">{resetLoading ? 'Resetting password...' : 'Update Password'}</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
        {view === 'studio-v2' && (
          <div className="view-fade-in w-full h-full">
            <Suspense fallback={<ViewLoadingFallback label="Loading Studio V2…" />}>
              <AppSettingsProvider session={session}>
                <StudioV2Layout
                  onNavigateHome={() => {
                    window.history.pushState(null, '', '/editor');
                    setView('workspace');
                  }}
                  onNavigateLanding={() => {
                    window.history.pushState(null, '', '/landing');
                    setView('landing');
                  }}
                />
              </AppSettingsProvider>
            </Suspense>
          </div>
        )}

        {view !== 'studio-v2' && (
          <FloatingProgressWidget onClick={() => { if(view !== 'workspace') setView('workspace'); }} />
        )}
      </div>
    </div>
  )
}
