import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { C } from './data/configConstants';
import { Store, SK, loadPack } from './lib/storage';
import { useGeneration } from './context/GenerationContext';
import Sidebar from './components/Sidebar/Sidebar';
import MantraAudioEngine from './components/MantraAudioEngine';
import { AppSettingsProvider, useAppSettings } from './context/AppSettingsContext';
import { useLayoutProfile } from './hooks/useBreakpoint';

const SettingsModal = lazy(() => import('./components/SettingsModal/SettingsModal'));


// Workspace error boundary — Home + Result
class WorkspaceErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('[ResultView CRASH]', error?.message, '\nStack:', error?.stack, '\nComponent:', info?.componentStack);
    // Persist error to localStorage so it survives page reloads
    try { localStorage.setItem('mantra_last_crash', JSON.stringify({ msg: error?.message, stack: error?.stack?.substring(0, 500), time: new Date().toISOString() })); } catch(e) {}
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontFamily: "'Inter', sans-serif", padding: 32 }}>
          <div style={{ maxWidth: 480, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
            <h3 style={{ color: '#1c1b1b', marginBottom: 8 }}>Workspace Error</h3>
            <p style={{ fontSize: 12, color: '#666', marginBottom: 16, lineHeight: 1.6 }}>
              This pack has data that caused a rendering error. This is usually due to legacy or incomplete pack data.
            </p>
            <details style={{ textAlign: 'left', background: '#f6f3f2', borderRadius: 8, padding: 12, marginBottom: 16, fontSize: 11, maxHeight: 120, overflow: 'auto' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Error Details</summary>
              <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: '8px 0 0', color: '#c00' }}>{this.state.error?.message}</pre>
            </details>
            <button onClick={() => { this.setState({ hasError: false, error: null }); this.props.onFallback?.(); }} style={{ padding: '8px 24px', background: '#FF4400', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 12 }}>
              ← Back to Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Views — lazy-loaded to shrink the initial workspace chunk
const HomeView = lazy(() => import('./views/HomeView'));
const ResultView = lazy(() => import('./views/ResultView'));
const HistoryView = lazy(() => import('./views/HistoryView'));
import FirstRunTour from './components/FirstRunTour';
import OnboardingIntentWizard from './components/OnboardingIntentWizard';
import { fetchIntentProfile } from './lib/intentApi';

function WorkspaceViewFallback({ label = 'Loading view…' }) {
  return (
    <div className="flex items-center justify-center h-full min-h-[240px]">
      <p className="font-mono-code text-[12px] text-secondary tracking-widest">{label}</p>
    </div>
  );
}

const DEF_CFG = {
  providerId: 'anthropic',
  model: 'claude-sonnet-4-20250514',
  apiKey: '',
  customBase: '',
  customModel: '',
  providerKeys: {},
  providerModels: {},
  providerCustomModels: {},
  providerBases: {},
  providerFetchedModels: {}
};

const loadCfg = () => {
  const s = Store.get(SK.cfg);
  return s ? { ...DEF_CFG, ...s } : { ...DEF_CFG };
};

// Global CSS styles — moved to src/styles/motion.css

export default function AIContextForge(props) {
  return (
    <AppSettingsProvider session={props.session}>
      <AIContextForgeInner {...props} />
    </AppSettingsProvider>
  );
}

function AIContextForgeInner({ onBackToLanding, onNavigateStudioV2, session, onLogout, onNavigateToDocs }) {
  const { preferences, savePreferences, loading: settingsLoading } = useAppSettings();
  const prefsHydrated = useRef(false);
  const prefSaveTimer = useRef(null);
  const [view, setView] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mantra_forge_view');
      // If saved view is 'result' but we have no pack in memory (e.g. after page reload),
      // fall back to 'home' to avoid a blank content area
      if (saved === 'result') return 'home';
      return saved && ['home', 'result', 'history'].includes(saved) ? saved : 'home';
    }
    return 'home';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mantra_forge_view', view);
    }
  }, [view]);

  const [cfg, setCfg] = useState(loadCfg);
  const [pack, setPack] = useState(null);
  const [showReset, setShowReset] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [tourComplete, setTourComplete] = useState(() => {
    try {
      return !!localStorage.getItem('mantra_forge_tour_done');
    } catch {
      return false;
    }
  });
  const [showIntentWizard, setShowIntentWizard] = useState(false);
  const [notificationBannerVisible, setNotificationBannerVisible] = useState(false);
  const { startGeneration, currentPack, isGenerating, error, setError } = useGeneration();
  const saveTimer = useRef(null);
  const { profile: layoutProfile, isStacked, useBottomNav } = useLayoutProfile();

  useEffect(() => {
    document.body.dataset.layout = layoutProfile;
    document.body.classList.toggle('layout-stacked', isStacked);
    document.body.classList.toggle('layout-touch', useBottomNav);
    return () => {
      delete document.body.dataset.layout;
      document.body.classList.remove('layout-stacked', 'layout-touch');
    };
  }, [layoutProfile, isStacked, useBottomNav]);

  useEffect(() => {
    if (view === 'result' && !pack) {
      setView('home');
    }
  }, [view, pack]);

  useEffect(() => {
    if (!session?.user || !tourComplete) return;
    try {
      if (localStorage.getItem('mantra_intent_wizard_done')) return;
    } catch {}
    fetchIntentProfile()
      .then((profile) => {
        if (!profile?.completedAt) setShowIntentWizard(true);
      })
      .catch(() => setShowIntentWizard(true));
  }, [session?.user, tourComplete]);

  // Sync active generation back into view if reloaded
  useEffect(() => {
    if (currentPack && !pack) {
      setPack(currentPack);
      if (isGenerating && view === 'home') {
        setView('result');
      }
    }
  }, [currentPack, pack, isGenerating, view]);

  // AI Settings State (rtk, caveman)
  const [rtkEnabled, setRtkEnabled] = useState(() => {
    const v = localStorage.getItem('mantra-rtk-enabled');
    return v !== 'false'; // default to true
  });
  const [cavemanEnabled, setCavemanEnabled] = useState(() => {
    const v = localStorage.getItem('mantra-caveman-enabled');
    return v !== 'false'; // default to true
  });
  const [cavemanLevel, setCavemanLevel] = useState(() => {
    return localStorage.getItem('mantra-caveman-level') || 'full';
  });

  useEffect(() => {
    if (settingsLoading || prefsHydrated.current) return;
    prefsHydrated.current = true;
    if (preferences.rtkEnabled !== undefined) {
      setRtkEnabled(preferences.rtkEnabled);
      localStorage.setItem('mantra-rtk-enabled', preferences.rtkEnabled ? 'true' : 'false');
    }
    if (preferences.cavemanEnabled !== undefined) {
      setCavemanEnabled(preferences.cavemanEnabled);
      localStorage.setItem('mantra-caveman-enabled', preferences.cavemanEnabled ? 'true' : 'false');
    }
    if (preferences.cavemanLevel) {
      setCavemanLevel(preferences.cavemanLevel);
      localStorage.setItem('mantra-caveman-level', preferences.cavemanLevel);
    }
  }, [settingsLoading, preferences]);

  const queuePrefSave = useCallback((patch) => {
    clearTimeout(prefSaveTimer.current);
    prefSaveTimer.current = setTimeout(() => {
      savePreferences(patch).catch((e) => console.warn('[prefs] save failed:', e));
    }, 500);
  }, [savePreferences]);

  // Device cache + server sync for UI preferences
  useEffect(() => {
    if (!prefsHydrated.current) return;
    localStorage.setItem('mantra-rtk-enabled', rtkEnabled ? 'true' : 'false');
    queuePrefSave({ rtkEnabled });
  }, [rtkEnabled, queuePrefSave]);

  useEffect(() => {
    if (!prefsHydrated.current) return;
    localStorage.setItem('mantra-caveman-enabled', cavemanEnabled ? 'true' : 'false');
    queuePrefSave({ cavemanEnabled });
  }, [cavemanEnabled, queuePrefSave]);

  useEffect(() => {
    if (!prefsHydrated.current) return;
    localStorage.setItem('mantra-caveman-level', cavemanLevel);
    queuePrefSave({ cavemanLevel });
  }, [cavemanLevel, queuePrefSave]);

  // Check if browser push notifications permission needs prompting
  useEffect(() => {
    if (window.Notification && Notification.permission === 'default') {
      setNotificationBannerVisible(true);
    }
  }, []);

  const handleRequestNotificationPermission = async () => {
    if (window.Notification) {
      const permission = await Notification.requestPermission();
      if (permission === 'granted' || permission === 'denied') {
        setNotificationBannerVisible(false);
      }
    }
  };

  useEffect(() => {
    const handleOpenSettings = () => setShowSettings(true);
    const handleOpenHistory = () => setView('history');
    document.addEventListener('mantra-open-settings', handleOpenSettings);
    document.addEventListener('mantra-open-history', handleOpenHistory);
    return () => {
      document.removeEventListener('mantra-open-settings', handleOpenSettings);
      document.removeEventListener('mantra-open-history', handleOpenHistory);
    };
  }, []);

  const persistCfg = useCallback(s => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => Store.set(SK.cfg, s), 400);
  }, []);

  const handleCfgChange = s => {
    setCfg(s);
    persistCfg(s);
  };

  const startGen = (idea, mode, tags, branchName, overrideProjectName) => {
    startGeneration({ idea, mode, tags, branchName, overrideProjectName, cfg, session }, (p) => {
      setPack(p);
      setView('result');
      window.__MantraAudio?.playSound('complete');
    });
  };

  const openPack = async id => {
    if (import.meta.env.DEV) console.log('[openPack] Loading pack id:', id);
    const p = await loadPack(id);
    if (import.meta.env.DEV) {
      console.log('[openPack] loadPack result:', p);
      console.log('[openPack] pack files keys:', p ? Object.keys(p.files || {}) : 'null');
      console.log('[openPack] pack meta:', p?.meta);
    }
    if (p) {
      setPack(p);
      setView('result');
      if (import.meta.env.DEV) console.log('[openPack] View set to result, pack set.');
    } else {
      console.warn('[openPack] loadPack returned null for id:', id);
    }
  };

  const handleReset = () => {
    Store.clearPfx('fv6-');
    setCfg({ ...DEF_CFG });
    setPack(null);
    setShowReset(false);
    setView('home');
  };

  return (
    <div
      className={[
        'workspace-shell',
        isStacked ? 'is-stacked' : '',
        useBottomNav ? 'has-bottom-nav' : '',
      ].filter(Boolean).join(' ')}
      data-layout={layoutProfile}
      data-product-ui
      style={{ background: C.bg, fontFamily: C.body }}
    >
      <MantraAudioEngine isGenerating={isGenerating} />

      
      {/* Settings Modal — lazy-loaded to keep workspace chunk smaller */}
      {showSettings && (
        <Suspense fallback={null}>
          <SettingsModal
            session={session}
            onClose={() => setShowSettings(false)}
            onLogout={onLogout}
            onNavigateToDocs={onNavigateToDocs}
            cfg={cfg}
            onCfgChange={handleCfgChange}
            rtkEnabled={rtkEnabled}
            setRtkEnabled={setRtkEnabled}
            cavemanEnabled={cavemanEnabled}
            setCavemanEnabled={setCavemanEnabled}
            cavemanLevel={cavemanLevel}
            setCavemanLevel={setCavemanLevel}
          />
        </Suspense>
      )}

      {showReset && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000
        }}>
          <div style={{background: '#fff', padding: 24, borderRadius: 12, maxWidth: 400, textAlign: 'center'}}>
            <h3 style={{color: C.navy, marginBottom: 8}}>Reset Workspace?</h3>
            <p style={{fontSize: 12, color: C.onSurfVar, marginBottom: 20}}>This will delete all local packages and restore default settings.</p>
            <div style={{display: 'flex', gap: 10, justifyContent: 'center'}}>
              <button onClick={() => setShowReset(false)} style={{padding: '8px 16px', border: `1px solid ${C.outlineVar}`, borderRadius: 6, background: '#fff', cursor: 'pointer'}}>Cancel</button>
              <button onClick={handleReset} style={{padding: '8px 16px', border: 'none', borderRadius: 6, background: '#EA4335', color: '#fff', cursor: 'pointer', fontWeight: 600}}>Confirm Reset</button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000
        }}>
          <div style={{
            background: '#fff', padding: 24, borderRadius: 16, maxWidth: 440, width: '90%', textAlign: 'center',
            boxShadow: '0 20px 50px rgba(0,0,0,0.3)', border: `1px solid ${C.red}22`
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: '50%', background: '#EA43351a', display: 'flex', 
              alignItems: 'center', justifyContent: 'center', fontSize: 24, color: '#EA4335', margin: '0 auto 16px'
            }}>
              ⚠️
            </div>
            <h3 style={{fontFamily: C.head, fontSize: 18, fontWeight: 700, color: C.navy, marginBottom: 8}}>Generation Failed</h3>
            <p style={{fontSize: 12, color: C.onSurfVar, marginBottom: 16}}>An error occurred during the context generation pipeline:</p>
            <div style={{
              background: '#fff3f3', border: `1px solid ${C.red}22`, borderRadius: 8, padding: '12px 14px', 
              fontFamily: C.mono, fontSize: 10.5, color: C.red, marginBottom: 20, textAlign: 'left', 
              maxHeight: 180, overflowY: 'auto', wordBreak: 'break-word', whiteSpace: 'pre-wrap'
            }}>
              {error}
            </div>
            <div style={{display: 'flex', justifyContent: 'center'}}>
              <button 
                onClick={() => setError('')} 
                style={{
                  padding: '10px 24px', border: 'none', borderRadius: 8, background: C.orange, color: '#fff', 
                  cursor: 'pointer', fontFamily: C.body, fontSize: 13, fontWeight: 600,
                  boxShadow: '0 4px 12px rgba(255, 68, 0, 0.2)'
                }}
                className="hv-lift"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPLE GLASSMORPHIC SIDEBAR */}
      <Sidebar
        view={view}
        setView={setView}
        pack={pack}
        onBackToLanding={onBackToLanding}
        setShowSettings={setShowSettings}
        onLogout={onLogout}
        session={session}
        onNavigateStudioV2={onNavigateStudioV2}
      />

      {/* MAIN VIEWPORT */}
      <main className={['workspace-main', isStacked ? 'is-stacked' : ''].filter(Boolean).join(' ')}>
        {/* Banner Alert for Desktop Notifications (Forced Flow) */}
        {notificationBannerVisible && (
          <div className="fu" style={{
            background: 'rgba(255, 68, 0, 0.08)',
            borderBottom: `1px solid rgba(255, 68, 0, 0.25)`,
            padding: '12px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            backdropFilter: 'blur(12px)',
            zIndex: 100
          }}>
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{fontSize: 14}}>🔔</span>
              <span style={{fontSize: 12, fontWeight: 500, color: C.navy, textAlign: 'left'}}>
                Enable Desktop Notifications to receive alerts when your background compilations complete.
              </span>
            </div>
            <div style={{display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0}}>
              <button 
                onClick={handleRequestNotificationPermission}
                style={{
                  background: C.orange,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  padding: '6px 14px',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
                className="hv-lift"
              >
                Grant Permission
              </button>
              <button 
                onClick={() => setNotificationBannerVisible(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: C.outline,
                  cursor: 'pointer',
                  fontSize: 14
                }}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* View Routing */}
        <div
          key={view}
          className={['workspace-view-router workspace-view-panel', isStacked ? 'is-stacked' : ''].filter(Boolean).join(' ')}
          style={{
            flex: isStacked ? 'none' : 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: isStacked ? 'visible' : 'hidden',
            minHeight: isStacked ? 0 : undefined,
          }}
        >
          <FirstRunTour onDone={() => setTourComplete(true)} />
          {showIntentWizard && session?.user && (
            <OnboardingIntentWizard
              onComplete={(result) => {
                setShowIntentWizard(false);
                if (result?.answers?.primary_goal) {
                  try {
                    localStorage.setItem('mantra_draft_idea', result.answers.primary_goal);
                    window.dispatchEvent(new CustomEvent('mantra-prefill-idea', { detail: result.answers.primary_goal }));
                  } catch {}
                }
              }}
            />
          )}
          {view === 'home' && (
            <WorkspaceErrorBoundary onFallback={() => setView('home')}>
            <Suspense fallback={<WorkspaceViewFallback label="Loading home…" />}>
            <HomeView
              cfg={cfg}
              onGenerate={startGen}
              onProviderOpen={() => setShowSettings(true)}
              onHistory={() => setView('history')}
              onReset={() => setShowReset(true)}
              pack={pack}
              onBackToLanding={onBackToLanding}
              session={session}
            />
            </Suspense>
            </WorkspaceErrorBoundary>
          )}
          {view === 'result' && pack && (
            <WorkspaceErrorBoundary onFallback={() => setView('home')}>
              <Suspense fallback={<WorkspaceViewFallback label="Loading pack editor…" />}>
              <ResultView
                pack={pack}
                cfg={cfg}
                onNew={() => setView('home')}
                onHistory={() => setView('history')}
                rtkEnabled={rtkEnabled}
                setRtkEnabled={setRtkEnabled}
                cavemanEnabled={cavemanEnabled}
                setCavemanEnabled={setCavemanEnabled}
                cavemanLevel={cavemanLevel}
                setCavemanLevel={setCavemanLevel}
                session={session}
              />
              </Suspense>
            </WorkspaceErrorBoundary>
          )}
          {view === 'history' && (
            <Suspense fallback={<WorkspaceViewFallback label="Loading history…" />}>
            <HistoryView
              onOpen={openPack}
              onBack={() => setView(pack ? 'result' : 'home')}
            />
            </Suspense>
          )}
        </div>
      </main>
    </div>
  );
}
