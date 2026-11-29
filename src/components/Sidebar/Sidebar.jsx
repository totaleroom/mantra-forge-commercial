import React, { useState, useEffect, useRef } from 'react';
import { C, getSubscriptionTier } from '../../data/configConstants';
import { Plus, Layout, FolderOpen, Settings, Mail, Volume2, VolumeX, Menu, Zap } from 'lucide-react';
import { useLayoutProfile } from '../../hooks/useBreakpoint';

const ICON_SIZE = 18;

export default function Sidebar({
  view,
  setView,
  pack,
  onBackToLanding,
  setShowSettings,
  onLogout,
  session,
  onNavigateStudioV2,
}) {
  const { useBottomNav, isTouch } = useLayoutProfile();
  const compact = useBottomNav;
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem('mantra_audio_muted') === 'true');
  const sidebarRef = useRef(null);

  const isExpanded = isTouch ? isPinned || isHovered : isHovered;

  useEffect(() => {
    const handleSync = () => {
      setIsMuted(localStorage.getItem('mantra_audio_muted') === 'true');
    };
    window.addEventListener('mantra_audio_settings_changed', handleSync);
    return () => window.removeEventListener('mantra_audio_settings_changed', handleSync);
  }, []);

  const toggleSound = () => {
    if (window.__MantraAudio?.toggleMute) {
      window.__MantraAudio.toggleMute();
      return;
    }
    const next = localStorage.getItem('mantra_audio_muted') !== 'true';
    localStorage.setItem('mantra_audio_muted', String(next));
    setIsMuted(next);
    window.dispatchEvent(new Event('mantra_audio_settings_changed'));
  };

  useEffect(() => {
    if (compact) return undefined;
    function handleClickOutside(event) {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        setIsHovered(false);
        if (isTouch) setIsPinned(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [compact, isTouch]);

  const user = session?.user || { name: 'Guest', email: '', role: 'guest' };
  const tier = getSubscriptionTier(session);

  const onNavKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  };

  const navTo = (nextView) => {
    window.__MantraAudio?.playSound('click');
    setView(nextView);
  };

  const navClass = (active, disabled = false) =>
    ['workspace-sidebar-nav-item', 'hv-lift', active && 'is-active', disabled && 'is-disabled']
      .filter(Boolean)
      .join(' ');

  if (compact) {
    return (
      <nav className="workspace-bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={view === 'home' ? 'is-active' : ''}
          onClick={() => navTo('home')}
          aria-label="New project"
          aria-current={view === 'home' ? 'page' : undefined}
        >
          <Plus size={22} />
          <span>Forge</span>
        </button>
        <button
          type="button"
          className={view === 'result' ? 'is-active' : ''}
          onClick={() => pack && navTo('result')}
          disabled={!pack}
          aria-label="Pack Editor"
          aria-current={view === 'result' ? 'page' : undefined}
        >
          <Layout size={22} />
          <span>Editor</span>
        </button>
        <button
          type="button"
          className={view === 'history' ? 'is-active' : ''}
          onClick={() => navTo('history')}
          aria-label="Packs library"
          aria-current={view === 'history' ? 'page' : undefined}
        >
          <FolderOpen size={22} />
          <span>Library</span>
        </button>
        {onNavigateStudioV2 && (
          <button
            type="button"
            onClick={onNavigateStudioV2}
            aria-label="Studio V2"
            title="Autonomous Studio V2 Canvas"
            style={{ color: 'var(--color-primary, #FF4400)' }}
          >
            <Zap size={22} />
            <span>Studio</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowSettings(true)}
          aria-label="Settings"
        >
          <Settings size={22} />
          <span>Settings</span>
        </button>
      </nav>
    );
  }

  return (
    <aside
      ref={sidebarRef}
      onMouseEnter={() => !isTouch && setIsHovered(true)}
      onMouseLeave={() => !isTouch && setIsHovered(false)}
      className={[
        'workspace-sidebar-desktop',
        'apple-glass',
        isExpanded ? 'is-expanded' : 'is-collapsed',
        isTouch && isPinned ? 'is-touch-pinned' : '',
      ].filter(Boolean).join(' ')}
      aria-label="Workspace navigation"
    >
      <div className="workspace-sidebar-rail">
        <div className="workspace-sidebar-top">
          <div className="workspace-sidebar-header">
            <div
              onClick={onBackToLanding}
              onKeyDown={onNavKeyDown}
              role="button"
              tabIndex={0}
              title="Back to landing"
              className="workspace-sidebar-logo hv-lift"
            >
              <svg viewBox="0 0 512 512" aria-hidden style={{ width: 28, height: 28, flexShrink: 0, display: 'block' }} fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M 100,380 L 100,180 L 200,240 L 256,160 L 312,240 L 412,180 L 412,380 L 350,330 L 256,380 L 162,330 Z" fill="#FF4400" />
                <path d="M 380,60 L 386,95 L 415,80 L 392,100 L 420,120 L 386,105 L 380,140 L 374,105 L 340,120 L 368,100 L 345,80 L 374,95 Z" fill="#F7D060" />
              </svg>
              <div className="workspace-sidebar-label" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <span style={{ fontFamily: C.head, fontSize: 15, fontWeight: 800, color: C.navy, lineHeight: 1.1 }}>Mantra</span>
                <span className="sidebar-version-label" style={{ fontFamily: C.mono, color: C.outline, letterSpacing: '0.05em' }}>v6.1 STABLE</span>
              </div>
            </div>
            {isTouch && isExpanded && (
              <button
                type="button"
                className="tap-target workspace-sidebar-label"
                onClick={() => setIsPinned((p) => !p)}
                aria-label={isPinned ? 'Collapse menu' : 'Expand menu'}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 4, color: C.onSurfVar }}
              >
                <Menu size={18} />
              </button>
            )}
          </div>

          <nav className="workspace-sidebar-nav" aria-label="Main menu">
            <span className="workspace-sidebar-section-label">MAIN MENU</span>

            <div className={navClass(view === 'home')} onClick={() => navTo('home')} onKeyDown={onNavKeyDown} role="button" tabIndex={0} title="New Project">
              <Plus size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label">New Project</span>
            </div>

            <div
              className={navClass(view === 'result', !pack)}
              onClick={() => pack && navTo('result')}
              onKeyDown={onNavKeyDown}
              role="button"
              tabIndex={pack ? 0 : -1}
              title="Pack Editor"
            >
              <Layout size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label">Pack Editor</span>
            </div>

            <div className={navClass(view === 'history')} onClick={() => navTo('history')} onKeyDown={onNavKeyDown} role="button" tabIndex={0} title="Packs Library">
              <FolderOpen size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label">Packs Library</span>
            </div>
            <div
              className={navClass(false)}
              onClick={() => {
                if (onNavigateStudioV2) {
                  onNavigateStudioV2();
                } else {
                  window.history.pushState(null, '', '/');
                  window.location.href = '/';
                }
              }}
              onKeyDown={onNavKeyDown}
              role="button"
              tabIndex={0}
              title="Studio V2 (Primary Builder)"
              style={{ color: '#FF4400' }}
            >
              <Zap size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label" style={{ fontWeight: 600 }}>Studio V2</span>
            </div>
          </nav>

          <nav className="workspace-sidebar-nav" aria-label="System menu">
            <span className="workspace-sidebar-section-label">SYSTEM & CONFIG</span>

            <div className={navClass(false)} onClick={() => setShowSettings(true)} onKeyDown={onNavKeyDown} role="button" tabIndex={0} title="Settings & API">
              <Settings size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label">Settings & API</span>
            </div>

            <a
              href="mailto:totale.room@gmail.com?subject=[Mantra-Forge] Support Request"
              className={navClass(false)}
              title="Contact Support"
            >
              <Mail size={ICON_SIZE} strokeWidth={2} />
              <span className="workspace-sidebar-label">Contact Support</span>
            </a>
          </nav>
        </div>

        <div className="workspace-sidebar-footer">
          <div
            onClick={() => setShowSettings(true)}
            onKeyDown={onNavKeyDown}
            role="button"
            tabIndex={0}
            className="workspace-sidebar-user hv-lift"
          >
            <div className={`product-avatar${tier === 'admin' ? ' product-avatar--accent' : ''}`} style={{ fontFamily: C.head, fontSize: 12, width: 32, height: 32, flexShrink: 0 }}>
              {(user.name || 'Y').charAt(0).toUpperCase()}
            </div>
            <div className="workspace-sidebar-label" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: C.navy, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name || 'User'}</span>
              <span className={`product-badge product-badge--tier${tier === 'admin' || tier === 'team' || tier === 'pro' ? ` product-badge--tier-${tier === 'admin' ? 'admin' : 'team'}` : ''}`} style={{ fontFamily: C.mono, fontWeight: 700, textTransform: 'uppercase' }}>
                {tier === 'admin' ? 'Superadmin' : (tier === 'team' || tier === 'pro') ? 'Team' : 'Free'}
              </span>
            </div>
          </div>

          <div className="workspace-sidebar-utilities">
            <button type="button" onClick={toggleSound} className="tap-target hv-lift" title={isMuted ? 'Unmute' : 'Mute'} style={{ color: isMuted ? C.outline : C.onSurfVar }}>
              {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button type="button" onClick={() => setShowSettings(true)} className="tap-target hv-lift" title="Settings">
              <Settings size={16} />
            </button>
            <button type="button" onClick={onLogout} className="tap-target hv-lift" title="Sign out">
              <span style={{ fontSize: 15, lineHeight: 1 }}>⎋</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
