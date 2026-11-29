import React from 'react';
import { C } from '../../data/configConstants';
import { SETTINGS_TAB_META } from '../../data/settingsConstants';

/**
 * Shared settings panel header — title, section breadcrumb, description.
 */
export default function SettingsPanelShell({
  tabId,
  title,
  description,
  children,
  badges = [],
}) {
  const meta = SETTINGS_TAB_META[tabId];
  const sectionLabel = meta?.sectionLabel;
  const desc = description || meta?.description;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, minHeight: 0 }} className="fi">
      <div>
        {sectionLabel && (
          <div style={{ fontFamily: C.mono, fontSize: 10, letterSpacing: '0.12em', color: C.outline, marginBottom: 6, textTransform: 'uppercase' }}>
            {sectionLabel}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, margin: 0 }}>
            {title || meta?.label}
          </h3>
          {badges.map((b) => (
            <span
              key={b}
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 9999,
                background: `${C.navy}12`,
                color: C.navy,
                border: `1px solid ${C.outlineVar}`,
              }}
            >
              {b}
            </span>
          ))}
        </div>
        {desc && (
          <p style={{ fontSize: 13, color: C.onSurfVar, lineHeight: 1.55, marginTop: 8, maxWidth: 720 }}>
            {desc}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

export function SettingsCard({ title, children, tone = 'default' }) {
  const border = tone === 'warn' ? `${C.orange}44` : tone === 'ok' ? `${C.green}44` : `${C.outlineVar}44`;
  const bg = tone === 'warn' ? 'rgba(255,68,0,0.04)' : tone === 'ok' ? 'rgba(52,168,83,0.04)' : C.surfLow;
  return (
    <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: 12, padding: 16 }}>
      {title && (
        <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.06em', marginBottom: 12 }}>
          {title}
        </div>
      )}
      {children}
    </div>
  );
}

export function HealthRow({ label, value, status = 'neutral' }) {
  const dot =
    status === 'ok' ? C.green : status === 'warn' ? C.amber : status === 'error' ? C.red : C.outline;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '8px 0', borderBottom: `1px solid ${C.outlineVar}22` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot, flexShrink: 0 }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: C.navy }}>{label}</span>
      </div>
      <span style={{ fontSize: 12, color: C.onSurfVar, textAlign: 'right', fontFamily: typeof value === 'string' && value.length < 40 ? C.mono : C.body, wordBreak: 'break-word' }}>
        {value}
      </span>
    </div>
  );
}
