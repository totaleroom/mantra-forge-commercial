import React from 'react';
import { C } from '../../data/configConstants';
import { getVisibleSettingsSections } from '../../data/settingsConstants';

/**
 * Settings modal left navigation — grouped sections with descriptions.
 */
export default function SettingsModalSidebar({
  activeTab,
  setActiveTab,
  settingsAccess,
  onLogout,
  onNavigateExternal,
}) {
  const tabButtonStyle = (id, isActive) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 2,
    padding: '9px 12px',
    borderRadius: 8,
    cursor: 'pointer',
    fontFamily: C.body,
    fontSize: 12,
    fontWeight: isActive ? 600 : 500,
    background: isActive ? C.surfHigh : 'transparent',
    color: isActive ? C.orange : C.onSurfVar,
    transition: 'background 0.2s var(--motion-ease-liquid), border-color 0.2s, color 0.2s, transform 0.15s var(--motion-ease-liquid)',
    border: isActive ? `1px solid ${C.orange}33` : '1px solid transparent',
  });

  const sections = getVisibleSettingsSections(settingsAccess);

  return (
    <div
      className="settings-modal-sidebar"
      style={{
        background: C.surfLow,
        borderRight: `1px solid ${C.outlineVar}55`,
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        overflowY: 'auto',
      }}
    >
      <span className="product-eyebrow" style={{ padding: '0 8px 12px' }}>
        SETTINGS
      </span>

      {sections.map((section) => (
        <div key={section.id} style={{ marginBottom: 8 }}>
          <span className="product-eyebrow" style={{ padding: '8px 8px 6px', display: 'block' }}>
            {section.label}
          </span>
          {section.tabs.map((t) => {
            const isActive = !t.navigate && activeTab === t.id;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                className="settings-tab-btn tap-target"
                onClick={() => {
                  if (t.navigate && onNavigateExternal) {
                    onNavigateExternal(t.navigate);
                    return;
                  }
                  setActiveTab(t.id);
                }}
                style={tabButtonStyle(t.id, isActive)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                  <span style={{ fontSize: 14 }}>{t.icon}</span>
                  <span style={{ flex: 1 }}>{t.label}</span>
                  {t.navigate && (
                    <span style={{ fontSize: 10, color: C.outline }}>↗</span>
                  )}
                </div>
                {t.description && (
                  <span style={{ fontSize: 12, color: C.outline, lineHeight: 1.35, paddingLeft: 22 }}>
                    {t.description}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}

      <div style={{ flex: 1, minHeight: 12 }} />

      <button
        type="button"
        onClick={onLogout}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          background: 'rgba(234, 67, 53, 0.08)',
          border: '1px solid rgba(234, 67, 53, 0.15)',
          borderRadius: 8,
          color: '#EA4335',
          padding: '12px',
          cursor: 'pointer',
          fontFamily: C.mono,
          fontSize: 11,
          fontWeight: 'bold',
          width: '100%',
          transition: 'background 0.15s var(--motion-ease-liquid), border-color 0.15s, color 0.15s',
        }}
      >
        <span style={{ fontSize: 13 }}>🚪</span>
        <span>Sign Out</span>
      </button>
    </div>
  );
}
