import React, { useMemo } from 'react';
import { C } from '../../data/configConstants';
import { DEFAULT_TIER_FEATURES, TIER_FEATURE_LABELS } from '../../data/settingsConstants';
import { FORGE_HOME_COPY } from '../../data/forgeHomeCopy';
import { FREE_FILE_KEYS } from '../../lib/tierFileGate';
import SettingsPanelShell, { SettingsCard } from './SettingsPanelShell';

export default function WorkspaceOverviewPanel({ tier, isAdmin, tierFeatures, featureBucket }) {
  const bucket = isAdmin ? 'team' : (featureBucket || (tier === 'team' ? 'team' : 'free'));
  const features = tierFeatures?.[bucket] || DEFAULT_TIER_FEATURES[bucket] || DEFAULT_TIER_FEATURES.free;

  const rows = useMemo(
    () =>
      Object.entries(TIER_FEATURE_LABELS).map(([key, label]) => ({
        key,
        label,
        enabled: !!features[key],
      })),
    [features],
  );

  const enabledCount = rows.filter((r) => r.enabled).length;

  return (
    <SettingsPanelShell
      tabId="workspace-overview"
      title="Forge capabilities"
      description="What your current plan unlocks in the Home forge panel, generation pipeline, and export gates."
      badges={[bucket.toUpperCase(), `${enabledCount}/${rows.length} features`]}
    >
      <SettingsCard title="PACK OUTPUT">
        <p style={{ margin: '0 0 8px', fontSize: 13, color: C.onSurfVar, lineHeight: 1.5 }}>
          {bucket === 'free'
            ? `Free preview: ${FREE_FILE_KEYS.size} IDE-openable files (handoff, INDEX, AGENTS.md, PRD, schema).`
            : FORGE_HOME_COPY.projectIrNote}
        </p>
        {bucket !== 'free' && (
          <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar, lineHeight: 1.45 }}>
            {FORGE_HOME_COPY.freeUpgradeBlurb.replace('Team unlocks ', 'Your Team plan includes ')}
          </p>
        )}
      </SettingsCard>

      <SettingsCard title="FEATURE GATES">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
          {rows.map((row) => (
            <div
              key={row.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 8,
                background: C.white,
                border: `1px solid ${row.enabled ? `${C.green}44` : `${C.outlineVar}33`}`,
                opacity: row.enabled ? 1 : 0.75,
              }}
            >
              <span style={{ fontSize: 12 }}>{row.enabled ? '✓' : '○'}</span>
              <span style={{ fontSize: 11.5, color: row.enabled ? C.navy : C.outline, fontWeight: row.enabled ? 600 : 500 }}>
                {row.label}
              </span>
            </div>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard title="WORKFLOW MAP">
        <p style={{ margin: 0, fontSize: 12, color: C.onSurfVar, lineHeight: 1.55, fontFamily: C.mono }}>
          {FORGE_HOME_COPY.workflowSubtitle}
        </p>
      </SettingsCard>
    </SettingsPanelShell>
  );
}
