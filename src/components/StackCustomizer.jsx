import React, { useMemo } from 'react';
import { C } from '../data/configConstants';
import { FORGE_HOME_COPY, tierLockedTooltip } from '../data/forgeHomeCopy';
import { resolveStack } from '../lib/stackResolver';
import { Sparkles, Layers, SlidersHorizontal, Lock, ChevronDown, ChevronUp, Database } from 'lucide-react';

const MODES = [
  { id: 'ai', label: 'AI Pick', icon: Sparkles, desc: 'Synergistic stack from your idea' },
  { id: 'golden', label: 'Golden Path', icon: Layers, desc: 'Proven architecture presets' },
  { id: 'custom', label: 'Customize', icon: SlidersHorizontal, desc: 'Pick every layer yourself' },
];

export default function StackCustomizer({
  mode,
  idea,
  tags,
  setTags,
  isFree,
  canGoldenPaths = isFree === undefined ? true : !isFree,
  canCustomizeStack = isFree === undefined ? true : !isFree,
  canAyuArchitect = canCustomizeStack,
  goldenPaths = [],
  onApplyGoldenPath,
  onAiPick,
  onOpenAyu,
  suggesting = false,
  stackMode,
  setStackMode,
  showAdvanced,
  setShowAdvanced,
  ayuApplied = false,
  showAyuNudge = false,
  directiveClarity = null,
  onToggleAdvanced,
}) {
  const resolved = useMemo(() => resolveStack(mode, tags, idea), [mode, tags, idea]);

  const handleModeClick = (id) => {
    if (!canGoldenPaths && id === 'golden') return;
    if (!canCustomizeStack && id === 'custom') return;
    setStackMode(id);
    if (id === 'custom') {
      setShowAdvanced?.(true);
    }
    if (id === 'ai') {
      setTags(resolveStack(mode, tags, idea).tags);
      onAiPick?.();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: C.outline, letterSpacing: '0.08em', marginBottom: 6 }}>
          STEP 2 — TECH STACK
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {MODES.map((m) => {
            const Icon = m.icon;
            const locked = (!canGoldenPaths && m.id === 'golden') || (!canCustomizeStack && m.id === 'custom');
            const active = stackMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeClick(m.id)}
                title={locked ? tierLockedTooltip(m.label) : m.desc}
                style={{
                  padding: '8px 6px',
                  borderRadius: 8,
                  border: `1px solid ${active ? C.navy : C.outlineVar}`,
                  background: active ? C.surfLow : C.white,
                  cursor: locked ? 'not-allowed' : 'pointer',
                  opacity: locked ? 0.55 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {locked ? <Lock size={14} color={C.outline} /> : <Icon size={14} color={active ? C.navy : C.onSurfVar} />}
                <span style={{ fontSize: 9, fontWeight: 700, color: active ? C.navy : C.navy }}>{m.label}</span>
              </button>
            );
          })}
        </div>
        {(!canGoldenPaths && !canCustomizeStack) && (
          <p style={{ fontSize: 9.5, color: C.orange, marginTop: 6, lineHeight: 1.35 }}>
            {FORGE_HOME_COPY.freeStackHint}
          </p>
        )}
      </div>

      <div
        style={{
          background: C.surfLow,
          borderRadius: 8,
          padding: '10px 12px',
          border: `1px solid ${C.outlineVar}22`,
          maxHeight: 120,
          overflowY: 'auto',
        }}
        className="orange-scroll"
      >
        <div style={{ fontSize: 10, fontWeight: 600, color: C.navy, marginBottom: 8 }}>
          Your stack (DB · API · UI aligned)
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {resolved.summary.map((row) => (
            <div
              key={row.layer}
              style={{
                fontSize: 9,
                padding: '4px 8px',
                borderRadius: 6,
                background: C.white,
                border: `1px solid ${C.outlineVar}33`,
                lineHeight: 1.3,
              }}
            >
              <span style={{ color: C.outline, fontWeight: 600 }}>{row.layer}: </span>
              <span style={{ color: C.navy, fontWeight: 600 }}>{row.choice}</span>
            </div>
          ))}
        </div>
      </div>

      {canAyuArchitect && onOpenAyu && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            type="button"
            onClick={onOpenAyu}
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 8,
              border: `1px solid ${C.outlineVar}`,
              background: C.white,
              color: C.navy,
              fontSize: 10.5,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <Database size={14} color={C.orange} />
            <span>Ayu Architect — Define DB &amp; API</span>
            {directiveClarity?.shouldProbeAyu && !ayuApplied && (
              <span style={{ fontSize: 8, color: C.onSurfVar, fontWeight: 600 }}>
                ({FORGE_HOME_COPY.ayuProbeBadge})
              </span>
            )}
            {ayuApplied && <span style={{ fontSize: 8, color: C.green, fontWeight: 700 }}>✓ Applied</span>}
          </button>
          {showAyuNudge && (
            <p style={{ fontSize: 9.5, color: C.onSurfVar, margin: 0, lineHeight: 1.35 }}>
              Ayu merged DB/API notes into your directives. Re-run AI Pick below to refresh stack recommendations.
            </p>
          )}
        </div>
      )}

      {stackMode === 'golden' && canGoldenPaths && goldenPaths.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }} className="orange-scroll">
          {goldenPaths.map((gp) => (
            <button
              key={gp.name}
              type="button"
              onClick={() => onApplyGoldenPath?.(gp)}
              style={{
                textAlign: 'left',
                padding: '8px 10px',
                borderRadius: 8,
                border: `1px solid ${C.outlineVar}`,
                background: C.white,
                cursor: 'pointer',
                fontSize: 10,
              }}
            >
              <div style={{ fontWeight: 700, color: C.navy }}>{gp.name}</div>
              <div style={{ color: C.onSurfVar, marginTop: 2 }}>{gp.desc}</div>
            </button>
          ))}
        </div>
      )}

      {stackMode === 'ai' && onAiPick && (
        <button
          type="button"
          onClick={onAiPick}
          disabled={suggesting || !idea.trim()}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: `1px solid ${C.orange}44`,
            background: 'rgba(255,68,0,0.06)',
            color: C.orange,
            fontSize: 10,
            fontWeight: 600,
            cursor: idea.trim() ? 'pointer' : 'not-allowed',
          }}
        >
          {suggesting ? 'Analyzing idea…' : showAyuNudge ? '↻ Re-run AI Pick (after Ayu)' : '↻ Run AI Pick from directives'}
        </button>
      )}

      {canCustomizeStack && (stackMode === 'ai' || stackMode === 'custom' || showAdvanced) && (
        <button
          type="button"
          onClick={() => {
            const next = !showAdvanced;
            setShowAdvanced?.(next);
            onToggleAdvanced?.(next);
          }}
          style={{
            background: 'none',
            border: 'none',
            fontSize: 10,
            color: C.navy,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: 0,
          }}
        >
          {showAdvanced ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {showAdvanced ? 'Hide parameter pills' : 'Show parameter pills to fine-tune'}
        </button>
      )}
    </div>
  );
}
