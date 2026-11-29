import React, { useEffect, useState } from 'react';
import { C } from '../../data/configConstants';
import { loadIdx, pruneExpired, TTL } from '../../lib/storage';
import SettingsPanelShell, { SettingsCard } from './SettingsPanelShell';

function formatAge(ms) {
  const h = Math.floor(ms / 3600000);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function WorkspaceAuditPanel() {
  const [projects, setProjects] = useState([]);
  const [pruning, setPruning] = useState(false);

  const load = async () => {
    const idx = await loadIdx();
    setProjects(
      [...(idx || [])].sort((a, b) => (b.t || 0) - (a.t || 0)),
    );
  };

  useEffect(() => {
    load();
  }, []);

  const handlePrune = async () => {
    setPruning(true);
    await pruneExpired();
    await load();
    setPruning(false);
  };

  const now = Date.now();

  return (
    <SettingsPanelShell
      tabId="workspace-audit"
      title="Local pack audit"
      description="Generation history stored in this browser (3-day retention). Server-side audit logs are available to superadmins in the Admin console."
      badges={[`${projects.length} project${projects.length === 1 ? '' : 's'}`]}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={load} style={secondaryBtn}>↻ Refresh</button>
        <button type="button" onClick={handlePrune} disabled={pruning} style={secondaryBtn}>
          {pruning ? 'Pruning…' : 'Remove expired packs'}
        </button>
      </div>

      <SettingsCard title={`RECENT PROJECTS (${projects.length})`}>
        {projects.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: C.onSurfVar, lineHeight: 1.5 }}>
            No local packs yet. Generate a context pack from the Home forge to see entries here.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {projects.slice(0, 25).map((p) => {
              const age = now - (p.t || 0);
              const expired = age >= TTL;
              return (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: C.white,
                    border: `1px solid ${expired ? `${C.orange}44` : `${C.outlineVar}33`}`,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: C.navy, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name || 'Untitled'}
                    </div>
                    <div style={{ fontSize: 10, color: C.onSurfVar, marginTop: 2, fontFamily: C.mono }}>
                      {p.mode?.toUpperCase() || 'APP'} · id {String(p.id).slice(0, 8)}…
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: expired ? C.orange : C.green }}>
                      {expired ? 'Expired' : 'Active'}
                    </div>
                    <div style={{ fontSize: 9, color: C.outline, marginTop: 2 }}>{formatAge(age)}</div>
                  </div>
                </div>
              );
            })}
            {projects.length > 25 && (
              <p style={{ margin: 0, fontSize: 11, color: C.outline }}>+ {projects.length - 25} more in local index</p>
            )}
          </div>
        )}
      </SettingsCard>

      <SettingsCard title="RETENTION POLICY">
        <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar, lineHeight: 1.5 }}>
          Local pack metadata expires after 3 days ({Math.round(TTL / 86400000)} days). File contents remain until pruned or overwritten.
          Team tier enables server pack history sync when configured.
        </p>
      </SettingsCard>
    </SettingsPanelShell>
  );
}

const secondaryBtn = {
  padding: '8px 14px',
  borderRadius: 8,
  border: `1px solid ${C.outlineVar}`,
  background: '#fff',
  color: C.onSurfVar,
  fontWeight: 500,
  fontSize: 12,
  cursor: 'pointer',
};
