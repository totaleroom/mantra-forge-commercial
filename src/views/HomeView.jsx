import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { 
  ArrowLeftRight, Minimize2, Maximize2, ExternalLink, X, MoveHorizontal, Globe, Link2, FolderOpen, Palette, Check,
  Brain, Database, Building2, Bot, Zap, Plug, Rocket, Key, FileText, GitMerge, MapPin, User, BookOpen, Terminal, File, Loader2
} from 'lucide-react';
import { 
  C, 
  PROVIDERS, 
  PMAP, 
  TAG_GROUPS, 
  TAG_SECTIONS, 
  AGENT_TAG_GROUPS,
  AGENT_TAG_SECTIONS,
  HELP_LOOKUP,
  getSubscriptionTier
} from '../data/configConstants';
import { 
  getFiles, 
  callAI, 
  ENHANCE_SYS, 
  MANTRA_SUGGEST_SYS 
} from '../lib/forgeEngine';
import { parsePenpotTokens } from '../lib/penpotParser';

import { loadIdx } from '../lib/storage';
import Modal from '../components/Common/Modal';
import AyuArchitectModal from '../components/AyuArchitectModal';
import DirectiveClarityBanner from '../components/DirectiveClarityBanner';
import HandoverPanel from '../components/HandoverPanel';
import FeedbackCard from '../components/FeedbackCard';
import StackCustomizer from '../components/StackCustomizer';
import ForgeWorkflowStrip from '../components/ForgeWorkflowStrip';
import ContextFilesMapPanel from '../components/ContextFilesMapPanel';
import FloatingPanel from '../components/FloatingPanel';
import { resolveStack, getFreePreviewStack } from '../lib/stackResolver';
import { mergeIdeaWithBlueprint, hasAyuSection } from '../lib/ideaMerge';
import {
  DIRECTIVE_EXPANSION_MODES,
  analyzeDirectiveClarity,
  buildDirectiveExpansion,
  getClarityNudgeMessage,
} from '../lib/directiveClarity';
import { DIRECTIVE_PLACEHOLDER, DIRECTIVE_PROMPT_HINTS } from '../data/forgeWorkflowSteps';
import { fetchSystemPrompts, fetchDevFlags } from '../lib/settingsApi';
import { saveDevFlagsToStorage } from '../lib/devFlags';
import { TECH_DATABASE, evaluateComprehensiveArchitecture } from '../data/techDatabase';
import { findTechIdByLabel, flattenTagSelections, getTechDatabaseFlat } from '../lib/learningCenterUtils';
import { getParameterOptionGuide } from '../data/parameterOptionGuide';
import { getPreviewFiles } from '../lib/previewFiles';
import { useTierCapabilities } from '../context/AppSettingsContext';
import { useLayoutProfile } from '../hooks/useBreakpoint';
import { FORGE_HOME_COPY } from '../data/forgeHomeCopy';
import { GOLDEN_PATHS } from '../data/goldenPaths';

const Spin = ({ size = 16, color = '#fff' }) => (
  <Loader2 size={size} color={color} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
);
import { EDUCATIONAL_DICTIONARY } from '../data/educationalDictionary';

const API_BASE = import.meta.env.VITE_API_URL || "";


// HelpSidePanel (re-styled side navigation/help drawer)
function HelpSidePanel({
  mode,
  tags,
  setTags,
  inspectedTag,
  setInspectedTag,
  onClose,
  learningMode,
  setLearningMode,
  workflowHint,
  stackMode,
  aiRecommendedTags = [],
  tagGroups,
  billingTier = 'free',
  canGoldenPaths = false,
  canCustomizeStack = false,
  embeddedInFloating = false,
}) {
  const flatSelectedLabels = useMemo(
    () => Object.values(tags || {}).flat(),
    [tags],
  );
  const evalData = useMemo(
    () => evaluateComprehensiveArchitecture(flatSelectedLabels, ''),
    [flatSelectedLabels],
  );
  const previewFileCount = useMemo(
    () => getPreviewFiles(mode, tags, billingTier).length,
    [mode, tags, billingTier],
  );
  const activeSelections = useMemo(
    () => flattenTagSelections(tags, tagGroups),
    [tags, tagGroups],
  );

  const { overallScore, insights, costNotes, redditNotes, benchNotes } = evalData;

  const TECH_DATABASE_FLAT = getTechDatabaseFlat();

  const [activeTab, setActiveTab] = useState('evaluation');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [inspectedTechId, setInspectedTechId] = useState(null);
  const [focusedParameter, setFocusedParameter] = useState(null);
  const [appliedPath, setAppliedPath] = useState(null);

  const focusParameter = (groupId, name) => {
    const techId = findTechIdByLabel(name);
    if (techId) {
      setInspectedTechId(techId);
      setFocusedParameter(null);
      setActiveTab('dictionary');
      return;
    }
    setFocusedParameter({ groupId, name });
    setInspectedTechId(null);
    setActiveTab('evaluation');
  };

  // Sync inspectedTag from Configure Environment pills
  useEffect(() => {
    if (!inspectedTag?.name) return;
    focusParameter(inspectedTag.groupId, inspectedTag.name);
    setInspectedTag(null);
  }, [inspectedTag, setInspectedTag]);

  // Keep evaluation in sync when stack changes while Learning Center is open
  useEffect(() => {
    if (activeSelections.length === 0) {
      setFocusedParameter(null);
    }
  }, [activeSelections.length]);

  const applyGoldenPath = (path) => {
    if (!canGoldenPaths) return;
    if (typeof setTags === 'function') {
      setTags(path.tags);
      setAppliedPath(path.name);
      setTimeout(() => {
        setAppliedPath(null);
      }, 3000);
    }
  };

  const getSentimentEmoji = (sent) => {
    if (sent === 'positive') return '🟢 Positive';
    if (sent === 'mixed') return '🟡 Mixed';
    return '🔴 Negative';
  };

  return (
    <aside style={{
      boxSizing: 'border-box',
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      minWidth: 0
    }}>
      {/* HEADER */}
      {!embeddedInFloating && (
      <div style={{
        padding: '10px 16px',
        borderBottom: `1px solid ${C.outlineVar}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: C.surfLow
      }}>
        <div>
          <span style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.12em', color: C.outline, textTransform: 'uppercase'}}>
            Mantra Forge Learning Engine
          </span>
          <h4 style={{fontFamily: C.head, fontSize: 13, fontWeight: 700, color: C.navy, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6}}>
            Learning Center & Guidance
          </h4>
        </div>
        <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
          {learningMode === 'floating' ? (
            <>
              <button 
                onClick={() => setLearningMode('minimized')} 
                style={{background: 'none', border: 'none', cursor: 'pointer', color: C.outline}}
                title="Minimize"
              >
                <Minimize2 size={16} />
              </button>
              <button 
                onClick={() => setLearningMode('docked')} 
                style={{background: 'none', border: 'none', cursor: 'pointer', color: C.outline}}
                title="Dock to Sidebar"
              >
                <Maximize2 size={16} />
              </button>
            </>
          ) : (
            <button 
              onClick={() => setLearningMode('floating')} 
              style={{background: 'none', border: 'none', cursor: 'pointer', color: C.outline}}
              title="Pop Out Window"
            >
              <ExternalLink size={16} />
            </button>
          )}
          <button 
            onClick={onClose} 
            style={{background: 'none', border: 'none', cursor: 'pointer', color: C.outline}}
          >
            <X size={18} />
          </button>
        </div>
      </div>
      )}
      <div style={{
        display: 'flex',
        borderBottom: `1px solid ${C.outlineVar}22`,
        background: C.surfLow,
        padding: '0 16px',
        gap: 24,
        justifyContent: 'flex-start'
      }}>
        {['evaluation', 'dictionary', 'goldenPaths'].map(tab => {
          const isActive = activeTab === tab;
          const labels = {
            evaluation: '📊 Evaluation',
            dictionary: '📖 Dictionary',
            goldenPaths: '🧶 Red Lines'
          };
          return (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setInspectedTechId(null);
              }}
              className={`forge-lc-tab ${isActive ? 'forge-lc-tab--active' : ''}`}
              style={{ fontFamily: C.body }}
            >
              {labels[tab]}
            </button>
          );
        })}
      </div>

      {/* BODY CONTENT */}
      <div className="orange-scroll" style={{flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 12}}>

        {workflowHint && (
          <div className="forge-callout-neutral">
            <span style={{ fontFamily: C.mono, fontSize: 8, color: C.outline, fontWeight: 700, letterSpacing: '0.08em' }}>WORKFLOW TIP</span>
            <p style={{ margin: '4px 0 0' }}>{workflowHint}</p>
          </div>
        )}

        {activeSelections.length > 0 ? (
          <div style={{
            background: C.white,
            border: `1px solid ${C.outlineVar}`,
            borderRadius: 10,
            padding: 10,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
              <span style={{ fontFamily: C.mono, fontSize: 8, letterSpacing: '0.08em', color: C.outline, fontWeight: 700 }}>
                YOUR PARAMETER PICKS ({activeSelections.length})
              </span>
              <span style={{ fontSize: 9, color: C.onSurfVar }}>
                {previewFileCount} file{previewFileCount === 1 ? '' : 's'} queued · {stackMode === 'ai' ? 'AI Pick' : stackMode === 'golden' ? 'Golden Path' : 'Custom'}
              </span>
            </div>
            <p style={{ fontSize: 10, color: C.onSurfVar, margin: '0 0 8px', lineHeight: 1.35 }}>
              Click any pill below — or in Configure Environment — to see what it changes in your context pack.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {activeSelections.map((sel) => {
                const isAi = aiRecommendedTags.includes(sel.value);
                const isFocused = focusedParameter?.name === sel.value || (sel.techId && inspectedTechId === sel.techId);
                return (
                  <button
                    key={`${sel.groupId}-${sel.value}`}
                    type="button"
                    onClick={() => focusParameter(sel.groupId, sel.value)}
                    style={{
                      fontSize: 9.5,
                      padding: '4px 8px',
                      borderRadius: 9999,
                      border: `1px solid ${isFocused ? C.navy : C.outlineVar}`,
                      background: isFocused ? C.surfLow : C.surfLow,
                      color: isFocused ? C.navy : C.onSurf,
                      cursor: 'pointer',
                      fontWeight: isFocused ? 700 : 500,
                    }}
                  >
                    {isAi ? '✨ ' : ''}{sel.value}
                  </button>
                );
              })}
            </div>
          </div>
        ) : !canCustomizeStack && (
          <div style={{
            background: 'rgba(255, 68, 0, 0.04)',
            border: `1px dashed ${C.orange}33`,
            borderRadius: 10,
            padding: '12px 14px',
          }}>
            <div style={{ fontFamily: C.mono, fontSize: 8, letterSpacing: '0.08em', color: C.orange, fontWeight: 700, marginBottom: 6 }}>
              FREE TIER — HEURISTIC STACK
            </div>
            <p style={{ fontSize: 10.5, color: C.onSurfVar, margin: '0 0 8px', lineHeight: 1.45 }}>
              {FORGE_HOME_COPY.learningCenterFreeEmpty}
            </p>
            <p style={{ fontSize: 9.5, color: C.onSurfVar, margin: 0, lineHeight: 1.35 }}>
              {previewFileCount} preview file{previewFileCount === 1 ? '' : 's'} queued from directive text · stack mode: {stackMode === 'ai' ? 'AI inferred' : stackMode}
            </p>
          </div>
        )}
        
        {/* ============================================================== */}
        {/* TAB 1: ARCHITECTURAL EVALUATION */}
        {/* ============================================================== */}
        {activeTab === 'evaluation' && (
          <div style={{display: 'flex', flexDirection: 'column', gap: 12}} className="fi">

            {focusedParameter && (
              <div style={{
                background: C.surfLow,
                border: `1px solid ${C.outlineVar}`,
                borderRadius: 10,
                padding: 12,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <span style={{ fontFamily: C.mono, fontSize: 8, color: C.outline, letterSpacing: '0.08em' }}>
                      {(tagGroups.find((g) => g.id === focusedParameter.groupId)?.label) || 'PARAMETER'}
                    </span>
                    <h5 style={{ fontSize: 14, fontWeight: 700, color: C.navy, margin: '2px 0 0' }}>
                      {focusedParameter.name}
                    </h5>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFocusedParameter(null)}
                    style={{ background: 'none', border: 'none', color: C.outline, cursor: 'pointer', fontSize: 16 }}
                  >
                    ×
                  </button>
                </div>
                {HELP_LOOKUP[focusedParameter.groupId] && (
                  <p style={{ fontSize: 11, color: C.onSurf, lineHeight: 1.5, margin: '8px 0 0' }}>
                    <strong style={{ color: C.navy }}>{HELP_LOOKUP[focusedParameter.groupId].type}:</strong>{' '}
                    {HELP_LOOKUP[focusedParameter.groupId].text}
                  </p>
                )}
                {(() => {
                  const guide = getParameterOptionGuide(focusedParameter.name);
                  if (!guide) return null;
                  return (
                    <p style={{ fontSize: 11, color: C.onSurfVar, lineHeight: 1.5, margin: '8px 0 0' }}>
                      {guide.body}
                    </p>
                  );
                })()}
                {!HELP_LOOKUP[focusedParameter.groupId] && !getParameterOptionGuide(focusedParameter.name) && (
                  <p style={{ fontSize: 11, color: C.onSurfVar, lineHeight: 1.5, margin: '8px 0 0' }}>
                    This parameter steers generated architecture docs, build order, and IDE rules. Combine it with AI Pick to validate cohesion.
                  </p>
                )}
              </div>
            )}
            {/* SCORE CARD */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(26,26,26,0.02) 0%, rgba(26,26,26,0.06) 100%)',
              border: `1px solid ${C.outlineVar}`,
              borderRadius: 12,
              padding: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.01)'
            }}>
              <div>
                <span style={{fontFamily: C.mono, fontSize: 9, fontWeight: 700, color: C.outline, letterSpacing: '0.05em'}}>
                  COMPATIBILITY SCORE
                </span>
                <p style={{fontSize: 11, color: C.onSurfVar, margin: '2px 0 0', lineHeight: 1.3}}>
                  {flatSelectedLabels.length > 0 
                    ? `Evaluating ${flatSelectedLabels.length} selected components.`
                    : 'Select options in the builder to calculate score.'}
                </p>
              </div>
              <div style={{
                fontSize: 20,
                fontWeight: 800,
                color: overallScore >= 8 ? C.green : (overallScore >= 6 ? C.amber : C.red),
                fontFamily: C.head,
                background: C.white,
                border: `2px solid ${overallScore >= 8 ? C.green : (overallScore >= 6 ? C.amber : C.red)}`,
                padding: '6px 14px',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
              }}>
                {overallScore}/10
              </div>
            </div>

            {/* CRITICAL WARNINGS */}
            {insights && insights.length > 0 ? (
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                <h5 style={{fontSize: 10, fontWeight: 700, color: C.red, fontFamily: C.mono, letterSpacing: '0.05em'}}>
                  CRITICAL WARNINGS
                </h5>
                {insights.map((ins, i) => (
                  <div 
                    key={i} 
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: ins.type === 'Critical' ? 'rgba(234,67,53,0.05)' : 'rgba(251,188,5,0.07)',
                      borderLeft: `3px solid ${ins.type === 'Critical' ? C.red : C.amber}`,
                      fontSize: 11.5,
                      color: C.onSurf,
                      lineHeight: 1.5
                    }}
                  >
                    <strong>{ins.type}:</strong> {ins.message}
                  </div>
                ))}
              </div>
            ) : (
              flatSelectedLabels.length > 0 && (
                <div style={{
                  background: 'rgba(52,168,83,0.04)',
                  borderLeft: `3px solid ${C.green}`,
                  padding: 12,
                  borderRadius: 8,
                  fontSize: 11.5,
                  color: C.onSurfVar,
                  lineHeight: 1.4
                }}>
                  ✨ <strong>Perfect Cohesion:</strong> No conflicting libraries or performance bottlenecks detected in your stack. Excellent engineering blueprint!
                </div>
              )
            )}

            {/* BENCHMARKS */}
            {benchNotes && benchNotes.length > 0 && (
              <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                <h5 style={{fontSize: 10, fontWeight: 700, color: C.navy, fontFamily: C.mono, letterSpacing: '0.05em'}}>
                  BENCHMARKS & PERF
                </h5>
                {benchNotes.map((b, i) => (
                  <div key={i}>
                    <span style={{fontSize: 11, fontWeight: 600, color: C.navy, display: 'block'}}>{b.label}</span>
                    <p style={{margin: '2px 0 0', fontSize: 11.5, color: C.onSurfVar, lineHeight: 1.5}}>{b.text}</p>
                  </div>
                ))}
              </div>
            )}

            {/* COST ANALYSIS */}
            {costNotes && costNotes.length > 0 && (
              <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                <h5 style={{fontSize: 10, fontWeight: 700, color: C.green, fontFamily: C.mono, letterSpacing: '0.05em'}}>
                  COST REALITY
                </h5>
                {costNotes.map((c, i) => (
                  <div key={i}>
                    <span style={{fontSize: 11, fontWeight: 600, color: C.green, display: 'block'}}>{c.label}</span>
                    <p style={{margin: '2px 0 0', fontSize: 11.5, color: C.onSurfVar, lineHeight: 1.5}}>{c.text}</p>
                  </div>
                ))}
              </div>
            )}

            {/* REDDIT SENTIMENT */}
            {redditNotes && redditNotes.length > 0 && (
              <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
                <h5 style={{fontSize: 10, fontWeight: 700, color: C.orange, fontFamily: C.mono, letterSpacing: '0.05em'}}>
                  COMMUNITY / REDDIT
                </h5>
                {redditNotes.map((r, i) => (
                  <div key={i} style={{padding: 10, background: C.surfLow, borderRadius: 8}}>
                    <span style={{fontSize: 11, fontWeight: 600, color: C.orange, display: 'block'}}>{r.label}</span>
                    <p style={{margin: '2px 0 0', fontSize: 11, color: C.onSurfVar, lineHeight: 1.5, fontStyle: 'italic'}}>
                      "{r.text}"
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* FALLBACK INSTRUCTION */}
            {insights.length === 0 && benchNotes.length === 0 && (
              <div style={{textAlign: 'center', color: C.outline, padding: '40px 0', fontSize: 12}}>
                <span>💡 Use the selector below or the builder tags to inspect parameter details.</span>
              </div>
            )}

            {/* INSPECT COMPONENT DETAILS SELECTOR */}
            <div style={{marginTop: 12, borderTop: `1px solid ${C.outlineVar}33`, paddingTop: 16}}>
              <h5 style={{fontSize: 10, fontWeight: 700, color: C.navy, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 8}}>
                INSPECT SPECIFIC TECH DETAILS
              </h5>
              <select 
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    const [gId, name] = val.split(':');
                    focusParameter(gId, name);
                  }
                }}
                value=""
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: `1px solid ${C.outlineVar}`,
                  fontSize: 11.5,
                  color: C.onSurf,
                  outline: 'none',
                  background: C.white,
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Choose technology to inspect --</option>
                {Object.entries(tags || {}).map(([gId, opts]) => {
                  const group = tagGroups.find(g => g.id === gId);
                  if (!group || !opts || opts.length === 0) return null;
                  return (
                    <optgroup key={gId} label={group.label}>
                      {opts.map(opt => (
                        <option key={opt} value={`${gId}:${opt}`}>{opt}</option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: TECH DICTIONARY (ENCYCLOPEDIA) */}
        {/* ============================================================== */}
        {activeTab === 'dictionary' && (
          <div style={{display: 'flex', flexDirection: 'column', gap: 14}} className="fi">
            {inspectedTechId ? (
              /* DETAILED VIEW FOR SINGLE TECH */
              (() => {
                const tagData = TECH_DATABASE_FLAT[inspectedTechId];
                const eduData = EDUCATIONAL_DICTIONARY[inspectedTechId];
                
                if (!tagData) return <div style={{fontSize: 12, color: C.outline}}>Loading details...</div>;
                
                return (
                  <div style={{display: 'flex', flexDirection: 'column', gap: 14}} className="fi">
                    {/* Header bar within details */}
                    <button 
                      onClick={() => setInspectedTechId(null)}
                      style={{
                        alignSelf: 'flex-start',
                        background: 'none',
                        border: 'none',
                        color: C.navy,
                        cursor: 'pointer',
                        fontSize: 12,
                        fontWeight: 600,
                        padding: 0,
                        fontFamily: C.body,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      ← Back to Encyclopedia
                    </button>
                    
                    <div>
                      <span style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.12em', color: C.outline, textTransform: 'uppercase'}}>
                        {eduData?.categoryLabel || tagData.catKey?.toUpperCase() || 'TECHNOLOGY'}
                      </span>
                      <h4 style={{fontFamily: C.head, fontSize: 16, fontWeight: 700, color: C.navy, marginTop: 2}}>
                        {tagData.label}
                      </h4>
                      <div style={{display: 'flex', gap: 8, marginTop: 4}}>
                        <span style={{fontSize: 10, background: C.surfLow, padding: '2px 6px', borderRadius: 4, color: C.onSurfVar}}>
                          ⭐ Score: {tagData.score}/10
                        </span>
                        <span style={{
                          fontSize: 10, 
                          background: tagData.sent === 'positive' ? 'rgba(52,168,83,0.06)' : (tagData.sent === 'mixed' ? 'rgba(251,188,5,0.07)' : 'rgba(234,67,53,0.06)'), 
                          padding: '2px 6px', 
                          borderRadius: 4, 
                          color: tagData.sent === 'positive' ? C.green : (tagData.sent === 'mixed' ? C.amber : C.red)
                        }}>
                          {getSentimentEmoji(tagData.sent)}
                        </span>
                      </div>
                    </div>

                    {/* Background explanation */}
                    {eduData?.background && (
                      <div style={{borderBottom: `1px solid ${C.outlineVar}22`, paddingBottom: 12}}>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.navy, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>
                          BACKGROUND & CONCEPT
                        </h5>
                        <p style={{fontSize: 12, color: C.onSurf, lineHeight: 1.5, margin: 0}}>{eduData.background}</p>
                      </div>
                    )}

                    {/* Benchmark info */}
                    {tagData.bench && (
                      <div>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.navy, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>BENCHMARKS & PERF</h5>
                        <p style={{fontSize: 12, color: C.onSurfVar, lineHeight: 1.5, margin: 0}}>{tagData.bench}</p>
                      </div>
                    )}

                    {/* Cost Reality */}
                    {tagData.cost && (
                      <div>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.green, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>COST REALITY</h5>
                        <p style={{fontSize: 12, color: C.onSurfVar, lineHeight: 1.5, margin: 0}}>{tagData.cost}</p>
                      </div>
                    )}

                    {/* Reddit Sentiment */}
                    {tagData.reddit && (
                      <div>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.orange, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>COMMUNITY SENTIMENT</h5>
                        <p style={{fontSize: 11, color: C.onSurfVar, lineHeight: 1.5, fontStyle: 'italic', background: C.surfLow, padding: 10, borderRadius: 8, margin: 0}}>
                          "{tagData.reddit}"
                        </p>
                      </div>
                    )}

                    {/* Pros and Cons side-by-side */}
                    <div style={{display: 'flex', gap: 12, marginTop: 4}}>
                      {tagData.pros && tagData.pros.length > 0 && (
                        <div style={{flex: 1}}>
                          <h5 style={{fontSize: 10, fontWeight: 700, color: C.green, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>PROS</h5>
                          <ul style={{paddingLeft: 12, fontSize: 11, color: C.onSurfVar, display: 'flex', flexDirection: 'column', gap: 4, margin: 0}}>
                            {tagData.pros.map((p, i) => <li key={i}>{p}</li>)}
                          </ul>
                        </div>
                      )}
                      {tagData.cons && tagData.cons.length > 0 && (
                        <div style={{flex: 1}}>
                          <h5 style={{fontSize: 10, fontWeight: 700, color: C.red, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>CONS</h5>
                          <ul style={{paddingLeft: 12, fontSize: 11, color: C.onSurfVar, display: 'flex', flexDirection: 'column', gap: 4, margin: 0}}>
                            {tagData.cons.map((c, i) => <li key={i}>{c}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Avoid if */}
                    {tagData.avoid && tagData.avoid.length > 0 && (
                      <div style={{background: 'rgba(234,67,53,0.04)', padding: 12, borderRadius: 8, borderLeft: `3px solid ${C.red}`}}>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.red, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 4}}>AVOID IF</h5>
                        <ul style={{paddingLeft: 12, fontSize: 11, color: C.red, display: 'flex', flexDirection: 'column', gap: 4, margin: 0}}>
                          {tagData.avoid.map((a, i) => <li key={i}>{a}</li>)}
                        </ul>
                      </div>
                    )}

                    {/* Visual Connection Graph */}
                    {eduData && (eduData.pairsWellWith?.length > 0 || eduData.conflictsWith?.length > 0) && (
                      <div style={{marginTop: 16, background: C.surfLow, borderRadius: 12, padding: 16, border: `1px solid ${C.outlineVar}44`}}>
                        <h5 style={{fontSize: 10, fontWeight: 700, color: C.navy, fontFamily: C.mono, letterSpacing: '0.05em', marginBottom: 20, textAlign: 'center'}}>
                          VISUAL CONNECTION GRAPH
                        </h5>
                        
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, position: 'relative' }}>
                          
                          {/* Central horizontal line behind everything */}
                          <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 2, background: `${C.outlineVar}33`, zIndex: 0 }} />

                          {/* Left side: Pairs */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end', flex: 1, zIndex: 1 }}>
                            {eduData.pairsWellWith?.length > 0 ? eduData.pairsWellWith.map(id => {
                              const optionObj = TECH_DATABASE_FLAT[id];
                              if (!optionObj) return null;
                              return (
                                <button
                                  key={id}
                                  onClick={() => setInspectedTechId(id)}
                                  style={{
                                    background: C.white, border: `1.5px solid ${C.navy}`, borderRadius: 20, padding: '4px 12px', fontSize: 10, color: C.navy, cursor: 'pointer', fontFamily: C.body, fontWeight: 600, boxShadow: `0 2px 8px ${C.navy}22`, transition: 'all 0.2s', position: 'relative'
                                  }}
                                  className="hv-lift"
                                >
                                  {optionObj.label}
                                </button>
                              );
                            }) : <span style={{fontSize: 10, color: C.outline, padding: '4px 12px', background: C.white, borderRadius: 20, border: `1px dashed ${C.outlineVar}`}}>No Pairs</span>}
                          </div>

                          {/* Center: Current Tech */}
                          <div style={{ background: C.navy, color: C.white, padding: '8px 16px', borderRadius: 24, fontSize: 11, fontWeight: 700, fontFamily: C.head, zIndex: 2, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', border: `2px solid ${C.white}`, textAlign: 'center', minWidth: 100 }}>
                            {tagData.label}
                          </div>

                          {/* Right side: Conflicts */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start', flex: 1, zIndex: 1 }}>
                            {eduData.conflictsWith?.length > 0 ? eduData.conflictsWith.map(id => {
                              const optionObj = TECH_DATABASE_FLAT[id];
                              if (!optionObj) return null;
                              return (
                                <button
                                  key={id}
                                  onClick={() => setInspectedTechId(id)}
                                  style={{
                                    background: C.white, border: `1.5px solid ${C.red}`, borderRadius: 20, padding: '4px 12px', fontSize: 10, color: C.red, cursor: 'pointer', fontFamily: C.body, fontWeight: 600, boxShadow: `0 2px 8px ${C.red}22`, transition: 'all 0.2s', position: 'relative'
                                  }}
                                  className="hv-lift"
                                >
                                  {optionObj.label}
                                </button>
                              );
                            }) : <span style={{fontSize: 10, color: C.outline, padding: '4px 12px', background: C.white, borderRadius: 20, border: `1px dashed ${C.outlineVar}`}}>No Conflicts</span>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              /* DICTIONARY LIST & FILTERING */
              <>
                {/* SEARCH BAR */}
                <div style={{position: 'relative'}}>
                  <input 
                    type="text" 
                    placeholder="Search 60+ technologies..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px 10px 32px',
                      borderRadius: 8,
                      border: `1px solid ${C.outlineVar}`,
                      fontSize: 12,
                      fontFamily: C.body,
                      outline: 'none',
                      transition: 'border-color 0.2s',
                      boxSizing: 'border-box'
                    }}
                  />
                  <span style={{position: 'absolute', left: 10, top: 10, color: C.outline, fontSize: 13}}>🔍</span>
                  {searchQuery && (
                    <button 
                      onClick={() => setSearchQuery('')}
                      style={{
                        position: 'absolute',
                        right: 10,
                        top: 7,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 16,
                        color: C.outline
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* CATEGORY FILTER PILLS */}
                <div style={{
                  display: 'flex', 
                  flexWrap: 'wrap', 
                  gap: 4, 
                  borderBottom: `1px solid ${C.outlineVar}15`, 
                  paddingBottom: 12
                }}>
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'frontend', label: 'Frontend' },
                    { id: 'backend', label: 'Backend' },
                    { id: 'db', label: 'Database' },
                    { id: 'ai', label: 'AI SDK' },
                    { id: 'auth', label: 'Auth' },
                    { id: 'api', label: 'API' },
                    { id: 'state', label: 'State' },
                    { id: 'caching', label: 'Caching' },
                    { id: 'deploy', label: 'Deployment' },
                    { id: 'jobs', label: 'Queues' },
                    { id: 'money', label: 'Monetization' },
                    { id: 'scale', label: 'Scale' },
                    { id: 'uiAnimation', label: 'UI/Animation' },
                    { id: 'formValidation', label: 'Forms' },
                    { id: 'tooling', label: 'Tooling' },
                    { id: 'realtimeMessaging', label: 'Realtime' },
                    { id: 'extraAuth', label: 'Security' },
                    { id: 'extraDeploy', label: 'DevOps' },
                    { id: 'extraFrontend', label: 'SPA/Web' }
                  ].map(cat => {
                    const isSelected = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setActiveCategory(cat.id)}
                        style={{
                          background: isSelected ? C.navy : C.surfLow,
                          border: 'none',
                          borderRadius: 9999,
                          padding: '4px 10px',
                          fontSize: 9.5,
                          fontWeight: isSelected ? 600 : 500,
                          color: isSelected ? '#fff' : C.onSurfVar,
                          cursor: 'pointer',
                          fontFamily: C.body,
                          transition: 'all 0.15s'
                        }}
                        className="hv-lift"
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* TECH LISTINGS */}
                <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                  {Object.keys(TECH_DATABASE_FLAT)
                    .filter(key => {
                      const item = TECH_DATABASE_FLAT[key];
                      const edu = EDUCATIONAL_DICTIONARY[key];
                      // Category Filter
                      if (activeCategory !== 'all' && item.catKey !== activeCategory) return false;
                      // Search Query Filter
                      if (searchQuery) {
                        const cleanQuery = searchQuery.toLowerCase();
                        const labelMatch = item.label?.toLowerCase().includes(cleanQuery);
                        const backgroundMatch = edu?.background?.toLowerCase().includes(cleanQuery);
                        return labelMatch || backgroundMatch;
                      }
                      return true;
                    })
                    .sort((a, b) => TECH_DATABASE_FLAT[a].label.localeCompare(TECH_DATABASE_FLAT[b].label))
                    .map(key => {
                      const item = TECH_DATABASE_FLAT[key];
                      const isOptionSelected = flatSelectedLabels.includes(item.label);
                      return (
                        <div
                          key={key}
                          onClick={() => setInspectedTechId(key)}
                          style={{
                            background: C.white,
                            border: `1px solid ${isOptionSelected ? C.navy : C.outlineVar}33`,
                            borderRadius: 8,
                            padding: '10px 12px',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            transition: 'all 0.15s',
                            boxShadow: isOptionSelected ? `0 2px 6px ${C.navy}08` : 'none'
                          }}
                          className="hv-lift tech-item-row"
                        >
                          <div style={{display: 'flex', flexDirection: 'column', gap: 2}}>
                            <span style={{fontSize: 12, fontWeight: 600, color: C.navy}}>
                              {item.label}
                              {isOptionSelected && (
                                <span style={{
                                  fontSize: 8.5, 
                                  marginLeft: 6, 
                                  background: `${C.navy}15`, 
                                  color: C.navy, 
                                  padding: '1px 5px', 
                                  borderRadius: 4,
                                  fontWeight: 600
                                }}>
                                  ACTIVE
                                </span>
                              )}
                            </span>
                            <span style={{fontSize: 9.5, color: C.outline, textTransform: 'uppercase', fontFamily: C.mono}}>
                              {TECH_DATABASE[item.catKey]?.label || item.catKey}
                            </span>
                          </div>
                          <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                            <span style={{
                              fontSize: 9.5, 
                              color: item.sent === 'positive' ? C.green : (item.sent === 'mixed' ? C.amber : C.red),
                              fontWeight: 600
                            }}>
                              ⭐ {item.score}
                            </span>
                            <span style={{color: C.outlineVar, fontSize: 11}}>➔</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: GOLDEN PATHS & RED LINES */}
        {/* ============================================================== */}
        {activeTab === 'goldenPaths' && (
          <div style={{display: 'flex', flexDirection: 'column', gap: 16}} className="fi">
            <div style={{
              background: 'rgba(123,97,255,0.03)',
              border: `1px solid ${C.navy}22`,
              borderRadius: 10,
              padding: 12,
              fontSize: 11.5,
              color: C.onSurfVar,
              lineHeight: 1.4
            }}>
              💡 <strong>Golden Paths:</strong> Select pre-configured tech combinations compiled by experts. Applying a path updates your active layout and recalculates compatibility instantly.
            </div>

            {!canGoldenPaths && (
              <div style={{ background: C.white, border: `1px solid ${C.outlineVar}44`, borderRadius: 12, padding: 24, textAlign: 'center', color: C.onSurfVar, fontSize: 12 }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>🔒</div>
                <strong style={{ color: C.navy }}>{FORGE_HOME_COPY.goldenPathsLockedTitle}</strong>
                <p style={{ marginTop: 6, color: C.outline, lineHeight: 1.4 }}>{FORGE_HOME_COPY.goldenPathsLockedBody}</p>
              </div>
            )}

            {canGoldenPaths && GOLDEN_PATHS.map((path, idx) => {
              const isApplied = appliedPath === path.name;
              
              return (
                <div 
                  key={idx}
                  style={{
                    background: C.white,
                    border: `1px solid ${C.outlineVar}44`,
                    borderRadius: 12,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.01)'
                  }}
                >
                  <div>
                    <h5 style={{fontSize: 13, fontWeight: 700, color: C.navy, margin: 0}}>{path.name}</h5>
                    <p style={{fontSize: 11.5, color: C.onSurfVar, marginTop: 4, lineHeight: 1.4}}>{path.desc}</p>
                  </div>

                  {/* Badges preview */}
                  <div style={{display: 'flex', flexWrap: 'wrap', gap: 4, margin: '4px 0'}}>
                    {Object.entries(path.tags).flatMap(([k, v]) => v).slice(0, 7).map((lbl, tagIdx) => (
                      <span key={tagIdx} style={{
                        fontSize: 9, 
                        background: C.surfLow, 
                        color: C.onSurfVar, 
                        padding: '2px 6px', 
                        borderRadius: 4,
                        fontFamily: C.body
                      }}>
                        {lbl}
                      </span>
                    ))}
                    {Object.entries(path.tags).flatMap(([k, v]) => v).length > 7 && (
                      <span style={{fontSize: 9, color: C.outline, padding: '2px 4px'}}>
                        +{Object.entries(path.tags).flatMap(([k, v]) => v).length - 7} more
                      </span>
                    )}
                  </div>

                  {/* Architectural connection / Red Line */}
                  <div style={{
                    background: C.surfLow,
                    borderRadius: 8,
                    padding: 10,
                    borderLeft: `3.5px solid ${C.navy}`
                  }}>
                    <span style={{fontSize: 9, fontFamily: C.mono, color: C.navy, fontWeight: 700, letterSpacing: '0.05em', display: 'block', marginBottom: 2}}>
                      THE ARCHITECTURAL CONNECTION (RED LINE)
                    </span>
                    <p style={{fontSize: 11, color: C.onSurf, margin: 0, lineHeight: 1.4}}>{path.redLine}</p>
                  </div>

                  {/* Apply Button */}
                  <button
                    onClick={() => applyGoldenPath(path)}
                    style={{
                      alignSelf: 'stretch',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: `1px solid ${isApplied ? C.green : C.navy}`,
                      background: isApplied ? C.green : C.navy,
                      color: C.white,
                      fontFamily: C.body,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      marginTop: 6
                    }}
                    className="hv-lift"
                  >
                    {isApplied ? '✔ Golden Path Stack Applied!' : '⚡ Apply Stack Pattern'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}

// EnhanceModal
function EnhanceModal({ original, enhanced, onApply, onDiscard }) {
  return (
    <Modal onClose={onDiscard}>
      <h3 style={{fontFamily: C.head, fontSize: 18, fontWeight: 700, color: C.navy, marginBottom: 12}}>AI Enhanced Prompt Suggestions</h3>
      <p style={{fontSize: 12, color: C.onSurfVar, marginBottom: 16, lineHeight: 1.5}}>
        We have optimized your description to provide concrete details for the context generator.
      </p>
      
      <div style={{
        background: C.surfLow,
        border: `1px solid ${C.outlineVar}`,
        borderRadius: 8,
        padding: 14,
        fontSize: 13,
        color: C.onSurf,
        fontFamily: C.body,
        lineHeight: 1.55,
        maxHeight: 180,
        overflowY: 'auto',
        marginBottom: 20
      }}>
        {enhanced}
      </div>

      <div style={{display: 'flex', gap: 8, justifyContent: 'flex-end'}}>
        <button 
          onClick={onDiscard} 
          style={{padding: '9px 18px', borderRadius: 6, border: `1px solid ${C.outlineVar}`, background: 'transparent', cursor: 'pointer', fontSize: 12}}
        >
          Discard
        </button>
        <button 
          onClick={onApply} 
          style={{padding: '9px 22px', borderRadius: 6, border: 'none', background: C.orange, color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 600}}
        >
          Apply Suggestions
        </button>
      </div>
    </Modal>
  );
}

// SavePresetModal
function SavePresetModal({ onClose, onConfirm, nameInput, setNameInput, saving }) {
  return (
    <Modal onClose={onClose}>
      <h3 style={{fontFamily: C.head, fontSize: 18, fontWeight: 700, color: C.navy, marginBottom: 10}}>Save Stack Configuration</h3>
      <p style={{fontSize: 12, color: C.onSurfVar, marginBottom: 14}}>Save this stack parameter configuration as a preset for junior devs.</p>
      
      <input 
        type="text" 
        value={nameInput} 
        onChange={e => setNameInput(e.target.value)} 
        placeholder="e.g. Next.js Postgres Prototype" 
        style={{
          width: '100%', 
          padding: '8px 12px', 
          border: `1px solid ${C.outlineVar}`, 
          borderRadius: 6, 
          fontSize: 13, 
          outline: 'none', 
          marginBottom: 20
        }}
      />

      <div style={{display: 'flex', gap: 8, justifyContent: 'flex-end'}}>
        <button 
          onClick={onClose} 
          style={{padding: '9px 18px', borderRadius: 6, border: `1px solid ${C.outlineVar}`, background: 'transparent', cursor: 'pointer', fontSize: 12}}
        >
          Cancel
        </button>
        <button 
          onClick={onConfirm} 
          disabled={saving || !nameInput.trim()}
          style={{
            padding: '9px 22px', 
            borderRadius: 6, 
            border: 'none', 
            background: C.navy, 
            color: '#fff', 
            cursor: nameInput.trim() ? 'pointer' : 'default', 
            fontSize: 12, 
            fontWeight: 600
          }}
        >
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>
    </Modal>
  );
}

// Helper to convert files download blob
function dlFile(content, fn) {
  try {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' })),
      download: fn
    });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 200);
  } catch {
    const w = window.open('', '_blank');
    if (w) {
      w.document.write('<pre style="font:12px monospace;padding:20px;white-space:pre-wrap">' + content.replace(/</g, '&lt;') + '</pre>');
      w.document.close();
    }
  }
}

function dlAll(pack) {
  const files = getFiles(pack.mode, pack.meta?.tags);
  const hdr = `# ${pack.meta.projectName}\n# ${pack.meta.oneLiner}\n\n`;
  const body = files.map(f => `${'═'.repeat(60)}\n## ${f.fn}\n${'═'.repeat(60)}\n\n${pack.files[f.key] || '(not generated)'}`).join('\n\n\n');
  dlFile(hdr + body, `${(pack.meta.projectName || 'project').toLowerCase().replace(/\s+/g, '-')}-context.md`);
}

// Geometric intersection helper
function getRectIntersection(c1, c2, w, h) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  if (dx === 0 && dy === 0) return c2;
  
  const ndx = -dx;
  const ndy = -dy;
  
  const wHalf = w / 2;
  const hHalf = h / 2;
  
  if (Math.abs(ndx) * hHalf > Math.abs(ndy) * wHalf) {
    const xOffset = wHalf * Math.sign(ndx);
    const yOffset = ndy * (wHalf / Math.abs(ndx));
    return { x: c2.x + xOffset, y: c2.y + yOffset };
  } else {
    const yOffset = hHalf * Math.sign(ndy);
    const xOffset = ndx * (hHalf / Math.abs(ndy));
    return { x: c2.x + xOffset, y: c2.y + yOffset };
  }
}

// Entity relation graph helper
function EntityRelationGraph({ reflection }) {
  const NODE_WIDTH = 220;
  const VIEW_WIDTH = 900;
  const VIEW_HEIGHT = 500;

  const [positions, setPositions] = useState({});
  const [draggedNode, setDraggedNode] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [hoveredNode, setHoveredNode] = useState(null);

  useEffect(() => {
    if (reflection && reflection.entities) {
      const newPositions = {};
      const n = reflection.entities.length;
      const cols = Math.min(3, Math.ceil(Math.sqrt(n)));
      reflection.entities.forEach((entity, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        newPositions[entity.name] = {
          x: 50 + col * 280,
          y: 40 + row * 200
        };
      });
      setPositions(newPositions);
    }
  }, [reflection]);

  const handlePointerDown = (entity, e) => {
    e.preventDefault();
    const svg = e.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    const scaleX = VIEW_WIDTH / rect.width;
    const scaleY = VIEW_HEIGHT / rect.height;
    const svgX = pointerX * scaleX;
    const svgY = pointerY * scaleY;

    const currentPos = positions[entity] || { x: 50, y: 40 };
    const pointerId = e.pointerId;
    const offset = { x: svgX - currentPos.x, y: svgY - currentPos.y };
    setDraggedNode(entity);
    setDragOffset(offset);
    e.currentTarget.setPointerCapture?.(pointerId);

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      const r = svg.getBoundingClientRect();
      const mx = (moveEvent.clientX - r.left) * scaleX;
      const my = (moveEvent.clientY - r.top) * scaleY;
      setPositions((prev) => ({
        ...prev,
        [entity]: {
          x: Math.max(10, Math.min(VIEW_WIDTH - NODE_WIDTH - 10, mx - offset.x)),
          y: Math.max(10, Math.min(VIEW_HEIGHT - 60, my - offset.y)),
        },
      }));
    };

    const onUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      setDraggedNode(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const links = [];
  if (reflection && reflection.relations) {
    reflection.relations.forEach((rel, idx) => {
      const fromPos = positions[rel.from];
      const toPos = positions[rel.to];
      if (fromPos && toPos) {
        const fromEntity = reflection.entities.find(e => e.name === rel.from);
        const toEntity = reflection.entities.find(e => e.name === rel.to);
        
        const fromHeight = 40 + (fromEntity?.fields?.length || 0) * 20 + 8;
        const toHeight = 40 + (toEntity?.fields?.length || 0) * 20 + 8;
        
        const c1 = { x: fromPos.x + NODE_WIDTH / 2, y: fromPos.y + fromHeight / 2 };
        const c2 = { x: toPos.x + NODE_WIDTH / 2, y: toPos.y + toHeight / 2 };
        
        const start = getRectIntersection(c2, c1, NODE_WIDTH, fromHeight);
        const end = getRectIntersection(c1, c2, NODE_WIDTH, toHeight);
        
        links.push({
          id: `link-${rel.from}-${rel.to}-${idx}`,
          from: rel.from,
          to: rel.to,
          start,
          end,
          type: rel.type
        });
      }
    });
  }

  return (
    <div style={{
      width: '100%',
      background: '#ffffff',
      border: `1px solid ${C.outlineVar}44`,
      borderRadius: 12,
      overflow: 'hidden',
      boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
    }}>
      <div style={{
        padding: '10px 16px',
        background: C.surfLow,
        borderBottom: `1px solid ${C.outlineVar}44`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span style={{fontFamily: C.body, fontSize: 12, fontWeight: 600, color: C.onSurf}}>
          Interactive Entity Relation Graph
        </span>
        <span style={{fontFamily: C.mono, fontSize: 10, color: C.outline}}>
          ✥ Drag tables to rearrange
        </span>
      </div>
      
      <svg 
        className="entity-graph-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        width="100%"
        height="450px"
        style={{
          background: `radial-gradient(circle, ${C.outlineVar}22 1px, transparent 1px)`,
          backgroundSize: '20px 20px',
          userSelect: 'none',
          cursor: draggedNode ? 'grabbing' : 'default',
          touchAction: 'none',
        }}
      >
        <defs>
          <marker 
            id="arrow" 
            viewBox="0 0 10 10" 
            refX="8" 
            refY="5" 
            markerWidth="6" 
            markerHeight="6" 
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={C.orange} />
          </marker>
        </defs>

        {links.map(link => {
          const isHovered = hoveredNode === link.from || hoveredNode === link.to;
          return (
            <g key={link.id}>
              <path 
                d={`M ${link.start.x} ${link.start.y} L ${link.end.x} ${link.end.y}`}
                fill="none"
                stroke="transparent"
                strokeWidth="10"
                style={{ cursor: 'pointer' }}
              />
              <path 
                d={`M ${link.start.x} ${link.start.y} L ${link.end.x} ${link.end.y}`}
                fill="none"
                stroke={isHovered ? C.orange : `${C.outlineVar}88`}
                strokeWidth={isHovered ? '2.5' : '1.5'}
                markerEnd="url(#arrow)"
                style={{
                  transition: 'stroke 0.2s, stroke-width 0.2s',
                  strokeDasharray: link.type === 'one-to-many' ? 'none' : '4, 4'
                }}
              />
              <text 
                x={(link.start.x + link.end.x) / 2}
                y={(link.start.y + link.end.y) / 2 - 6}
                fill={isHovered ? C.orange : C.outline}
                textAnchor="middle"
                style={{
                  fontFamily: C.mono,
                  fontSize: '8px',
                  fontWeight: 600,
                  background: '#ffffff',
                  padding: '2px'
                }}
              >
                {link.type === 'one-to-many' ? '1:N' : 'N:1'}
              </text>
            </g>
          );
        })}

        {reflection.entities.map(entity => {
          const pos = positions[entity.name] || { x: 50, y: 40 };
          const height = 40 + (entity.fields?.length || 0) * 20 + 8;
          const isHovered = hoveredNode === entity.name;
          const isDragged = draggedNode === entity.name;

          return (
            <g 
              key={entity.name}
              className={`entity-graph-node${isDragged ? ' is-dragging' : ''}`}
              transform={`translate(${pos.x}, ${pos.y})`}
              onPointerEnter={() => setHoveredNode(entity.name)}
              onPointerLeave={() => setHoveredNode(null)}
            >
              <rect 
                width={NODE_WIDTH}
                height={height}
                rx="8"
                fill="none"
                stroke={isHovered ? C.orange : 'transparent'}
                strokeWidth="4"
                opacity="0.2"
                style={{ transition: 'stroke 0.2s' }}
              />

              <rect 
                width={NODE_WIDTH}
                height={height}
                rx="6"
                fill="#ffffff"
                stroke={isHovered ? C.orange : C.outlineVar}
                strokeWidth={isHovered ? '2' : '1'}
                style={{
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  transition: 'stroke 0.2s, stroke-width 0.2s'
                }}
              />

              <rect 
                width={NODE_WIDTH}
                height="32"
                rx="5"
                fill={isHovered ? C.orange : C.navy}
                className="entity-graph-node"
                style={{ cursor: isDragged ? 'grabbing' : 'grab', transition: 'fill 0.2s', touchAction: 'none' }}
                onPointerDown={(e) => handlePointerDown(entity.name, e)}
              />
              
              <text 
                x="12" 
                y="20" 
                fill="#ffffff"
                style={{
                  fontFamily: C.head,
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: isDragged ? 'grabbing' : 'grab',
                  pointerEvents: 'none',
                }}
              >
                {entity.name}
              </text>

              {entity.fields?.map((field, fIdx) => (
                <g key={field.name} transform={`translate(0, ${32 + fIdx * 20})`}>
                  <line 
                    x1="0" 
                    y1="0" 
                    x2={NODE_WIDTH} 
                    y2="0" 
                    stroke={`${C.outlineVar}22`} 
                  />
                  
                  {field.isId && (
                    <text 
                      x="10" 
                      y="14" 
                      fill={C.orange} 
                      style={{ fontFamily: C.mono, fontSize: '9px', fontWeight: 800 }}
                    >
                      🔑
                    </text>
                  )}

                  <text 
                    x={field.isId ? 26 : 12} 
                    y="14" 
                    fill={C.onSurf} 
                    style={{
                      fontFamily: C.mono,
                      fontSize: '11px',
                      fontWeight: field.isId ? 600 : 400
                    }}
                  >
                    {field.name}
                  </text>

                  <text 
                    x={NODE_WIDTH - 12} 
                    y="14" 
                    fill={field.isRelation ? C.orange : C.outline} 
                    textAnchor="end"
                    style={{
                      fontFamily: C.mono,
                      fontSize: '9px',
                      fontWeight: field.isRelation ? 600 : 400
                    }}
                  >
                    {field.type}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Fallback suggestion list guide
function getCohesionGuide(tags, mode) {
  const currentTagGroups = mode === 'agent' ? AGENT_TAG_GROUPS : TAG_GROUPS;
  const recommendedTags = {};
  currentTagGroups.forEach(g => {
    recommendedTags[g.id] = [];
  });
  return { recommendedTags };
}

// Core HomeView
export default function HomeView({ cfg, onGenerate, onHistory, onReset, pack, onBackToLanding, onProviderOpen, session }) {
  const {
    canCustomizeStack,
    canAyuArchitect,
    canRunLlmTagPick,
    canEnhanceIdea,
    canGoldenPaths,
    isFreeTier,
  } = useTierCapabilities();
  const pillsLocked = !canCustomizeStack;
  const [idea, setIdea] = useState(() => {
    try {
      return localStorage.getItem('mantra_draft_idea') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const handlePrefill = (e) => {
      if (e.detail && typeof e.detail === 'string') {
        setIdea(e.detail);
      }
    };
    window.addEventListener('mantra-prefill-idea', handlePrefill);
    return () => window.removeEventListener('mantra-prefill-idea', handlePrefill);
  }, []);
  const [mode, setMode] = useState('app');
  const currentTagGroups = mode === 'agent' ? AGENT_TAG_GROUPS : TAG_GROUPS;
  const currentTagSections = mode === 'agent' ? AGENT_TAG_SECTIONS : TAG_SECTIONS;
  const [tags, setTags] = useState({});
  const [monorepo, setMonorepo] = useState('no');
  const [vpsRam, setVpsRam] = useState('');
  const [inspectedTag, setInspectedTag] = useState(null);
  const [extApis, setExtApis] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [enhancedIdea, setEnhancedIdea] = useState('');
  const [showEnhanceModal, setShowEnhanceModal] = useState(false);
  const [isEnhanced, setIsEnhanced] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showAyuModal, setShowAyuModal] = useState(false);
  const [ayuAutoProbe, setAyuAutoProbe] = useState(false);
  const [stackMode, setStackMode] = useState('ai');
  const [showAdvancedTags, setShowAdvancedTags] = useState(false);
  const [ayuApplied, setAyuApplied] = useState(false);
  const [aiPickRuns, setAiPickRuns] = useState(0);
  const [showAyuNudge, setShowAyuNudge] = useState(false);
  const [workflowHint, setWorkflowHint] = useState('');
  const [systemPrompts, setSystemPrompts] = useState({ ENHANCE_SYS, MANTRA_SUGGEST_SYS });
  const billingTier = getSubscriptionTier(session);

  useEffect(() => {
    fetchSystemPrompts()
      .then((prompts) => setSystemPrompts(prev => ({ ...prev, ...prompts })))
      .catch(() => {});
    fetchDevFlags()
      .then(flags => saveDevFlagsToStorage(flags))
      .catch(() => {});
  }, []);
  
  // Advanced Layout State
  const [panelOrder, setPanelOrder] = useState(['left', 'middle', 'right']);
  const [learningMode, setLearningMode] = useState('docked'); // 'docked' | 'floating' | 'minimized'
  
  // Custom Flex layout widths (share ratios)
  const [panelWidths, setPanelWidths] = useState({
    left: 39,
    middle: 33,
    right: 28
  });

  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const activePanels = panelOrder.filter(id => id !== 'right' || (showHelp && learningMode === 'docked'));
  const { profile: layoutProfile, isStacked, isTouch } = useLayoutProfile();
  const isPhone = layoutProfile === 'phone';
  const isWidescreen = layoutProfile === 'widescreen';

  const layoutContainerRef = useRef(null);
  const panelItemRefs = useRef({});
  const pendingResizeRef = useRef(null);
  const parameterPillsRef = useRef(null);
  const [containerBounds, setContainerBounds] = useState({ width: 1200, height: 800 });
  const [floatingPos, setFloatingPos] = useState(null);

  const leftDragControls = useDragControls();
  const middleDragControls = useDragControls();
  const rightDragControls = useDragControls();

  const dragControlsMap = {
    left: leftDragControls,
    middle: middleDragControls,
    right: rightDragControls
  };

  // ResizeObserver to track container boundaries
  useEffect(() => {
    if (!layoutContainerRef.current) return;
    const updateBounds = () => {
      if (layoutContainerRef.current) {
        const rect = layoutContainerRef.current.getBoundingClientRect();
        setContainerBounds({
          width: rect.width,
          height: rect.height
        });
      }
    };
    
    updateBounds();
    
    const observer = new ResizeObserver(() => {
      updateBounds();
    });
    observer.observe(layoutContainerRef.current);
    
    window.addEventListener('resize', updateBounds);
    
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateBounds);
    };
  }, [showHelp, learningMode]);

  // Clamp floating window position within container bounds
  useEffect(() => {
    if (showHelp && (learningMode === 'floating' || learningMode === 'minimized')) {
      const width = learningMode === 'minimized' ? 300 : 450;
      const height = learningMode === 'minimized' ? 44 : 600;
      
      setFloatingPos(prev => {
        if (!prev) {
          return {
            x: Math.max(0, containerBounds.width - width - 20),
            y: 20
          };
        }
        return {
          x: Math.max(0, Math.min(prev.x, containerBounds.width - width)),
          y: Math.max(0, Math.min(prev.y, containerBounds.height - height))
        };
      });
    }
  }, [containerBounds, learningMode, showHelp]);
  
  // Disable selection globally during drag/reorder
  useEffect(() => {
    if (isDragging) {
      document.body.style.userSelect = 'none';
      document.body.style.webkitUserSelect = 'none';
      document.body.style.msUserSelect = 'none';
    } else {
      document.body.style.userSelect = '';
      document.body.style.webkitUserSelect = '';
      document.body.style.msUserSelect = '';
    }
    return () => {
      document.body.style.userSelect = '';
      document.body.style.webkitUserSelect = '';
      document.body.style.msUserSelect = '';
    };
  }, [isDragging]);

  const [scrolled, setScrolled] = useState(false);
  const [islandPos, setIslandPos] = useState({ vertical: false, align: 'center' });
  const [scrapeUrl, setScrapeUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeErr, setScrapeErr] = useState('');
  const [aiRecommendedTags, setAiRecommendedTags] = useState([]);
  const [customRecommendedTags, setCustomRecommendedTags] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestErr, setSuggestErr] = useState('');
  const [customBranchName, setCustomBranchName] = useState('');
  const [reflection, setReflection] = useState(null);
  const [designTokens, setDesignTokens] = useState(null);
  const [reflecting, setReflecting] = useState(false);
  const [reflectErr, setReflectErr] = useState('');
  const [erCollapsed, setErCollapsed] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [presets, setPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [showSavePresetModal, setShowSavePresetModal] = useState(false);
  const [existingProjects, setExistingProjects] = useState([]);
  const [selectedProjectName, setSelectedProjectName] = useState('');
  const [branchingStrategy, setBranchingStrategy] = useState('overwrite'); // 'overwrite' or 'branch'

  const flatSelectedLabels = Object.values(tags || {}).flat();

  const handleClearSelection = () => {
    setTags({});
    setMonorepo('no');
    setVpsRam('');
    setExtApis('');
  };

  // Pointer-based adjacent panel resize handler
  const activeResizeDragRef = useRef(null);
  useEffect(() => {
    return () => {
      const drag = activeResizeDragRef.current;
      if (drag) {
        document.removeEventListener('pointermove', drag.handlePointerMove);
        document.removeEventListener('pointerup', drag.handlePointerUp);
        if (document.body.style.userSelect === 'none') document.body.style.userSelect = '';
      }
    };
  }, []);

  const handleResizeStart = (e, index) => {
    e.preventDefault();
    setIsResizing(true);
    document.body.style.userSelect = 'none';
    const startX = e.clientX;
    const activePanels = panelOrder.filter(id => id !== 'right' || (showHelp && learningMode === 'docked'));
    const leftPanelId = activePanels[index];
    const rightPanelId = activePanels[index + 1];
    
    const startLeftWidth = panelWidths[leftPanelId];
    const startRightWidth = panelWidths[rightPanelId];
    const containerWidth = layoutContainerRef.current ? layoutContainerRef.current.getBoundingClientRect().width : 1000;
    
    const totalVisibleShare = activePanels.reduce((sum, id) => sum + panelWidths[id], 0);

    const applyPanelWidths = (leftId, rightId, leftWidth, rightWidth) => {
      const leftEl = panelItemRefs.current[leftId];
      const rightEl = panelItemRefs.current[rightId];
      if (leftEl) leftEl.style.flexGrow = String(leftWidth);
      if (rightEl) rightEl.style.flexGrow = String(rightWidth);
    };

    const handlePointerMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaShare = (deltaX / containerWidth) * totalVisibleShare;
      
      let newLeftWidth = startLeftWidth + deltaShare;
      let newRightWidth = startRightWidth - deltaShare;
      
      const minPixelWidth = 300;
      const minShare = (minPixelWidth / containerWidth) * totalVisibleShare;
      
      if (newLeftWidth < minShare) {
        const diff = minShare - newLeftWidth;
        newLeftWidth = minShare;
        newRightWidth -= diff;
      } else if (newRightWidth < minShare) {
        const diff = minShare - newRightWidth;
        newRightWidth = minShare;
        newLeftWidth -= diff;
      }

      pendingResizeRef.current = {
        leftPanelId,
        rightPanelId,
        newLeftWidth,
        newRightWidth,
      };
      applyPanelWidths(leftPanelId, rightPanelId, newLeftWidth, newRightWidth);
    };

    const handlePointerUp = () => {
      const pending = pendingResizeRef.current;
      if (pending) {
        setPanelWidths(prev => ({
          ...prev,
          [pending.leftPanelId]: pending.newLeftWidth,
          [pending.rightPanelId]: pending.newRightWidth,
        }));
        pendingResizeRef.current = null;
      }
      setIsResizing(false);
      document.body.style.userSelect = '';
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      activeResizeDragRef.current = null;
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
    activeResizeDragRef.current = { handlePointerMove, handlePointerUp };
  };

  // Reorder handler for Framer Motion
  const handleReorder = (newActiveOrder) => {
    setPanelOrder(prev => {
      const updated = [...newActiveOrder];
      prev.forEach(id => {
        if (!updated.includes(id)) {
          updated.push(id);
        }
      });
      return updated;
    });
  };

  // Default synergistic stack for beginners
  useEffect(() => {
    if (Object.keys(tags).length === 0) {
      setTags(getFreePreviewStack('').tags);
    }
  }, []);

  const handleOpenAyu = (withAutoProbe = false) => {
    if (!canAyuArchitect) {
      alert(FORGE_HOME_COPY.ayuLockedAlert);
      return;
    }
    setAyuAutoProbe(Boolean(withAutoProbe));
    setShowAyuModal(true);
  };

  // Restore fields from loaded pack
  useEffect(() => {
    if (pack) {
      if (pack.meta && pack.meta.userIdea) {
        setIdea(pack.meta.userIdea);
      } else if (pack.meta && pack.meta.oneLiner) {
        setIdea(pack.meta.oneLiner);
      }
      setMode(pack.mode || 'app');
      if (pack.meta && pack.meta.tags) {
        const pureTags = {};
        Object.entries(pack.meta.tags).forEach(([k, v]) => {
          if (!['monorepo', 'vpsRam', 'extApis'].includes(k)) {
            pureTags[k] = v;
          }
        });
        setTags(pureTags);
        if (pack.meta.tags.monorepo) setMonorepo(pack.meta.tags.monorepo);
        if (pack.meta.tags.vpsRam) setVpsRam(pack.meta.tags.vpsRam);
        if (pack.meta.tags.extApis) setExtApis(pack.meta.tags.extApis);
      }
    }
  }, [pack]);

  const handleScrape = async () => {
    if (!scrapeUrl.trim()) return;
    setScraping(true);
    setScrapeErr('');
    try {
      const res = await fetch(`${API_BASE}/api/scrape`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scrapeUrl.trim() }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      
      setIdea(prev => {
        const divider = prev.trim() ? "\n\n" : "";
        return prev + divider + `=== INJECTED DOCUMENTATION: ${scrapeUrl} ===\n` + data.markdown + "\n========================================\n";
      });
      setScrapeUrl('');
      alert('Documentation successfully scraped and injected into directives!');
    } catch (e) {
      console.error('[ClientScraper] Failed:', e.message);
      setScrapeErr(e.message || 'Scraping failed');
    } finally {
      setScraping(false);
    }
  };

  const handleDesignTokensUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        if (!text) {
          alert('Failed to read theme file content.');
          return;
        }
        const parsed = parsePenpotTokens(text);
        setDesignTokens(parsed);
        alert('Penpot W3C Design Tokens parsed successfully!');
      } catch (err) {
        alert('Failed to parse Penpot Design Tokens JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  const handleReflectUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setReflecting(true);
    setReflectErr('');

    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const text = evt.target?.result;
        if (!text) {
          setReflecting(false);
          setReflectErr('Failed to read file content.');
          return;
        }

        try {
          const res = await fetch(`${API_BASE}/api/reflect`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ schema: text }),
            credentials: 'include'
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

          if (data.success && data.reflection) {
            setReflection(data.reflection);
            
            if (data.reflection.database) {
              setTags(prev => ({
                ...prev,
                database: [data.reflection.database]
              }));
            }
            
            if (data.reflection.entities && data.reflection.entities.length > 0) {
              setIdea(prev => {
                const divider = prev.trim() ? "\n\n" : "";
                const entityNames = data.reflection.entities.map(e => e.name);
                const entitiesStr = `=== REFLECTED SCHEMA ENTITIES ===\n` + 
                  `Database: ${data.reflection.database || 'Detected'}\n` +
                  `Entities: ${entityNames.join(', ')}\n` +
                  `=================================`;
                return prev + divider + entitiesStr;
              });
            }
          } else {
            throw new Error('Invalid response structure from reflection API.');
          }
        } catch (err) {
          console.error('[SchemaReflector] Failed to reflect schema:', err);
          setReflectErr(err.message || 'Failed to analyze schema.');
        } finally {
          setReflecting(false);
        }
      };
      
      reader.onerror = () => {
        setReflecting(false);
        setReflectErr('FileReader error reading schema file.');
      };
      
      reader.readAsText(file);
    } catch (err) {
      console.error('[SchemaReflector] File processing failed:', err);
      setReflectErr(err.message || 'Failed to process schema file.');
      setReflecting(false);
    }
  };

  const fetchPresets = async () => {
    setLoadingPresets(true);
    try {
      const res = await fetch(`${API_BASE}/api/presets`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.presets && Array.isArray(data.presets)) setPresets(data.presets);
    } catch (err) {
      console.error('[Presets] Load failed:', err.message);
    } finally {
      setLoadingPresets(false);
    }
  };

  const handleLoadPreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return;

    if (presetId.startsWith('golden_')) {
      if (!canGoldenPaths) return;
      const idx = parseInt(presetId.replace('golden_', ''), 10);
      const gp = GOLDEN_PATHS[idx];
      if (!gp) return;
      setTags(gp.tags || {});
      setShowHelp(true);
      return;
    }

    const preset = presets.find(p => p.id === presetId);
    if (!preset) return;

    setMode(preset.mode);
    setTags(preset.tags || {});
    if (preset.monorepo) setMonorepo(preset.monorepo);
    if (preset.vpsRam) setVpsRam(preset.vpsRam);
    if (preset.extApis) setExtApis(preset.extApis);
  };

  const handleSavePreset = async () => {
    if (!presetNameInput.trim()) return;
    setSavingPreset(true);
    try {
      const res = await fetch(`${API_BASE}/api/presets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: presetNameInput.trim(),
          mode,
          tags,
          monorepo,
          vpsRam,
          extApis
        }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      
      if (data.preset) {
        setPresets(prev => [data.preset, ...prev]);
        setSelectedPresetId(data.preset.id);
        setShowSavePresetModal(false);
        setPresetNameInput('');
        alert('Preset successfully saved!');
      }
    } catch (err) {
      console.error('[Presets] Save failed:', err.message);
      alert('Save preset failed: ' + err.message);
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeletePreset = async (presetId, e) => {
    if (e) e.stopPropagation();
    if (!confirm('Are you sure you want to delete this preset?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/presets/${presetId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      
      setPresets(prev => prev.filter(p => p.id !== presetId));
      if (selectedPresetId === presetId) setSelectedPresetId('');
      alert('Preset deleted.');
    } catch (err) {
      console.error('[Presets] Delete failed:', err.message);
      alert('Delete preset failed: ' + err.message);
    }
  };

  useEffect(() => {
    if (stackMode === 'ai' && idea.trim().length >= 15) {
      setTags(resolveStack(mode, {}, idea.trim()).tags);
    }
  }, [idea, mode, stackMode]);

  useEffect(() => {
    fetchPresets();
    loadIdx().then(idx => setExistingProjects(idx || []));
    if (Object.keys(tags).length === 0) {
      setTags(getFreePreviewStack('').tags);
    }
  }, []);

  const lastIslandPosRef = useRef({ vertical: false, align: 'center' });
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 80);
    };
    const handleMouseMove = (e) => {
      const w = window.innerWidth;
      const ratio = e.clientX / w;
      let next;
      if (ratio < 0.2) {
        next = { vertical: true, align: 'left' };
      } else if (ratio > 0.8) {
        next = { vertical: true, align: 'right' };
      } else {
        next = { vertical: false, align: 'center' };
      }
      const last = lastIslandPosRef.current;
      if (last.vertical !== next.vertical || last.align !== next.align) {
        lastIslandPosRef.current = next;
        setIslandPos(next);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  const ready = idea.trim().length >= 15;
  const activeModel = cfg.customModel || cfg.model;

  const directiveClarity = useMemo(
    () => analyzeDirectiveClarity(idea, { hasAyuSection: hasAyuSection(idea) }),
    [idea],
  );

  useEffect(() => {
    if (!canAyuArchitect || ayuApplied || hasAyuSection(idea)) return;
    if (ready && directiveClarity?.shouldProbeAyu) return;
    const nudge = getClarityNudgeMessage(directiveClarity);
    if (nudge && directiveClarity.shouldNudgeUser) {
      setWorkflowHint((prev) => (prev && prev.includes('Ayu merged') ? prev : nudge));
    }
  }, [directiveClarity, canAyuArchitect, ayuApplied, idea, ready]);

  const workflowCompleted = useMemo(() => ({
    directives: ready,
    'ai-pick': aiPickRuns > 0 || Object.values(tags).some((v) => Array.isArray(v) && v.length > 0),
    ayu: ayuApplied || hasAyuSection(idea),
    recheck: ayuApplied && aiPickRuns >= 2,
    generate: ready,
  }), [ready, aiPickRuns, tags, ayuApplied, idea]);

  const activeWorkflowStep = useMemo(() => {
    if (!ready) return 'directives';
    if (!workflowCompleted['ai-pick']) return 'ai-pick';
    if (canAyuArchitect && !workflowCompleted.ayu) return 'ayu';
    if (canAyuArchitect && workflowCompleted.ayu && !workflowCompleted.recheck) return 'recheck';
    return 'generate';
  }, [ready, workflowCompleted, canAyuArchitect]);

  const appendDirectiveHint = (hint) => {
    setIdea((prev) => {
      const base = (prev || '').trim();
      const line = `- ${hint}`;
      if (base.toLowerCase().includes(hint.toLowerCase())) return prev;
      return base ? `${base}\n${line}` : line;
    });
    setIsEnhanced(false);
  };

  const applyDirectiveExpansion = (modeId) => {
    const addendum = buildDirectiveExpansion(modeId);
    if (!addendum) return;
    setIdea((prev) => {
      const base = (prev || '').trim();
      const heading = addendum.split('\n').find((line) => line.startsWith('## '));
      if (heading && base.toLowerCase().includes(heading.toLowerCase())) return prev;
      return base ? `${base}\n${addendum}` : addendum.trim();
    });
    setIsEnhanced(false);
  };

  const showParameterPills = pillsLocked || showAdvancedTags || stackMode === 'custom';

  const handleToggleParameterPills = (expanded) => {
    if (!expanded) return;
    requestAnimationFrame(() => {
      parameterPillsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const toggleTag = (groupId, val, multi) => {
    setTags(prev => {
      const cur = prev[groupId] || [];
      if (multi) {
        return { ...prev, [groupId]: cur.includes(val) ? cur.filter(v => v !== val) : [...cur, val] };
      } else {
        return { ...prev, [groupId]: cur.includes(val) ? [] : [val] };
      }
    });
    if (showHelp) {
      setInspectedTag({ name: val, groupId, at: Date.now() });
    }
  };
  
  const isActive = (groupId, val) => {
    const cur = tags[groupId] || [];
    return cur.includes(val);
  };

  const handleEnhance = async () => {
    if (!idea.trim() || enhancing) return;
    setEnhancing(true);
    try {
      const enhanced = await callAI({
        ...cfg,
        model: activeModel,
        customBase: cfg.customBase || '',
        systemPrompt: systemPrompts.ENHANCE_SYS || ENHANCE_SYS,
        userPrompt: `Enhance this project idea: "${idea.trim()}"`,
        maxTokens: 1500,
        billingTier,
      });
      setEnhancedIdea(enhanced.trim());
      setShowEnhanceModal(true);
    } catch (e) {
      alert('Enhancement failed: ' + e.message);
    } finally {
      setEnhancing(false);
    }
  };

  const logGeneration = async ({ idea, mode, tags, rawResponse, status, errorMessage, latencyMs }) => {
    try {
      await fetch(`${API_BASE}/api/admin/generation-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, mode, tags, rawResponse, status, errorMessage, latencyMs }),
        credentials: 'include'
      });
    } catch (e) {
      console.warn('[Audit Log] Failed to log generation event:', e);
    }
  };

  const handleRecommendTags = async () => {
    if (!idea.trim() || suggesting) return;
    
    // Check if API Key is configured for providers that need it
    const activeProvider = PMAP[cfg.providerId] || PROVIDERS[0];
    const apiKey = cfg.apiKey || cfg.providerKeys?.[cfg.providerId];
    if (activeProvider.needsKey && !apiKey) {
      alert('Please configure your AI Provider API Key in Settings (top right cog icon) to use AI Pick Tags.');
      if (onProviderOpen) {
        onProviderOpen();
      }
      return;
    }

    setSuggesting(true);
    setSuggestErr('');
    const startTime = Date.now();
    let apiResponse = null;
    try {
      const providerModel = activeModel;
      const truncatedIdea = idea.trim().length > 6000 
        ? idea.trim().substring(0, 6000) + '\n\n...[Truncated for parameter recommendation context]'
        : idea.trim();
        
      const response = await callAI({
        ...cfg,
        model: providerModel,
        customBase: cfg.customBase || '',
        systemPrompt: systemPrompts.MANTRA_SUGGEST_SYS || MANTRA_SUGGEST_SYS,
        userPrompt: `Recommend parameters for this project idea: "${truncatedIdea}"`,
        maxTokens: 2500,
        billingTier,
      });
      
      apiResponse = response;
      const clean = response.replace(/```json|```/g, '').trim();
      let recommended = [];
      
      const matchObj = clean.match(/\{[\s\S]*\}/);
      if (matchObj) {
        try {
          const parsed = JSON.parse(matchObj[0]);
          recommended = parsed.recommended || parsed.recommendations || [];
        } catch (e) {
          console.warn('[AI Recommend] Failed to parse JSON match:', e);
        }
      } else {
        const matchArr = clean.match(/\[[\s\S]*\]/);
        if (matchArr) {
          try {
            recommended = JSON.parse(matchArr[0]);
          } catch (e) {
            console.warn('[AI Recommend] Failed to parse Array match:', e);
          }
        } else {
          try {
            const parsed = JSON.parse(clean);
            recommended = parsed.recommended || parsed.recommendations || parsed;
          } catch (e) {
            console.warn('[AI Recommend] Failed to parse clean response directly:', e);
          }
        }
      }
      
      if (!Array.isArray(recommended)) {
        recommended = [];
      }
      
      const validRecommendations = [];
      const customRecommendations = [];
      recommended.forEach(rec => {
        const cleanedRec = String(rec).trim();
        if (!cleanedRec) return;
        
        const group = currentTagGroups.find(g => g.opts.some(opt => opt.toLowerCase() === cleanedRec.toLowerCase()));
        if (group) {
          const exactOpt = group.opts.find(opt => opt.toLowerCase() === cleanedRec.toLowerCase());
          if (!validRecommendations.includes(exactOpt)) {
            validRecommendations.push(exactOpt);
          }
        } else {
          // It's a custom tag. Exclude JSON formatting noise
          const isNoise = cleanedRec.includes('{') || cleanedRec.includes('}') || cleanedRec.includes('[') || cleanedRec.includes(']') || cleanedRec.length > 30;
          if (!isNoise && !customRecommendations.some(c => c.toLowerCase() === cleanedRec.toLowerCase())) {
            customRecommendations.push(cleanedRec);
          }
        }
      });
      
      if (validRecommendations.length === 0) {
        const lowerClean = clean.toLowerCase();
        currentTagGroups.forEach(group => {
          group.opts.forEach(opt => {
            const lowerOpt = opt.toLowerCase();
            if (lowerClean.includes(lowerOpt)) {
              if (!validRecommendations.includes(opt)) {
                validRecommendations.push(opt);
              }
            }
          });
        });
      }
      
      if (validRecommendations.length === 0 && customRecommendations.length === 0) {
        throw new Error('AI returned no matching parameter recommendations.');
      }
      
      setAiRecommendedTags(validRecommendations);
      setCustomRecommendedTags(customRecommendations);
      setAiPickRuns((n) => n + 1);
      setShowAyuNudge(false);
      
      // Log recommendations success
      logGeneration({
        idea: idea.trim(),
        mode,
        tags: { active: validRecommendations, custom: customRecommendations },
        rawResponse: response,
        status: 'success',
        latencyMs: Date.now() - startTime
      });
    } catch (e) {
      console.error('[AI Recommend] Failed:', e);
      setSuggestErr(e.message || 'Failed to get recommendations.');
      alert('Failed to get recommendations: ' + e.message);
      
      // Log recommendations failure
      logGeneration({
        idea: idea.trim(),
        mode,
        tags: { active: [], custom: [] },
        rawResponse: apiResponse,
        status: 'failure',
        errorMessage: e.message || 'Failed to get recommendations',
        latencyMs: Date.now() - startTime
      });
    } finally {
      setSuggesting(false);
    }
  };

  const handleApplyAiPicks = () => {
    if (aiRecommendedTags.length === 0 && customRecommendedTags.length === 0) return;
    setTags(prev => {
      const newTags = { ...prev };
      
      // Apply standard options
      aiRecommendedTags.forEach(rec => {
        const group = currentTagGroups.find(g => g.opts.includes(rec));
        if (group) {
          const cur = newTags[group.id] || [];
          if (group.multi) {
            if (!cur.includes(rec)) {
              newTags[group.id] = [...cur, rec];
            }
          } else {
            newTags[group.id] = [rec];
          }
        }
      });
      
      // Apply custom options
      if (customRecommendedTags.length > 0) {
        const curCustom = newTags.customTags || [];
        const uniqueCustom = [...new Set([...curCustom, ...customRecommendedTags])];
        newTags.customTags = uniqueCustom;
      }
      
      return newTags;
    });
    if (showHelp && aiRecommendedTags.length > 0) {
      const first = aiRecommendedTags[0];
      const group = currentTagGroups.find((g) => g.opts.includes(first));
      if (group) {
        setInspectedTag({ name: first, groupId: group.id, at: Date.now() });
      }
    }
  };

  const handleToggleLearningCenter = () => {
    setShowHelp((prev) => {
      const next = !prev;
      if (next) {
        if (learningMode === 'minimized') setLearningMode('docked');
        for (const group of currentTagGroups) {
          const vals = tags[group.id];
          if (vals?.length) {
            setInspectedTag({ name: vals[0], groupId: group.id, at: Date.now() });
            break;
          }
        }
        if (!Object.keys(tags).some((k) => tags[k]?.length) && tags.customTags?.length) {
          setInspectedTag({ name: tags.customTags[0], groupId: 'customTags', at: Date.now() });
        }
      }
      return next;
    });
  };

  const handleInitialize = () => {
    if (!ready) {
      alert('Please describe your project first (min 15 characters).');
      return;
    }
    const resolved = resolveStack(mode, tags, idea.trim());
    const allTags = {
      ...resolved.tags,
      monorepo,
      vpsRam,
      extApis,
      designTokens,
      _stackSummary: resolved.summary,
    };
    onGenerate(
      idea.trim(), 
      mode, 
      allTags, 
      customBranchName.trim() || 'main', 
      selectedProjectName || null
    );
  };

  const allRecommendedApplied = (aiRecommendedTags.length > 0 || customRecommendedTags.length > 0) &&
    aiRecommendedTags.every(rec => {
      const group = currentTagGroups.find(g => g.opts.includes(rec));
      if (!group) return true;
      return (tags[group.id] || []).includes(rec);
    }) &&
    customRecommendedTags.every(rec => (tags.customTags || []).includes(rec));

  return (
    <div
      className={[
        'forge-home-root',
        isStacked ? 'is-stacked' : '',
        isPhone ? 'is-phone' : '',
        isWidescreen ? 'is-widescreen' : '',
        isTouch ? 'is-touch' : '',
      ].filter(Boolean).join(' ')}
      data-layout={layoutProfile}
      data-product-ui
      style={{
      boxSizing: 'border-box',
      fontFamily: C.body,
      background: C.bg,
      height: isStacked ? 'auto' : '100%',
      minHeight: isStacked ? '100%' : undefined,
      width: '100%',
      display: 'flex',
      flexDirection: isStacked ? 'column' : 'row',
      padding: isStacked ? '12px' : (isWidescreen ? '14px 24px' : '12px 16px'),
      overflow: isStacked ? 'visible' : 'hidden',
    }}>
      {showEnhanceModal && (
        <EnhanceModal 
          original={idea} 
          enhanced={enhancedIdea} 
          onApply={() => { setIdea(enhancedIdea); setIsEnhanced(true); setShowEnhanceModal(false); }} 
          onDiscard={() => setShowEnhanceModal(false)} 
        />
      )}
      
      {showSavePresetModal && (
        <SavePresetModal 
          onClose={() => setShowSavePresetModal(false)}
          onConfirm={handleSavePreset}
          nameInput={presetNameInput}
          setNameInput={setPresetNameInput}
          saving={savingPreset}
        />
      )}

      {/* Main container */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        minWidth: 0,
        height: isStacked ? 'auto' : '100%',
        boxSizing: 'border-box',
      }}>
        
        {/* Top Header */}
        <header className="forge-home-header">
          <div className="forge-home-header__title-row">
            <h1 className="product-title">Agentic Context Forge</h1>
            <div className="forge-workflow-steps" aria-label="Workflow steps">
              {FORGE_HOME_COPY.workflowSubtitle.split(' → ').map((step) => (
                <span key={step} className="forge-workflow-step">{step.trim()}</span>
              ))}
            </div>
            {!isFreeTier && (
              <p className="product-subtitle" style={{ color: C.onSurfVar, marginTop: 4 }}>
                {FORGE_HOME_COPY.projectIrNote}
              </p>
            )}
          </div>

          <div className="forge-home-header__actions">
            <div className="forge-home-header__preset">
              <span className="product-eyebrow" style={{ flexShrink: 0 }}>Preset</span>
              <select
                value={selectedPresetId}
                onChange={(e) => handleLoadPreset(e.target.value)}
                aria-label="Load preset configuration"
              >
                <option value="">Select configuration…</option>
                {canGoldenPaths && (
                <optgroup label="System Red Lines">
                  {GOLDEN_PATHS.map((gp, idx) => (
                    <option key={`golden_${idx}`} value={`golden_${idx}`}>⚡ {gp.name}</option>
                  ))}
                </optgroup>
                )}
                <optgroup label="My Workspace Presets">
                  {presets.map(p => (
                    <option key={p.id} value={p.id}>📂 {p.name}</option>
                  ))}
                </optgroup>
              </select>
              {selectedPresetId && !selectedPresetId.startsWith('golden_') && (
                <button
                  type="button"
                  onClick={(e) => handleDeletePreset(selectedPresetId, e)}
                  className="product-btn product-btn--icon"
                  style={{ color: C.red, borderColor: 'transparent', minWidth: 32, minHeight: 32 }}
                  title="Delete preset"
                  aria-label="Delete preset"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowSavePresetModal(true)}
              className="product-btn"
            >
              Save Preset
            </button>
          </div>
        </header>

        {/* Editorial Layout — stacked on touch/narrow; columns on desktop */}
        <div 
          ref={layoutContainerRef}
          className="forge-editorial-layout"
          style={{
            display: 'flex',
            gap: isStacked ? '16px' : '12px',
            width: '100%',
            alignItems: 'stretch',
            flex: isStacked ? 'none' : 1,
            minHeight: isStacked ? undefined : 0,
            minWidth: 0,
            position: 'relative',
            userSelect: (isResizing || isDragging) ? 'none' : 'auto',
            WebkitUserSelect: (isResizing || isDragging) ? 'none' : 'auto',
            MozUserSelect: (isResizing || isDragging) ? 'none' : 'auto',
            msUserSelect: (isResizing || isDragging) ? 'none' : 'auto'
          }}
        >
          <Reorder.Group
            axis={isStacked ? 'y' : 'x'}
            values={activePanels}
            onReorder={handleReorder}
            className="forge-panel-list"
            style={{
              display: 'flex',
              flexDirection: 'row',
              gap: '10px',
              width: '100%',
              height: '100%',
              alignItems: 'stretch',
              listStyle: 'none',
              padding: 0,
              margin: 0
            }}
          >
            {activePanels.map((panelId, index) => {
              const isLast = index === activePanels.length - 1;
              const itemStyle = {
                display: 'flex',
                flexDirection: 'column',
                flexGrow: isStacked ? 0 : panelWidths[panelId],
                flexShrink: isStacked ? 0 : 0,
                flexBasis: isStacked ? 'auto' : 0,
                minWidth: isStacked ? 0 : (isWidescreen ? 340 : 300),
                height: isStacked ? 'auto' : '100%',
                position: 'relative',
                listStyleType: 'none',
                boxSizing: 'border-box'
              };

              if (panelId === 'left') {
                return (
                  <Reorder.Item
                    key="left"
                    value="left"
                    ref={(el) => { panelItemRefs.current.left = el; }}
                    dragListener={false}
                    dragControls={leftDragControls}
                    className="forge-panel-item"
                    style={itemStyle}
                    layout
                    transition={isResizing ? { type: "tween", duration: 0 } : { type: "spring", stiffness: 350, damping: 25 }}
                    onDragStart={() => setIsDragging(true)}
                    onDragEnd={() => setIsDragging(false)}
                  >
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      height: isStacked ? 'auto' : '100%',
                      boxSizing: 'border-box',
                      minHeight: isStacked ? undefined : 0,
                      minWidth: 0,
                      position: 'relative',
                    }}>
                      <div className="orange-scroll" style={{
                        flex: isStacked ? 'none' : 1,
                        minHeight: isStacked ? undefined : 0,
                        overflowY: isStacked ? 'visible' : 'auto',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        paddingRight: 6,
                      }}>
                      <div 
                        className="forge-panel-drag-handle ui-drag-handle hv-lift"
                        onPointerDown={(e) => leftDragControls.start(e)}
                        style={{
                          position: isStacked ? 'relative' : 'absolute',
                          top: isStacked ? undefined : 6,
                          left: isStacked ? undefined : '50%',
                          transform: isStacked ? 'none' : 'translateX(-50%)',
                          margin: isStacked ? '0 auto 4px' : undefined,
                          cursor: 'grab',
                          display: 'flex',
                          gap: 3,
                          zIndex: 10,
                          borderRadius: 12,
                          background: isStacked ? 'rgba(0,0,0,0.03)' : 'transparent',
                        }}
                        title="Drag to rearrange panels"
                        aria-label="Drag to rearrange panels"
                      >
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                </div>
              {/* Directives Section */}
              <section className='glass forge-directives-section' style={{
                borderRadius: 12,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                flex: isStacked ? 'none' : 1,
              }}>
                <div className="forge-directives-header">
                  <div>
                    <h2 style={{fontFamily: C.head, fontSize: 16, fontWeight: 600, color: C.onSurf, margin: 0}}>Project Directives</h2>
                    <p className="forge-directives-subtitle" style={{fontSize: 12, color: C.onSurfVar, margin: '6px 0 0', lineHeight: 1.45}}>
                      Step 1 — write in plain language. Ayu Architect lives in Configure Environment (Step 3).
                    </p>
                  </div>
                  <div className="forge-directives-header__badges">
                    <span className="forge-directives-badge" style={{
                      color: mode === 'app' ? C.navy : C.orange, 
                      background: mode === 'app' ? 'rgba(26,38,57,0.05)' : 'rgba(255,68,0,0.05)', 
                      border: `1px solid ${mode === 'app' ? C.navy : C.orange}33`,
                    }}>
                      {mode === 'app' ? '🚀 STANDARD APP' : '🤖 AI AGENT'}
                    </span>
                    <span className="forge-directives-badge" style={{
                      color: isEnhanced ? C.green : C.outline, 
                      background: isEnhanced ? 'rgba(52,168,83,0.05)' : C.surf, 
                      border: `1px solid ${isEnhanced ? C.green : C.outlineVar}55`,
                    }}>
                      {isEnhanced ? '✨ REFINED' : '📝 DRAFT'}
                    </span>
                  </div>
                </div>

                <div className="forge-hint-pills">
                  {DIRECTIVE_PROMPT_HINTS.map((hint) => (
                    <button
                      key={hint}
                      type="button"
                      className="forge-hint-pill"
                      onClick={() => appendDirectiveHint(hint)}
                    >
                      + {hint}
                    </button>
                  ))}
                  {hasAyuSection(idea) && (
                    <span className="forge-hint-pill" style={{ background: 'rgba(255,68,0,0.06)', color: C.navy, fontWeight: 600, cursor: 'default' }}>
                      + Ayu DB/API section attached
                    </span>
                  )}
                </div>
                {workflowHint && (
                  <p style={{ fontSize: 9.5, color: C.onSurfVar, margin: 0, lineHeight: 1.35 }}>{workflowHint}</p>
                )}

                {ready && (
                  <DirectiveClarityBanner
                    clarity={directiveClarity}
                    canAyuArchitect={canAyuArchitect}
                    onAppendHint={appendDirectiveHint}
                    expansionModes={DIRECTIVE_EXPANSION_MODES}
                    onApplyExpansion={applyDirectiveExpansion}
                  />
                )}

                {session?.user && (
                  <HandoverPanel
                    projectName={pack?.meta?.projectName || 'New project'}
                    packLocalId={pack?.id}
                    packFiles={pack?.files?.main || {}}
                  />
                )}

                {session?.user && (
                  <div style={{ marginTop: 8 }}>
                    <FeedbackCard
                      projectName={pack?.meta?.projectName || 'Mantra Forge'}
                      fileKey="home_directive"
                      defaultSource="onboarding"
                      compact
                    />
                  </div>
                )}

                <div 
                  className={`aurora-transition forge-directives-input ${suggesting || enhancing ? 'aurora-active' : ''}`}
                  style={{
                    border: `1px solid ${C.outlineVar}`,
                    borderRadius: 8,
                    background: C.white,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    flex: isStacked ? 'none' : 1,
                    minHeight: isStacked ? (isPhone ? 'min(44vh, 380px)' : 'min(38vh, 340px)') : undefined,
                    position: 'relative'
                  }}
                >
                  {(suggesting || enhancing) && <div className="aurora-glow-overlay" />}

                  <textarea 
                    className="forge-directives-textarea"
                    value={idea} 
                    onChange={e => {
                      setIdea(e.target.value);
                      setIsEnhanced(false);
                    }} 
                    placeholder={DIRECTIVE_PLACEHOLDER}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      resize: 'none',
                      fontFamily: C.body,
                      fontSize: isPhone ? 16 : 13,
                      color: C.onSurf,
                      lineHeight: 1.4,
                      padding: '10px 40px 52px 10px',
                      outline: 'none',
                      flex: isStacked ? 'none' : 1,
                      minHeight: isStacked ? (isPhone ? 'min(42vh, 360px)' : 'min(36vh, 320px)') : undefined,
                    }}
                  />

                  {/* Floating enhance — top-right to avoid bottom toolbar overlap */}
                  <div style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    zIndex: 10
                  }}>
                    <button 
                      onClick={handleEnhance} 
                      disabled={!idea.trim() || enhancing || !canEnhanceIdea}
                      title="Refine wording (optional)"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        border: 'none',
                        background: !canEnhanceIdea ? C.surfLow : C.orange,
                        color: !canEnhanceIdea ? C.outline : '#fff',
                        fontSize: 12,
                        cursor: !canEnhanceIdea ? 'not-allowed' : 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                        transition: 'all 0.15s',
                        padding: 0
                      }}
                      className={!canEnhanceIdea ? "" : "hv-lift"}
                    >
                      {enhancing ? <Spin size={10} color="#fff" /> : (!canEnhanceIdea ? '🔒' : '✦')}
                    </button>
                  </div>

                  {/* Combined row at bottom: Character Count, Scrape Docs, Upload Schema */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '5px 8px',
                    background: C.surfLow,
                    borderTop: `1px solid ${C.outlineVar}22`,
                    gap: 8,
                    flexWrap: 'nowrap',
                    zIndex: 10
                  }}>
                    {/* Left: Character Count */}
                    <span style={{
                      fontFamily: C.mono,
                      fontSize: '10px',
                      color: ready ? C.outline : C.orange,
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}>
                      {ready ? `✓ ${idea.length} chars` : `⚠️ Min 15 (current: ${idea.length})`}
                    </span>

                    {/* Center: Scrape Docs input group */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      flex: 1,
                      minWidth: 0
                    }}>
                      <span 
                        title="Scrape Docs URL" 
                        style={{
                          fontFamily: C.mono, 
                          fontSize: 12, 
                          cursor: 'help', 
                          userSelect: 'none', 
                          display: 'inline-flex', 
                          alignItems: 'center',
                          color: C.onSurf
                        }}
                      >
                        <Globe size={13} color={C.onSurf} style={{ opacity: 0.8 }} />
                      </span>
                      <input 
                        type="text" 
                        value={scrapeUrl}
                        onChange={e => setScrapeUrl(e.target.value)}
                        placeholder="Enter doc URL..." 
                        style={{
                          flex: 1,
                          background: C.white,
                          border: `1px solid ${C.outlineVar}`,
                          borderRadius: 4,
                          padding: '3px 6px',
                          fontSize: 11,
                          outline: 'none',
                          color: C.onSurf,
                          minWidth: 0
                        }}
                      />
                      <button 
                        onClick={handleScrape}
                        disabled={scraping || !scrapeUrl.trim()}
                        title={scraping ? 'Injecting docs...' : 'Inject URL content into context'}
                        style={{
                          padding: '4px 8px',
                          background: scrapeUrl.trim() ? C.navy : C.surfLow,
                          color: scrapeUrl.trim() ? '#fff' : C.outline,
                          border: `1px solid ${scrapeUrl.trim() ? 'transparent' : C.outlineVar}`,
                          borderRadius: 4,
                          fontSize: 11,
                          cursor: scrapeUrl.trim() ? 'pointer' : 'not-allowed',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.15s'
                        }}
                      >
                        {scraping ? (
                          <Spin size={12} color="#fff" />
                        ) : (
                          <Link2 size={13} style={{ transform: 'rotate(-45deg)' }} />
                        )}
                      </button>
                    </div>

                    {/* Right: Upload Schema button */}
                    <div 
                      onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={e => {
                        e.preventDefault();
                        setDragOver(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleReflectUpload({ target: { files: [file] } });
                      }}
                      onClick={() => document.getElementById('schema-file-input').click()}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 28,
                        height: 28,
                        background: dragOver ? 'rgba(255, 68, 0, 0.08)' : (reflecting ? 'rgba(0,0,0,0.03)' : C.white),
                        border: `1px dashed ${dragOver ? C.orange : (reflecting ? C.orange : C.outlineVar)}`,
                        borderRadius: 6,
                        cursor: 'pointer',
                        flexShrink: 0,
                        transition: 'all 0.15s'
                      }}
                      className="hv-lift"
                      title={reflecting ? 'Parsing schema...' : 'Upload or drag .prisma / .sql file'}
                    >
                      <input 
                        id="schema-file-input"
                        type="file" 
                        accept=".prisma,.sql"
                        onChange={handleReflectUpload}
                        style={{ display: 'none' }}
                      />
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {reflecting ? (
                          <Spin size={12} color={C.orange} />
                        ) : (
                          <FolderOpen size={14} color={C.onSurf} style={{ opacity: 0.85 }} />
                        )}
                      </div>
                    </div>

                    {/* Right: Upload Design Tokens button */}
                    <div 
                      onClick={() => document.getElementById('design-tokens-file-input').click()}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 28,
                        height: 28,
                        background: designTokens ? 'rgba(76, 175, 80, 0.08)' : C.white,
                        border: `1px dashed ${designTokens ? C.green : C.outlineVar}`,
                        borderRadius: 6,
                        cursor: 'pointer',
                        flexShrink: 0,
                        transition: 'all 0.15s',
                        boxShadow: designTokens ? `0 0 8px ${C.green}33` : 'none'
                      }}
                      className="hv-lift"
                      title={designTokens ? 'Theme Tokens Loaded (.json)' : 'Upload Penpot Design Tokens JSON'}
                    >
                      <input 
                        id="design-tokens-file-input"
                        type="file" 
                        accept=".json"
                        onChange={handleDesignTokensUpload}
                        style={{ display: 'none' }}
                      />
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {designTokens ? (
                          <Check size={14} color={C.green} style={{ strokeWidth: 3 }} />
                        ) : (
                          <Palette size={14} color={C.onSurf} style={{ opacity: 0.85 }} />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Schema Graph */}
              {reflection && reflection.entities && reflection.entities.length > 0 && (
                <section className='glass' style={{borderRadius: 12, padding: 12}}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: 6}}>
                      <h3 style={{fontFamily: C.head, fontSize: 14, fontWeight: 600, color: C.onSurf}}>Schema Relationship Graph</h3>
                      <span style={{fontSize: 9, background: 'rgba(255, 68, 0, 0.08)', color: C.orange, padding: '2px 6px', borderRadius: 4, fontWeight: 700}}>
                        {reflection.database || 'Reflected'}
                      </span>
                    </div>
                    <button 
                      onClick={() => setErCollapsed(!erCollapsed)}
                      style={{background: 'none', border: 'none', color: C.orange, cursor: 'pointer', fontSize: 11, fontWeight: 600}}
                    >
                      {erCollapsed ? 'Expand' : 'Collapse'}
                    </button>
                  </div>
                  {!erCollapsed && <EntityRelationGraph reflection={reflection} />}
                </section>
              )}

              </div>

              <ContextFilesMapPanel
                mode={mode}
                tags={tags}
                billingTier={billingTier}
                isFree={isFreeTier}
                ready={ready}
                existingProjects={existingProjects}
                selectedProjectName={selectedProjectName}
                setSelectedProjectName={setSelectedProjectName}
                branchingStrategy={branchingStrategy}
                setBranchingStrategy={setBranchingStrategy}
                customBranchName={customBranchName}
                setCustomBranchName={setCustomBranchName}
                onGenerate={handleInitialize}
              />
            </div>
                    {!isLast && !isStacked && (
                      <div
                        className="forge-panel-resize-handle"
                        onPointerDown={(e) => handleResizeStart(e, index)}
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: -12,
                          width: 8,
                          height: '100%',
                          cursor: 'col-resize',
                          zIndex: 50,
                          background: 'transparent'
                        }}
                      />
                    )}
                  </Reorder.Item>
                );
              }

              if (panelId === 'middle') {
                return (
                  <Reorder.Item
                    key="middle"
                    value="middle"
                    ref={(el) => { panelItemRefs.current.middle = el; }}
                    dragListener={false}
                    dragControls={middleDragControls}
                    className="forge-panel-item"
                    style={itemStyle}
                    layout
                    transition={isResizing ? { type: "tween", duration: 0 } : { type: "spring", stiffness: 350, damping: 25 }}
                    onDragStart={() => setIsDragging(true)}
                    onDragEnd={() => setIsDragging(false)}
                  >
                    <div className='glass' style={{borderRadius: 12, padding: 16, background: C.white, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', boxSizing: 'border-box', minHeight: 0, minWidth: 0, position: 'relative', overflow: 'hidden'}}>
                      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div 
                        onPointerDown={(e) => middleDragControls.start(e)}
                        className="forge-panel-drag-handle ui-drag-handle hv-lift"
                        style={{
                          position: isStacked ? 'relative' : 'absolute',
                          top: isStacked ? undefined : 6,
                          left: isStacked ? undefined : '50%',
                          transform: isStacked ? 'none' : 'translateX(-50%)',
                          margin: isStacked ? '0 auto 8px' : undefined,
                          cursor: 'grab',
                          display: 'flex',
                          gap: 3,
                          zIndex: 10,
                          borderRadius: 12,
                          background: isStacked ? 'rgba(0,0,0,0.03)' : 'transparent',
                        }}
                        title="Drag to rearrange panels"
                        aria-label="Drag to rearrange panels"
                      >
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                  <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                </div>
              <div style={{borderBottom: `1px solid ${C.outlineVar}33`, paddingBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <div>
                  <h3 style={{fontFamily: C.head, fontSize: 16, fontWeight: 600, color: C.navy}}>Configure Environment</h3>
                  <p style={{fontSize: 10.5, color: C.onSurfVar}}>{FORGE_HOME_COPY.configureEnvSubtitle}</p>
                  {isFreeTier && (
                    <p style={{ fontSize: 9.5, color: C.orange, marginTop: 4, lineHeight: 1.35 }}>
                      {FORGE_HOME_COPY.freeStackPreviewNote}
                    </p>
                  )}
                </div>
                <div style={{display: 'flex', gap: 6, alignItems: 'center'}}>
                  {!pillsLocked && (flatSelectedLabels.length > 0 || monorepo !== 'no' || vpsRam !== '' || extApis !== '') && (
                    <button
                      onClick={handleClearSelection}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '6px 12px',
                        borderRadius: 8,
                        border: `1px solid ${C.red}33`,
                        background: 'rgba(234,67,53,0.05)',
                        color: C.red,
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      className="hv-lift"
                    >
                      <span>🔄</span> Clear Selection
                    </button>
                  )}
                  <button
                    onClick={handleToggleLearningCenter}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: `1px solid ${showHelp ? C.navy : C.outlineVar}`,
                      background: showHelp ? C.surfLow : C.white,
                      color: showHelp ? C.navy : C.onSurf,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                    className="hv-lift"
                  >
                    🧠 {showHelp ? 'Hide Learning Center' : 'Learning Center'}
                  </button>
                </div>
              </div>

              {/* Mode Select toggle */}
              <div style={{display: 'flex', gap: 4, background: C.surfLow, padding: 3, borderRadius: 8}}>
                <button 
                  onClick={() => setMode('app')}
                  style={{
                    flex: 1, 
                    padding: '6px 8px', 
                    borderRadius: 6, 
                    border: 'none', 
                    background: mode === 'app' ? C.white : 'transparent',
                    color: mode === 'app' ? C.navy : C.outline,
                    fontWeight: 600, 
                    fontSize: 11, 
                    cursor: 'pointer'
                  }}
                >
                  🚀 Web / SaaS App
                </button>
                <button 
                  onClick={() => setMode('agent')}
                  style={{
                    flex: 1, 
                    padding: '6px 8px', 
                    borderRadius: 6, 
                    border: 'none', 
                    background: mode === 'agent' ? C.white : 'transparent',
                    color: mode === 'agent' ? C.navy : C.outline,
                    fontWeight: 600, 
                    fontSize: 11, 
                    cursor: 'pointer'
                  }}
                >
                  🤖 AI Agent System
                </button>
              </div>

              <ForgeWorkflowStrip
                activeStep={activeWorkflowStep}
                completed={workflowCompleted}
                hideTeamSteps={!canAyuArchitect}
                onStepHint={(step) => setWorkflowHint(step.hint)}
              />

              <StackCustomizer
                mode={mode}
                idea={idea}
                tags={tags}
                setTags={setTags}
                canGoldenPaths={canGoldenPaths}
                canCustomizeStack={canCustomizeStack}
                canAyuArchitect={canAyuArchitect}
                goldenPaths={GOLDEN_PATHS}
                onApplyGoldenPath={(gp) => { setTags(gp.tags || {}); setStackMode('golden'); }}
                onAiPick={canRunLlmTagPick ? handleRecommendTags : undefined}
                onOpenAyu={() => handleOpenAyu(directiveClarity?.shouldProbeAyu)}
                suggesting={suggesting}
                stackMode={stackMode}
                setStackMode={setStackMode}
                showAdvanced={showAdvancedTags}
                setShowAdvanced={setShowAdvancedTags}
                ayuApplied={ayuApplied}
                showAyuNudge={showAyuNudge}
                directiveClarity={directiveClarity}
                onToggleAdvanced={handleToggleParameterPills}
              />
              </div>

              {showParameterPills ? (
              <div
                ref={parameterPillsRef}
                className="orange-scroll"
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  paddingRight: 4,
                  WebkitOverflowScrolling: 'touch',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {showHelp && canCustomizeStack && (
                  <div className="forge-callout-neutral" style={{ fontSize: 10, lineHeight: 1.35 }}>
                    Learning Center is on — click any parameter pill to see what it does and how it affects your context pack.
                  </div>
                )}
              {canCustomizeStack && (aiRecommendedTags.length > 0 || customRecommendedTags.length > 0) && (
                <div style={{
                  background: allRecommendedApplied ? 'rgba(52, 168, 83, 0.06)' : C.surfLow,
                  border: `1px solid ${allRecommendedApplied ? C.green : C.outlineVar}`,
                  borderRadius: 10,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  animation: 'fadeIn 0.25s ease-out',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                }}>
                  <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                    <span style={{fontSize: 14}}>{allRecommendedApplied ? '✅' : '✨'}</span>
                    <div style={{display: 'flex', flexDirection: 'column'}}>
                      <span style={{fontSize: 10, fontWeight: 700, color: allRecommendedApplied ? C.green : C.navy}}>
                        {allRecommendedApplied ? 'AI Picks Applied' : 'AI Pick Recommendations'}
                      </span>
                      <span style={{fontSize: 9, color: C.onSurfVar}}>
                        {allRecommendedApplied ? 'All recommended parameters are active.' : `${aiRecommendedTags.length + customRecommendedTags.length} suggested options match your idea.`}
                      </span>
                    </div>
                  </div>
                  {!allRecommendedApplied && (
                    <button
                      onClick={handleApplyAiPicks}
                      style={{
                        background: C.orange,
                        color: '#fff',
                        border: 'none',
                        borderRadius: 6,
                        padding: '4px 10px',
                        fontSize: 10,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      className="hv-lift"
                    >
                      Apply All
                    </button>
                  )}
                </div>
              )}

              {/* Collapsed Tag List Section */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 8 }}>
                {isFreeTier && (
                  <div style={{
                    background: 'rgba(255, 68, 0, 0.04)',
                    border: `1px dashed ${C.orange}33`,
                    borderRadius: 8,
                    padding: '8px 10px',
                    fontSize: 10,
                    color: C.orange,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    lineHeight: 1.3
                  }}>
                    <span>🔒</span>
                    <span>{FORGE_HOME_COPY.freePillsLocked}</span>
                  </div>
                )}
                {currentTagSections.map((sec, secIdx) => (
                  <div key={secIdx} style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                    <span style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.1em', color: C.outline, textTransform: 'uppercase'}}>
                      {sec.title}
                    </span>
                    {sec.groups.map(grpId => {
                      const grp = currentTagGroups.find(g => g.id === grpId);
                      if (!grp) return null;
                      return (
                        <div key={grp.id} style={{background: C.surfLow, padding: 8, borderRadius: 8, border: `1px solid ${C.outlineVar}15`, opacity: pillsLocked ? 0.75 : 1}}>
                          <div style={{fontSize: 10, fontWeight: 600, color: C.navy, marginBottom: 6, display: 'flex', justifyContent: 'space-between'}}>
                            <span>{grp.label}</span>
                            {grp.multi && <span style={{fontSize: 8, color: C.outline}}>MULTIPLE OK</span>}
                          </div>
                          <div style={{display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center'}}>
                            {grp.opts.map(opt => {
                              const act = isActive(grp.id, opt);
                              const isAi = aiRecommendedTags.includes(opt);
                              const pillClass = [
                                'forge-tag-pill',
                                pillsLocked && 'forge-tag-pill--locked',
                                !pillsLocked && act && 'forge-tag-pill--active',
                                !pillsLocked && isAi && !act && 'forge-tag-pill--ai-hint',
                              ].filter(Boolean).join(' ');

                              return (
                                <div
                                  key={opt}
                                  onClick={() => !pillsLocked && toggleTag(grp.id, opt, grp.multi)}
                                  className={pillsLocked ? pillClass : `tag-pill ${pillClass}`}
                                  style={{
                                    boxShadow: showHelp && !pillsLocked ? '0 0 0 1px rgba(28,27,27,0.08)' : 'none',
                                  }}
                                >
                                  {isAi && !act && !pillsLocked && '✨ '}{opt}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* Custom Tags Section */}
                {tags.customTags && tags.customTags.length > 0 && (
                  <div style={{display: 'flex', flexDirection: 'column', gap: 6, animation: 'fadeIn 0.25s'}}>
                    <span style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.1em', color: C.outline, textTransform: 'uppercase'}}>
                      ✨ Active Custom Preferences
                    </span>
                    <div style={{background: C.surfLow, padding: 8, borderRadius: 8, border: `1px solid ${C.outlineVar}22`}}>
                      <div style={{fontSize: 10, fontWeight: 600, color: C.navy, marginBottom: 6}}>
                        Custom Parameters
                      </div>
                      <div style={{display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center'}}>
                        {tags.customTags.map(ctag => (
                          <div 
                            key={ctag}
                            onClick={() => {
                              if (showHelp) {
                                setInspectedTag({ name: ctag, groupId: 'customTags', at: Date.now() });
                                return;
                              }
                              setTags(prev => ({
                                ...prev,
                                customTags: (prev.customTags || []).filter(t => t !== ctag)
                              }));
                            }}
                            className="tag-pill forge-tag-pill forge-tag-pill--custom-active"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <span>{ctag}</span>
                            <span style={{fontSize: 10, opacity: 0.8}}>×</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* AI Recommended Custom Tags (Unmapped) */}
                {customRecommendedTags.length > 0 && (
                  <div style={{display: 'flex', flexDirection: 'column', gap: 6, animation: 'fadeIn 0.25s'}}>
                    <span style={{fontFamily: C.mono, fontSize: 8, letterSpacing: '0.1em', color: C.outline, textTransform: 'uppercase'}}>
                      💡 AI Recommended Custom Tags
                    </span>
                    <div style={{background: C.surfLow, padding: 8, borderRadius: 8, border: `1px solid ${C.outlineVar}22`}}>
                      <div style={{fontSize: 10, fontWeight: 600, color: C.navy, marginBottom: 6}}>
                        Custom Parameters Not in Catalog
                      </div>
                      <div style={{display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center'}}>
                        {customRecommendedTags.map(ctag => {
                          const act = (tags.customTags || []).includes(ctag);
                          return (
                            <div 
                              key={ctag}
                              onClick={() => {
                                setTags(prev => {
                                  const cur = prev.customTags || [];
                                  const next = cur.includes(ctag) ? cur.filter(t => t !== ctag) : [...cur, ctag];
                                  return { ...prev, customTags: next };
                                });
                              }}
                              className={`tag-pill forge-tag-pill ${act ? 'forge-tag-pill--active' : 'forge-tag-pill--ai-hint'}`}
                              style={{ cursor: 'pointer' }}
                            >
                              {!act && '➕ '}{ctag}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              </div>
              ) : (
              <div style={{ flex: 1, minHeight: 0 }} aria-hidden="true" />
              )}
            </div>
                    {!isLast && !isStacked && (
                      <div
                        className="forge-panel-resize-handle"
                        onPointerDown={(e) => handleResizeStart(e, index)}
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: -12,
                          width: 8,
                          height: '100%',
                          cursor: 'col-resize',
                          zIndex: 50,
                          background: 'transparent'
                        }}
                      />
                    )}
                  </Reorder.Item>
                );
              }

              if (panelId === 'right') {
                return (
                  <Reorder.Item
                    key="right"
                    value="right"
                    ref={(el) => { panelItemRefs.current.right = el; }}
                    dragListener={false}
                    dragControls={rightDragControls}
                    className="forge-panel-item"
                    style={itemStyle}
                    layout
                    transition={isResizing ? { type: "tween", duration: 0 } : { type: "spring", stiffness: 350, damping: 25 }}
                    onDragStart={() => setIsDragging(true)}
                    onDragEnd={() => setIsDragging(false)}
                  >
                    <div className='glass' style={{
                      borderRadius: 12,
                      background: C.white,
                      display: 'flex',
                      flexDirection: 'column',
                      height: '100%',
                      boxSizing: 'border-box',
                      minHeight: 0,
                      minWidth: 0,
                      overflow: 'hidden',
                      position: 'relative'
                    }}>
                      <div 
                        onPointerDown={(e) => rightDragControls.start(e)}
                        className="forge-panel-drag-handle ui-drag-handle hv-lift"
                        style={{
                          position: isStacked ? 'relative' : 'absolute',
                          top: isStacked ? undefined : 6,
                          left: isStacked ? undefined : '50%',
                          transform: isStacked ? 'none' : 'translateX(-50%)',
                          margin: isStacked ? '0 auto 8px' : undefined,
                          cursor: 'grab',
                          display: 'flex',
                          gap: 3,
                          zIndex: 10,
                          borderRadius: 12,
                          background: isStacked ? 'rgba(0,0,0,0.03)' : 'transparent',
                        }}
                        title="Drag to rearrange panels"
                        aria-label="Drag to rearrange panels"
                      >
                      <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                      <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                      <div style={{width: 4, height: 4, borderRadius: '50%', background: C.outlineVar}}></div>
                    </div>
                  <HelpSidePanel 
                    mode={mode}
                    tags={tags} 
                    setTags={setTags} 
                    inspectedTag={inspectedTag} 
                    setInspectedTag={setInspectedTag} 
                    onClose={() => setShowHelp(false)} 
                    learningMode={learningMode}
                    setLearningMode={setLearningMode}
                    workflowHint={workflowHint}
                    stackMode={stackMode}
                    aiRecommendedTags={aiRecommendedTags}
                    tagGroups={currentTagGroups}
                    billingTier={billingTier}
                    canGoldenPaths={canGoldenPaths}
                    canCustomizeStack={canCustomizeStack}
                  />
                  </div>
                    {!isLast && !isStacked && (
                      <div
                        className="forge-panel-resize-handle"
                        onPointerDown={(e) => handleResizeStart(e, index)}
                        style={{
                          position: 'absolute',
                          top: 0,
                          right: -12,
                          width: 8,
                          height: '100%',
                          cursor: 'col-resize',
                          zIndex: 50,
                          background: 'transparent'
                        }}
                      />
                    )}
                  </Reorder.Item>
                );
              }

              return null;
            })}
          </Reorder.Group>

          {/* Floating Learning Center Window */}
          {showHelp && (learningMode === 'floating' || learningMode === 'minimized') && (
            <FloatingPanel
              className="floating-panel-root"
              position={floatingPos || { x: 0, y: 0 }}
              onPositionChange={setFloatingPos}
              boundsRef={layoutContainerRef}
              handleClassName="floating-header"
              style={{
                width: isStacked ? 'calc(100vw - 24px)' : (learningMode === 'minimized' ? 300 : (isWidescreen ? 520 : 450)),
                height: learningMode === 'minimized' ? 44 : (isStacked ? 'min(70vh, 520px)' : 600),
                maxHeight: '90vh',
              }}
            >
              <div className='glass' style={{
                borderRadius: 12,
                background: C.white,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                boxShadow: '0 12px 40px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05)',
                overflow: 'hidden',
                transition: 'width 0.2s, height 0.2s'
              }}>
                <div className="floating-header" style={{
                  cursor: 'grab',
                  padding: '6px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  borderBottom: learningMode === 'minimized' ? 'none' : `1px solid ${C.outlineVar}33`,
                  background: C.surfLow,
                  flexShrink: 0,
                }}>
                  <div className="ui-window-controls">
                    <button type="button" title="Close" aria-label="Close Learning Center" onClick={() => setShowHelp(false)} className="ui-window-control ui-window-control--close" />
                    <button type="button" title="Minimize or expand" aria-label="Minimize or expand" onClick={() => setLearningMode(learningMode === 'minimized' ? 'floating' : 'minimized')} className="ui-window-control ui-window-control--minimize" />
                    <button type="button" title="Dock panel" aria-label="Dock panel" onClick={() => setLearningMode('docked')} className="ui-window-control ui-window-control--dock" />
                  </div>
                  <div style={{flex: 1, textAlign: 'center', fontSize: 11, fontWeight: 600, color: C.onSurfVar, userSelect: 'none'}}>Learning Center</div>
                </div>
                {learningMode !== 'minimized' && (
                <div style={{flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0}}>
                  <HelpSidePanel 
                    mode={mode}
                    tags={tags} 
                    setTags={setTags} 
                    inspectedTag={inspectedTag} 
                    setInspectedTag={setInspectedTag} 
                    onClose={() => setShowHelp(false)} 
                    learningMode={learningMode}
                    setLearningMode={setLearningMode}
                    workflowHint={workflowHint}
                    stackMode={stackMode}
                    aiRecommendedTags={aiRecommendedTags}
                    tagGroups={currentTagGroups}
                    billingTier={billingTier}
                    canGoldenPaths={canGoldenPaths}
                    embeddedInFloating
                  />
                </div>
                )}
              </div>
            </FloatingPanel>
          )}

          {/* Ayu Architect Modal */}
          <AyuArchitectModal
            isOpen={showAyuModal}
            onClose={() => {
              setShowAyuModal(false);
              setAyuAutoProbe(false);
            }}
            cfg={cfg}
            currentIdea={idea}
            currentTags={tags}
            directiveClarity={directiveClarity}
            autoProbe={ayuAutoProbe}
            onApplyBlueprint={(blueprintAddendum, detectedTags) => {
              setIdea((prev) => mergeIdeaWithBlueprint(prev, blueprintAddendum));
              setTags((prev) => {
                const merged = { ...prev };
                Object.entries(detectedTags || {}).forEach(([key, vals]) => {
                  if (!Array.isArray(vals) || vals.length === 0) return;
                  const grp = currentTagGroups.find((g) => g.id === key);
                  merged[key] = grp?.multi ? [...new Set([...(merged[key] || []), ...vals])] : [vals[0]];
                });
                return merged;
              });
              setAyuApplied(true);
              setShowAyuNudge(true);
              setIsEnhanced(true);
              setWorkflowHint('Ayu merged DB/API notes into your directives. Re-run AI Pick to refresh the stack.');
            }}
          />

        </div>
      </div>
    </div>
  );
}
