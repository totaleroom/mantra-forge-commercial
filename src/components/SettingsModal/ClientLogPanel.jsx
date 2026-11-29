import React, { useCallback, useEffect, useState } from 'react';
import { C } from '../../data/configConstants';
import {
  clearClientLogs,
  collectPerfSnapshot,
  readClientLogs,
} from '../../lib/clientLogBuffer';
import SettingsPanelShell, { SettingsCard } from './SettingsPanelShell';

const LEVEL_COLOR = {
  error: C.red,
  warn: '#F9A825',
  perf: C.navy,
  info: C.onSurfVar,
};

export default function ClientLogPanel() {
  const [logs, setLogs] = useState(() => readClientLogs());
  const [perf, setPerf] = useState(null);
  const [filter, setFilter] = useState('all');

  const refresh = useCallback(() => {
    setLogs(readClientLogs());
  }, []);

  useEffect(() => {
    const onLog = () => refresh();
    window.addEventListener('mantra-client-log', onLog);
    return () => window.removeEventListener('mantra-client-log', onLog);
  }, [refresh]);

  const runPerf = () => {
    const result = collectPerfSnapshot();
    if (result.ok) setPerf(result.snapshot);
    refresh();
  };

  const filtered = logs.filter((e) => filter === 'all' || e.level === filter);

  const exportLogs = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mantra_session_log_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <SettingsPanelShell
      tabId="client-logs"
      title="Session log"
      description="Lightweight local ring buffer (max 48 entries). Nothing is sent until an error is reported to the server. Open this tab whenever you need traces or a perf snapshot."
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" onClick={refresh} style={btnPrimary}>↻ Refresh</button>
        <button type="button" onClick={runPerf} style={btnSecondary}>⚡ Perf snapshot</button>
        <button type="button" onClick={exportLogs} disabled={!logs.length} style={btnSecondary}>⬇ Export JSON</button>
        <button
          type="button"
          onClick={() => {
            if (confirm('Clear local session log?')) {
              clearClientLogs();
              setPerf(null);
              refresh();
            }
          }}
          style={btnDanger}
        >
          Clear log
        </button>
        <a
          href="https://pagespeed.web.dev/analysis?url=https://mantraroom.my.id"
          target="_blank"
          rel="noopener noreferrer"
          style={{ ...btnSecondary, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
        >
          Lighthouse ↗
        </a>
      </div>

      {perf && (
        <SettingsCard title="LATEST PERF SNAPSHOT">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, fontSize: 11, fontFamily: C.mono }}>
            {perf.timing && (
              <>
                <Metric label="TTFB" value={`${perf.timing.ttfbMs} ms`} />
                <Metric label="DOM ready" value={`${perf.timing.domMs} ms`} />
                <Metric label="Load" value={`${perf.timing.loadMs} ms`} />
              </>
            )}
            {perf.fcpMs != null && <Metric label="FCP" value={`${perf.fcpMs} ms`} />}
            <Metric label="JS transfer" value={`${perf.resources.scriptTransferKb} KB`} />
            <Metric label="Script requests" value={String(perf.resources.scripts)} />
            {perf.memory && <Metric label="JS heap" value={`${perf.memory.usedMb} / ${perf.memory.totalMb} MB`} />}
            {perf.connection && <Metric label="Network" value={perf.connection.effectiveType || '—'} />}
          </div>
        </SettingsCard>
      )}

      <SettingsCard title={`LOG ENTRIES (${filtered.length})`}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
          {['all', 'info', 'warn', 'error', 'perf'].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              style={{
                ...btnSecondary,
                padding: '4px 10px',
                fontSize: 10,
                background: filter === f ? `${C.orange}14` : '#fff',
                borderColor: filter === f ? C.orange : C.outlineVar,
                color: filter === f ? C.orange : C.onSurfVar,
              }}
            >
              {f}
            </button>
          ))}
        </div>

        {!filtered.length ? (
          <p style={{ margin: 0, fontSize: 12, color: C.outline }}>
            No entries yet. Page loads, navigation, and errors are recorded automatically.
          </p>
        ) : (
          <div
            style={{
              maxHeight: 360,
              overflowY: 'auto',
              fontFamily: C.mono,
              fontSize: 10,
              lineHeight: 1.5,
              border: `1px solid ${C.outlineVar}44`,
              borderRadius: 8,
              background: '#fafafa',
            }}
          >
            {[...filtered].reverse().map((entry, i) => (
              <div
                key={`${entry.t}-${i}`}
                style={{
                  padding: '6px 10px',
                  borderBottom: `1px solid ${C.outlineVar}22`,
                  color: LEVEL_COLOR[entry.level] || C.onSurfVar,
                }}
              >
                <span style={{ color: C.outline }}>{entry.t.replace('T', ' ').slice(0, 19)}</span>
                {' · '}
                <span style={{ fontWeight: 700, textTransform: 'uppercase' }}>{entry.level}</span>
                {' — '}
                {entry.msg}
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

      <p style={{ margin: 0, fontSize: 11, color: C.outline, lineHeight: 1.45 }}>
        Tip: Run <strong>Perf snapshot</strong> after the workspace loads to capture TTFB, FCP, and JS weight for this session.
        Server-side errors appear in <em>Event log</em> (superadmin).
      </p>
    </SettingsPanelShell>
  );
}

function Metric({ label, value }) {
  return (
    <div style={{ padding: 8, background: '#fff', borderRadius: 6, border: `1px solid ${C.outlineVar}33` }}>
      <div style={{ color: C.outline, fontSize: 9, letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ color: C.navy, fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  );
}

const btnPrimary = {
  padding: '8px 14px',
  borderRadius: 8,
  border: 'none',
  background: C.orange,
  color: '#fff',
  fontWeight: 600,
  fontSize: 12,
  cursor: 'pointer',
};
const btnSecondary = {
  padding: '8px 14px',
  borderRadius: 8,
  border: `1px solid ${C.outlineVar}`,
  background: '#fff',
  color: C.onSurfVar,
  fontWeight: 500,
  fontSize: 12,
  cursor: 'pointer',
};
const btnDanger = {
  ...btnSecondary,
  color: C.red,
  borderColor: `${C.red}44`,
};
