import React, { useState } from 'react';
import { C } from '../../data/configConstants';
import { DEF_DEV_FLAGS, TIER_FEATURE_LABELS, TIER_FEATURE_ORDER, DEFAULT_TIER_FEATURES } from '../../data/settingsConstants';
import SettingsPanelShell from './SettingsPanelShell';
import Spin from '../Common/Spin';

function MantraVisualFlow({ currentTier, devFlags }) {
  const globalCfg = devFlags.global || DEF_DEV_FLAGS.global;
  const tierCfg = devFlags[currentTier] || DEF_DEV_FLAGS[currentTier];

  const engineActive = globalCfg.mantraEngineStatus === 'active';
  const nodeActiveStyle = { border: `2px solid ${C.orange}`, background: `${C.orange}11`, opacity: 1, boxShadow: `0 0 12px ${C.orange}33` };
  const nodeInactiveStyle = { border: `2px solid ${C.outlineVar}`, background: C.surfLow, opacity: 0.6 };

  const Node = ({ title, isActive, children }) => (
    <div style={{
      padding: 12, borderRadius: 8, transition: 'all 0.3s', flex: 1, minWidth: 140,
      ...(isActive ? nodeActiveStyle : nodeInactiveStyle),
    }}>
      <div style={{ fontFamily: C.mono, fontSize: 10, color: isActive ? C.orange : C.outline, marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 11, color: C.onSurf }}>{children}</div>
    </div>
  );

  const Arrow = ({ isActive }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, color: isActive ? C.orange : C.outlineVar, transition: 'color 0.3s' }}>→</div>
  );

  return (
    <div style={{ background: C.surf, border: `1px solid ${C.outlineVar}66`, borderRadius: 12, padding: '16px 12px', marginBottom: 24, maxWidth: '90vw', overflowX: 'auto' }}>
      <h4 style={{ fontFamily: C.mono, fontSize: 11, color: C.navy, letterSpacing: '0.05em', marginBottom: 16 }}>VISUAL FLOW ENGINE</h4>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, flexWrap: 'nowrap', minWidth: 'min-content' }}>
        <Node title="INPUT" isActive>Request Received</Node>
        <Arrow isActive={engineActive} />
        <Node title="POLICY (TIER)" isActive={engineActive}>
          {currentTier.toUpperCase()}<br />Tokens: {tierCfg.aiMaxOutputTokens}
        </Node>
        <Arrow isActive={engineActive} />
        <Node title="CONTEXT" isActive={engineActive}>
          Compression: {tierCfg.enableContextCompression ? 'ON' : 'OFF'}<br />
          MCPs: {Object.values(tierCfg.allowedMcps || {}).filter(Boolean).length} Active
        </Node>
        <Arrow isActive={engineActive} />
        <Node title="MANTRA ENGINE" isActive={engineActive}>
          Strategy: {globalCfg.routingStrategy}<br />Temp: {tierCfg.aiTemperature}
        </Node>
        <Arrow isActive={engineActive && tierCfg.enableSelfCorrection} />
        <Node title="VALIDATION" isActive={engineActive && tierCfg.enableSelfCorrection}>
          Self-Correction: {tierCfg.enableSelfCorrection ? 'ACTIVE' : 'DISABLED'}
        </Node>
        <Arrow isActive={engineActive} />
        <Node title="OUTPUT" isActive={engineActive}>
          Delay: {tierCfg.simulatedDelayFile}ms<br />Response Sent
        </Node>
      </div>
      {!engineActive && (
        <div style={{ marginTop: 12, fontSize: 11, color: C.red, display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: C.red }} />
          Mantra Engine globally disabled. Requests will fail or bypass processing.
        </div>
      )}
    </div>
  );
}

export function SettingsStatusMessage({ status }) {
  if (!status?.message) return null;
  const isError = status.type === 'error';
  return (
    <div style={{
      padding: '10px 14px',
      borderRadius: 8,
      fontSize: 12,
      marginBottom: 12,
      background: isError ? 'rgba(234,67,53,0.08)' : 'rgba(52,168,83,0.08)',
      border: `1px solid ${isError ? 'rgba(234,67,53,0.2)' : 'rgba(52,168,83,0.2)'}`,
      color: isError ? '#c5221f' : '#137333',
    }}>
      {status.message}
    </div>
  );
}

export function DevFlagsPanel({
  devFlags,
  devFlagsTier,
  setDevFlagsTier,
  onFlagChange,
  onSave,
  onReset,
  saving,
  status,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1 }} className="fi">
      <div>
        <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>
          Engine & developer flags
        </h3>
        <p style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.5 }}>
          Superadmin controls for generation engine behavior, tier simulation, and diagnostic tooling.
          Changes sync to the server and apply to all connected clients on save.
          <strong style={{ display: 'block', marginTop: 6, fontWeight: 600 }}>Note:</strong> Legacy Pro billing maps to the <em>team</em> engine bucket at runtime.
        </p>
      </div>

      <SettingsStatusMessage status={status} />

      <div style={{ display: 'flex', gap: 8, padding: 6, background: C.surfLow, borderRadius: 10, border: `1px solid ${C.outlineVar}66` }}>
        {['global', 'free', 'team'].map(tier => (
          <button
            key={tier}
            type="button"
            onClick={() => setDevFlagsTier(tier)}
            style={{
              flex: 1, padding: '8px 0', borderRadius: 6,
              background: devFlagsTier === tier ? '#fff' : 'transparent',
              color: devFlagsTier === tier ? C.navy : C.onSurfVar,
              fontWeight: devFlagsTier === tier ? 600 : 500,
              boxShadow: devFlagsTier === tier ? '0 2px 4px rgba(0,0,0,0.04)' : 'none',
              border: 'none', cursor: 'pointer', fontSize: 13, textTransform: 'capitalize',
            }}
          >
            {tier}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
        <MantraVisualFlow currentTier={devFlagsTier === 'global' ? 'free' : devFlagsTier} devFlags={devFlags} />

        {devFlagsTier === 'global' ? (
          <>
            <FlagSection title="GLOBAL ENGINE PARAMS">
              <label style={labelBlock}>
                <span style={labelTitle}>Mantra Engine Status</span>
                <select
                  value={devFlags.global?.mantraEngineStatus || 'active'}
                  onChange={e => onFlagChange('global', 'mantraEngineStatus', e.target.value)}
                  style={selectStyle}
                >
                  <option value="active">Active (processing requests)</option>
                  <option value="disabled">Disabled (bypass processing)</option>
                </select>
              </label>
              <label style={labelBlock}>
                <span style={labelTitle}>Routing Strategy</span>
                <select
                  value={devFlags.global?.routingStrategy || 'quality-optimized'}
                  onChange={e => onFlagChange('global', 'routingStrategy', e.target.value)}
                  style={selectStyle}
                >
                  <option value="quality-optimized">Quality optimized</option>
                  <option value="cost-optimized">Cost optimized</option>
                  <option value="speed-optimized">Speed optimized</option>
                </select>
              </label>
            </FlagSection>

            <FlagSection title="DIAGNOSTIC TOGGLES">
              <CheckboxRow
                checked={!!devFlags.global?.showDebugLogs}
                onChange={v => onFlagChange('global', 'showDebugLogs', v)}
                title="Show workspace debug logs panel"
                hint="Collapsible developer console with project stats and payload metrics."
              />
              <CheckboxRow
                checked={!!devFlags.global?.bypassValidationWarnings}
                onChange={v => onFlagChange('global', 'bypassValidationWarnings', v)}
                title="Bypass validation warning banners"
                hint="Suppress yellow warnings in the workspace editor."
              />
              <CheckboxRow
                checked={!!devFlags.global?.autoMcpSync}
                onChange={v => onFlagChange('global', 'autoMcpSync', v)}
                title="Auto-sync MCP active pack"
                hint="Push generated pack to the local MCP server after each save."
              />
            </FlagSection>
          </>
        ) : (
          <>
            <FlagSection title="SIMULATION DELAYS">
              <RangeRow
                label="Metadata simulation delay"
                value={devFlags[devFlagsTier]?.simulatedDelayMeta || 0}
                min={0} max={3000} step={50}
                onChange={v => onFlagChange(devFlagsTier, 'simulatedDelayMeta', v)}
              />
              <RangeRow
                label="File generation simulation delay"
                value={devFlags[devFlagsTier]?.simulatedDelayFile || 0}
                min={0} max={3000} step={50}
                onChange={v => onFlagChange(devFlagsTier, 'simulatedDelayFile', v)}
              />
            </FlagSection>

            <FlagSection title="AI RESOURCE BUDGETS">
              <label style={labelBlock}>
                <span style={labelTitle}>Max token budget multiplier</span>
                <select
                  value={devFlags[devFlagsTier]?.maxTokenMultiplier || 1.0}
                  onChange={e => onFlagChange(devFlagsTier, 'maxTokenMultiplier', parseFloat(e.target.value))}
                  style={selectStyle}
                >
                  {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map(v => (
                    <option key={v} value={v}>{v}x</option>
                  ))}
                </select>
              </label>
              <RangeRow
                label="AI temperature"
                value={devFlags[devFlagsTier]?.aiTemperature || 0.7}
                min={0} max={1.5} step={0.05}
                onChange={v => onFlagChange(devFlagsTier, 'aiTemperature', v)}
              />
              <RangeRow
                label="Max output tokens"
                value={devFlags[devFlagsTier]?.aiMaxOutputTokens || 2500}
                min={500} max={8192} step={100}
                onChange={v => onFlagChange(devFlagsTier, 'aiMaxOutputTokens', v)}
                suffix=" tokens"
              />
              <CheckboxRow
                checked={!!devFlags[devFlagsTier]?.enableContextCompression}
                onChange={v => onFlagChange(devFlagsTier, 'enableContextCompression', v)}
                title="Enable context compression"
                hint="Trims obsolete file contexts from prompt history."
              />
              <CheckboxRow
                checked={!!devFlags[devFlagsTier]?.enableSelfCorrection}
                onChange={v => onFlagChange(devFlagsTier, 'enableSelfCorrection', v)}
                title="Enable AI self-correction"
                hint="Allows validation engine repair loops on errors."
              />
            </FlagSection>

            <FlagSection title="ALLOWED MCP INTEGRATIONS">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {Object.keys(DEF_DEV_FLAGS.free.allowedMcps || {}).map(mcpKey => (
                  <label key={mcpKey} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.onSurf, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={!!devFlags[devFlagsTier]?.allowedMcps?.[mcpKey]}
                      onChange={(e) => {
                        const updated = { ...devFlags[devFlagsTier]?.allowedMcps, [mcpKey]: e.target.checked };
                        onFlagChange(devFlagsTier, 'allowedMcps', updated);
                      }}
                    />
                    {mcpKey}
                  </label>
                ))}
              </div>
            </FlagSection>
          </>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
          <button type="button" onClick={onReset} disabled={saving} style={secondaryBtn}>Reset to defaults</button>
          <button type="button" onClick={onSave} disabled={saving} style={primaryBtn}>
            {saving ? <><Spin size={12} color="#fff" /> Saving…</> : 'Save & sync to server'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Shown when a settings section requires a higher plan. */
export function SettingsTierGatePanel({ title, description, onUpgrade, upgrading }) {
  return (
    <SettingsPanelShell tabId="tier-gate" title={title}>
      <div style={{
        background: C.surfLow,
        border: `1px dashed ${C.outlineVar}`,
        borderRadius: 12,
        padding: 24,
        textAlign: 'center',
        maxWidth: 420,
        margin: '40px auto',
      }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>🔒</div>
        <h4 style={{ margin: '0 0 8px', fontFamily: C.head, color: C.navy, fontSize: 18 }}>Team plan required</h4>
        <p style={{ margin: '0 0 20px', fontSize: 13, color: C.onSurfVar, lineHeight: 1.5 }}>
          {description}
        </p>
        <button
          type="button"
          onClick={() => onUpgrade?.('team')}
          disabled={upgrading}
          style={{
            background: C.orange,
            color: '#fff',
            border: 'none',
            borderRadius: 8,
            padding: '10px 20px',
            fontSize: 13,
            fontWeight: 600,
            cursor: upgrading ? 'wait' : 'pointer',
            opacity: upgrading ? 0.7 : 1,
          }}
        >
          {upgrading ? 'Opening checkout…' : 'Upgrade to Team'}
        </button>
      </div>
    </SettingsPanelShell>
  );
}

const labelBlock = { display: 'block', marginBottom: 12 };
const labelTitle = { fontSize: 12, fontWeight: 600, color: C.navy, marginBottom: 6, display: 'block' };
const selectStyle = { padding: '10px 14px', borderRadius: 8, border: `1px solid ${C.outlineVar}`, background: '#fff', fontSize: 13, width: '100%' };
const primaryBtn = { padding: '10px 20px', borderRadius: 8, border: 'none', background: C.orange, color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 };
const secondaryBtn = { padding: '10px 20px', borderRadius: 8, border: `1px solid ${C.outlineVar}`, background: '#fff', color: C.onSurfVar, fontWeight: 500, fontSize: 13, cursor: 'pointer' };

function FlagSection({ title, children }) {
  return (
    <div style={{ background: C.surfLow, border: `1px solid ${C.outlineVar}33`, borderRadius: 12, padding: 16 }}>
      <div style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, marginBottom: 12, letterSpacing: '0.05em' }}>{title}</div>
      {children}
    </div>
  );
}

function CheckboxRow({ checked, onChange, title, hint }) {
  return (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', marginBottom: 10 }}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ marginTop: 3 }} />
      <div>
        <span style={{ fontSize: 13, fontWeight: 600, color: C.navy }}>{title}</span>
        {hint && <div style={{ fontSize: 11, color: C.onSurfVar, marginTop: 2 }}>{hint}</div>}
      </div>
    </label>
  );
}

function RangeRow({ label, value, min, max, step, onChange, suffix = 'ms' }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: C.navy, fontWeight: 600, marginBottom: 6 }}>
        <span>{label}</span>
        <span style={{ fontFamily: C.mono, color: C.orange }}>{value}{suffix}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(parseFloat(e.target.value))} style={{ width: '100%', accentColor: C.orange }} />
    </div>
  );
}

export function DeveloperConnectionPanel({ apiBase, onTest, testing, testResult }) {
  const [localOverride, setLocalOverride] = useState(() => {
    try { return localStorage.getItem('mantra-api-base-override') || ''; } catch { return ''; }
  });

  const effectiveBase = localOverride || apiBase || window.location.origin;

  const handleSaveOverride = () => {
    if (localOverride.trim()) {
      localStorage.setItem('mantra-api-base-override', localOverride.trim());
    } else {
      localStorage.removeItem('mantra-api-base-override');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, flex: 1 }} className="fi">
      <div>
        <h3 style={{ fontFamily: C.head, fontSize: 24, fontWeight: 700, color: C.navy, marginBottom: 4 }}>Backend connection</h3>
        <p style={{ fontSize: 13, color: C.onSurfVar, lineHeight: 1.6 }}>
          Mantra Forge talks to a Hono backend for auth, MCP, billing, and AI proxying.
          In local dev, set <code style={{ fontFamily: C.mono, fontSize: 11 }}>VITE_API_URL</code> in your <code style={{ fontFamily: C.mono, fontSize: 11 }}>.env</code> file (e.g. <code style={{ fontFamily: C.mono, fontSize: 11 }}>http://localhost:3001</code>).
        </p>
      </div>

      <div style={{ background: C.surfLow, border: `1px solid ${C.outlineVar}33`, borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>CONFIGURED API BASE (from VITE_API_URL)</label>
          <div style={{ fontSize: 14, fontFamily: C.mono, color: C.navy, marginTop: 6, wordBreak: 'break-all' }}>
            {apiBase || <span style={{ color: C.outline }}>Not set — using same origin ({typeof window !== 'undefined' ? window.location.origin : ''})</span>}
          </div>
        </div>

        <div>
          <label style={{ fontFamily: C.mono, fontSize: 10, color: C.outline, letterSpacing: '0.05em' }}>LOCAL OVERRIDE (browser cache only)</label>
          <input
            value={localOverride}
            onChange={e => setLocalOverride(e.target.value)}
            placeholder="http://localhost:3001"
            style={{ width: '100%', marginTop: 6, padding: '10px 14px', borderRadius: 8, border: `1px solid ${C.outlineVar}`, fontFamily: C.mono, fontSize: 13 }}
          />
          <p style={{ fontSize: 11, color: C.onSurfVar, marginTop: 6 }}>
            Optional runtime override stored in localStorage. Prefer <code style={{ fontFamily: C.mono }}>VITE_API_URL</code> for permanent config.
          </p>
          <button type="button" onClick={handleSaveOverride} style={{ ...secondaryBtn, marginTop: 8 }}>Save override</button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" onClick={() => onTest(effectiveBase)} disabled={testing} style={primaryBtn}>
            {testing ? <><Spin size={12} color="#fff" /> Testing…</> : 'Test connection'}
          </button>
          {testResult && (
            <span style={{ fontSize: 12, color: testResult.ok ? C.green : C.red }}>
              {testResult.ok ? `✓ Connected (${testResult.message})` : `✗ ${testResult.message}`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function TierFeaturesPanel({ tierFeatures, loading, saving, onChange, onSave, status }) {
  const tiers = ['free', 'pro', 'team'];

  const featureKeysForTier = (tier) => {
    const keys = new Set([
      ...TIER_FEATURE_ORDER,
      ...Object.keys(DEFAULT_TIER_FEATURES[tier] || {}),
      ...Object.keys(tierFeatures?.[tier] || {}),
    ]);
    return TIER_FEATURE_ORDER.filter((key) => keys.has(key));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto', flex: 1, paddingRight: 4 }}>
      <SettingsStatusMessage status={status} />
      <div style={{ background: 'rgba(26, 77, 143, 0.06)', border: `1px solid ${C.navy}33`, borderRadius: 12, padding: '12px 16px' }}>
        <div style={{ fontSize: 12, fontWeight: 'bold', color: C.navy }}>Dynamic feature allocation</div>
        <div style={{ fontSize: 11, color: C.onSurfVar, marginTop: 2, lineHeight: 1.45 }}>
          Toggles control forge generation gates and the Workspace → Forge capabilities panel.
          Settings navigation (Integrations, Monitoring) is gated separately by subscription tier and superadmin role.
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, padding: 20 }}><Spin size={12} /> Loading…</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
          {tiers.map(tier => (
            <div key={tier} style={{
              background: C.surfLow, borderRadius: 12, padding: 18,
              border: tier === 'team' ? `2px solid ${C.navy}` : `1px solid ${C.outlineVar}33`,
            }}>
              <div style={{ fontFamily: C.mono, fontSize: 11, fontWeight: 700, color: C.navy, borderBottom: `1px solid ${C.outlineVar}22`, paddingBottom: 8, marginBottom: 12, textTransform: 'uppercase' }}>
                {tier} tier
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {featureKeysForTier(tier).map((featKey) => (
                  <label key={`${tier}-${featKey}`} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={!!tierFeatures[tier]?.[featKey]}
                      onChange={(e) => onChange(tier, featKey, e.target.checked)}
                    />
                    <span title={featKey}>{TIER_FEATURE_LABELS[featKey] || featKey}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" onClick={onSave} disabled={saving || loading} style={primaryBtn}>
          {saving ? <><Spin size={12} color="#fff" /> Saving…</> : 'Save tier features'}
        </button>
      </div>
    </div>
  );
}
