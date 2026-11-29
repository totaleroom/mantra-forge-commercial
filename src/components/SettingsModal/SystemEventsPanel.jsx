import React, { useCallback, useEffect, useState } from 'react';
import { C } from '../../data/configConstants';
import { getApiBase } from '../../lib/settingsApi';
import Spin from '../Common/Spin';
import SettingsPanelShell, { SettingsCard } from './SettingsPanelShell';

const LEVEL_COLORS = {
  error: C.orange,
  warn: '#c9a227',
  info: C.onSurfVar,
};

function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function SystemEventsPanel({ isAdmin }) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [pruning, setPruning] = useState(false);

  const apiBase = getApiBase() || (typeof window !== 'undefined' ? window.location.origin : '');

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (levelFilter) params.set('level', levelFilter);
      if (sourceFilter) params.set('source', sourceFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '100');
      const res = await fetch(`${apiBase}/api/admin/system-events?${params}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setEvents(data.events || []);
      setTotal(data.total ?? 0);
      setStats(data.stats || null);
    } catch (e) {
      setError(e.message || 'Failed to load system events');
      setEvents([]);
    }
    setLoading(false);
  }, [apiBase, isAdmin, levelFilter, sourceFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePrune = async () => {
    setPruning(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/system-events/prune`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retentionDays: 30 }),
      });
      if (!res.ok) throw new Error('Prune failed');
      await load();
    } catch (e) {
      setError(e.message || 'Prune failed');
    }
    setPruning(false);
  };

  if (!isAdmin) {
    return (
      <SettingsPanelShell
        tabId="system-events"
        title="System event log"
        description="Server and client errors are captured automatically. Superadmin access is required to review the full log."
      >
        <SettingsCard title="ACCESS">
          <p style={{ margin: 0, fontSize: 13, color: C.onSurfVar, lineHeight: 1.5 }}>
            Sign in as a superadmin to browse trapped errors, warnings, and client crashes from production.
          </p>
        </SettingsCard>
      </SettingsPanelShell>
    );
  }

  return (
    <SettingsPanelShell
      tabId="system-events"
      title="System event log"
      description="Trapped server and client errors for debugging. Events are retained for 30 days and deduplicated on ingest."
      badges={[`${total} total`]}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onClick={load} disabled={loading} style={primaryBtn}>
          {loading ? <><Spin size={12} color="#fff" /> Loading…</> : '↻ Refresh'}
        </button>
        <button type="button" onClick={handlePrune} disabled={pruning} style={secondaryBtn}>
          {pruning ? 'Pruning…' : 'Prune events >30d'}
        </button>
        <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} style={selectStyle}>
          <option value="">All levels</option>
          <option value="error">Error</option>
          <option value="warn">Warn</option>
          <option value="info">Info</option>
        </select>
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} style={selectStyle}>
          <option value="">All sources</option>
          <option value="client">Client</option>
          <option value="server">Server</option>
          <option value="api">API</option>
          <option value="generation">Generation</option>
          <option value="docs">Docs</option>
          <option value="auth">Auth</option>
        </select>
        <input
          type="search"
          placeholder="Search message, path…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          style={searchStyle}
        />
      </div>

      {stats && (
        <SettingsCard title="SUMMARY">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12, fontFamily: C.mono, color: C.onSurfVar }}>
            {Object.entries(stats.byLevel || {}).map(([lvl, n]) => (
              <span key={lvl} style={{ color: LEVEL_COLORS[lvl] || C.onSurfVar }}>
                {lvl}: {n}
              </span>
            ))}
            <span style={{ opacity: 0.5 }}>|</span>
            {Object.entries(stats.bySource || {}).map(([src, n]) => (
              <span key={src}>{src}: {n}</span>
            ))}
          </div>
        </SettingsCard>
      )}

      {error && (
        <SettingsCard title="ERRORS" tone="warn">
          <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar }}>{error}</p>
        </SettingsCard>
      )}

      <SettingsCard title={`EVENTS (${events.length} shown)`}>
        {events.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: C.onSurfVar }}>
            {loading ? 'Loading…' : 'No events match your filters. Errors will appear here when they occur.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {events.map((ev) => {
              const open = expandedId === ev.id;
              return (
                <div
                  key={ev.id}
                  style={{
                    border: `1px solid ${LEVEL_COLORS[ev.level] || C.outlineVar}44`,
                    borderRadius: 8,
                    background: '#fff',
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : ev.id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 12px',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: LEVEL_COLORS[ev.level], textTransform: 'uppercase' }}>
                            {ev.level}
                          </span>
                          <span style={{ fontSize: 10, color: C.onSurfVar, fontFamily: C.mono }}>{ev.source}</span>
                          {ev.fingerprint && (
                            <span style={{ fontSize: 10, color: C.onSurfVar, opacity: 0.7 }}>#{ev.fingerprint}</span>
                          )}
                        </div>
                        <div style={{ fontSize: 13, color: C.navy, lineHeight: 1.4, wordBreak: 'break-word' }}>
                          {ev.message}
                        </div>
                        {ev.path && (
                          <div style={{ fontSize: 10, color: C.onSurfVar, marginTop: 4, fontFamily: C.mono, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ev.path}
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: 10, color: C.onSurfVar, whiteSpace: 'nowrap', flexShrink: 0 }}>
                        {formatTime(ev.createdAt)}
                      </span>
                    </div>
                  </button>
                  {open && (
                    <div style={{ padding: '0 12px 12px', borderTop: `1px solid ${C.outlineVar}33` }}>
                      {ev.stack && <pre style={preStyle}>{ev.stack}</pre>}
                      {ev.metadata && <pre style={preStyle}>{ev.metadata}</pre>}
                      <div style={{ fontSize: 10, color: C.onSurfVar, fontFamily: C.mono, marginTop: 8 }}>
                        {ev.userId && <div>user: {ev.userId}</div>}
                        {ev.workspaceId && <div>workspace: {ev.workspaceId}</div>}
                        {ev.userAgent && <div>ua: {ev.userAgent}</div>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SettingsCard>
    </SettingsPanelShell>
  );
}

const primaryBtn = {
  padding: '10px 16px',
  borderRadius: 8,
  border: 'none',
  background: C.orange,
  color: '#fff',
  fontWeight: 600,
  fontSize: 13,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};
const secondaryBtn = {
  padding: '10px 16px',
  borderRadius: 8,
  border: `1px solid ${C.outlineVar}`,
  background: '#fff',
  color: C.onSurfVar,
  fontWeight: 500,
  fontSize: 13,
  cursor: 'pointer',
};
const selectStyle = {
  padding: '8px 10px',
  borderRadius: 8,
  border: `1px solid ${C.outlineVar}`,
  fontSize: 12,
  background: '#fff',
};
const searchStyle = {
  padding: '8px 12px',
  borderRadius: 8,
  border: `1px solid ${C.outlineVar}`,
  fontSize: 12,
  minWidth: 180,
  flex: 1,
};
const preStyle = {
  margin: '8px 0 0',
  fontSize: 10,
  fontFamily: C.mono,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  background: '#f6f3f2',
  padding: 10,
  borderRadius: 6,
  maxHeight: 240,
  overflow: 'auto',
  color: C.onSurfVar,
};
