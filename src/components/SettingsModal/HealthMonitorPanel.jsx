import React, { useCallback, useEffect, useState } from 'react';
import { C, PROVIDERS, PMAP } from '../../data/configConstants';
import { getApiBase, testBackendHealth, fetchRuntimeSettings } from '../../lib/settingsApi';
import { getResolvedTierFlags, loadDevFlagsFromStorage } from '../../lib/devFlags';
import Spin from '../Common/Spin';
import SettingsPanelShell, { SettingsCard, HealthRow } from './SettingsPanelShell';

export default function HealthMonitorPanel({ cfg, tier, isAdmin, onRunDbStress, dbStressLoading, dbStressResult }) {
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState(null);
  const [runtime, setRuntime] = useState(null);
  const [error, setError] = useState('');
  const [latencyMs, setLatencyMs] = useState(null);
  const [mcpEligible, setMcpEligible] = useState(null);

  const apiBase = getApiBase() || (typeof window !== 'undefined' ? window.location.origin : '');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    const started = performance.now();
    try {
      const h = await testBackendHealth();
      setLatencyMs(Math.round(performance.now() - started));
      setHealth(h);
    } catch (e) {
      setHealth(null);
      setError(e.message || 'Backend health check failed');
    }
    try {
      const rt = await fetchRuntimeSettings();
      setRuntime(rt);
    } catch {
      setRuntime(null);
    }
    try {
      const res = await fetch(`${apiBase}/api/user/mcp-token`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setMcpEligible(!!data.eligible);
      }
    } catch {
      setMcpEligible(null);
    }
    setLoading(false);
  }, [apiBase]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const provider = PMAP[cfg?.providerId] || PROVIDERS[0];
  const apiKey = cfg?.apiKey || cfg?.providerKeys?.[cfg?.providerId];
  const providerOk = !provider?.needsKey || !!apiKey;
  const devFlags = loadDevFlagsFromStorage();
  const tierFlags = getResolvedTierFlags(devFlags, tier);
  const engineOn = devFlags.global?.mantraEngineStatus !== 'disabled';

  return (
    <SettingsPanelShell
      tabId="health"
      title="System health"
      description="Live connectivity and engine readiness for this browser session. Run checks after changing API URL, provider keys, or deployment target."
      badges={[tier?.toUpperCase() || 'FREE']}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          style={primaryBtn}
        >
          {loading ? <><Spin size={12} color="#fff" /> Checking…</> : '↻ Run health check'}
        </button>
        {isAdmin && onRunDbStress && (
          <button type="button" onClick={onRunDbStress} disabled={dbStressLoading} style={secondaryBtn}>
            {dbStressLoading ? 'DB stress…' : 'SQLite concurrency test'}
          </button>
        )}
      </div>

      {error && (
        <SettingsCard title="ERRORS" tone="warn">
          <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar, lineHeight: 1.45 }}>{error}</p>
        </SettingsCard>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <SettingsCard title="CONNECTIVITY">
          <HealthRow label="API base" value={apiBase || '(same origin)'} status={health ? 'ok' : 'error'} />
          <HealthRow label="Backend /api/health" value={health ? `ok · ${latencyMs}ms` : 'unreachable'} status={health ? 'ok' : 'error'} />
          {health && (
            <>
              <HealthRow label="Uptime" value={`${health.uptime}s`} status="ok" />
              <HealthRow label="Environment" value={health.environment} status="neutral" />
              <HealthRow label="Version" value={health.version || '—'} status="neutral" />
            </>
          )}
        </SettingsCard>

        <SettingsCard title="BYOK PROVIDER">
          <HealthRow label="Active provider" value={provider?.name || cfg?.providerId || '—'} status={providerOk ? 'ok' : 'warn'} />
          <HealthRow label="Model" value={cfg?.customModel || cfg?.model || '—'} status="neutral" />
          <HealthRow label="API key" value={providerOk ? 'Configured' : 'Missing — add in AI providers tab'} status={providerOk ? 'ok' : 'warn'} />
          {cfg?.customBase && <HealthRow label="Custom base" value={cfg.customBase} status="neutral" />}
        </SettingsCard>

        <SettingsCard title="ENGINE & TIER">
          <HealthRow label="Billing tier" value={runtime?.tier || tier || 'free'} status="neutral" />
          <HealthRow label="Mantra engine" value={engineOn ? 'active' : 'disabled'} status={engineOn ? 'ok' : 'error'} />
          <HealthRow label="Routing" value={devFlags.global?.routingStrategy || 'quality-optimized'} status="neutral" />
          <HealthRow label="Max output tokens" value={String(tierFlags.aiMaxOutputTokens || '—')} status="neutral" />
          <HealthRow label="Temperature" value={String(tierFlags.aiTemperature ?? '—')} status="neutral" />
          <HealthRow label="Self-correction" value={tierFlags.enableSelfCorrection ? 'on' : 'off'} status={tierFlags.enableSelfCorrection ? 'ok' : 'warn'} />
          <HealthRow label="MCP eligible" value={mcpEligible === null ? '—' : mcpEligible ? 'yes' : 'Team required'} status={mcpEligible ? 'ok' : 'warn'} />
        </SettingsCard>
      </div>

      {dbStressResult && (
        <SettingsCard title="DB STRESS (ADMIN)" tone={dbStressResult.ok ? 'ok' : 'warn'}>
          <pre style={{ margin: 0, fontSize: 11, fontFamily: C.mono, whiteSpace: 'pre-wrap', color: C.onSurfVar }}>
            {JSON.stringify(dbStressResult, null, 2)}
          </pre>
        </SettingsCard>
      )}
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
