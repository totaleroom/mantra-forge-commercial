import React, { useState, useEffect, useCallback } from 'react';
import { C } from '../data/configConstants';
import { useLayoutProfile } from '../hooks/useBreakpoint';
import {
  HANDOVER_LEAVER_QUESTIONS,
  HANDOVER_RECEIVER_QUESTIONS,
  HANDOVER_AGENT_CHECKPOINT_QUESTIONS,
} from '../data/intentCaptureQuestions';
import { verifyHandoverContext } from '../lib/handoverVerifier';
import {
  fetchHandoverSessions,
  createHandoverSession,
  updateHandoverSession,
  verifyHandoverSession,
} from '../lib/handoverApi';
import { buildKnowledgeHandoverMarkdown } from '../lib/scaffoldEngine';

const ROLE_OPTIONS = [
  { id: 'agent_checkpoint', label: '🤖 Agent Checkpoint (A2A Handoff)' },
  { id: 'leaver', label: '👤 Human Leaver (Capture Knowledge)' },
  { id: 'receiver', label: '🔍 Human Receiver (Verify Context)' },
];

export default function HandoverPanel({ projectName = 'My project', packLocalId, packFiles = {} }) {
  const { isStacked, profile } = useLayoutProfile();
  const isPhone = profile === 'phone';
  const [expanded, setExpanded] = useState(false);
  const [role, setRole] = useState('leaver');
  const [answers, setAnswers] = useState({});
  const [codeSnapshotText, setCodeSnapshotText] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [report, setReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const questions =
    role === 'agent_checkpoint'
      ? HANDOVER_AGENT_CHECKPOINT_QUESTIONS
      : role === 'receiver'
      ? HANDOVER_RECEIVER_QUESTIONS
      : HANDOVER_LEAVER_QUESTIONS;

  const loadSessions = useCallback(async () => {
    try {
      const sessions = await fetchHandoverSessions();
      const match = sessions.find(
        (s) => s.projectName === projectName && s.role === role
      );
      if (match) {
        setSessionId(match.id);
        try {
          setAnswers(JSON.parse(match.leaverAnswers || '{}'));
        } catch {
          setAnswers({});
        }
        if (match.codeSnapshot) {
          try {
            const snap = JSON.parse(match.codeSnapshot);
            setCodeSnapshotText(
              Object.entries(snap)
                .map(([k, v]) => `// ${k}\n${v}`)
                .join('\n\n')
            );
          } catch {
            setCodeSnapshotText(match.codeSnapshot);
          }
        }
        if (match.verifyReport) {
          try {
            setReport(JSON.parse(match.verifyReport));
          } catch {}
        }
      }
    } catch {
      // offline / unsigned — panel still works client-side
    }
  }, [projectName, role]);

  useEffect(() => {
    if (expanded) loadSessions();
  }, [expanded, loadSessions]);

  const setAnswer = (id, value) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const parseCodeSnapshot = () => {
    const snapshot = {};
    const blocks = codeSnapshotText.split(/\n\/\/\s+/).filter(Boolean);
    if (blocks.length <= 1 && !codeSnapshotText.includes('//')) {
      if (codeSnapshotText.trim()) {
        snapshot['snippet.txt'] = codeSnapshotText.trim();
      }
      return snapshot;
    }
    for (const block of blocks) {
      const nl = block.indexOf('\n');
      const path = nl > 0 ? block.slice(0, nl).trim() : 'snippet.txt';
      const content = nl > 0 ? block.slice(nl + 1) : block;
      snapshot[path] = content;
    }
    return snapshot;
  };

  const buildDoc = () => {
    if (role === 'agent_checkpoint') {
      return `# Session Checkpoint — ${projectName}
- **Current Phase:** ${answers.current_phase || '00-bootstrap'}
- **Completed Tasks:**
${answers.completed_tasks || 'None listed'}
- **Active Blockers / Edge Cases:**
${answers.active_blockers || 'None listed'}
- **Exact Next Step for Next Agent:**
${answers.next_agent_prompt || 'Follow .agent/build-order/ phases.'}
`;
    }
    return buildKnowledgeHandoverMarkdown(
      { projectName },
      answers
    );
  };

  const copyAgentPrompt = () => {
    const prompt = `Project: ${projectName}
Current Phase: ${answers.current_phase || '00-bootstrap'}
Completed so far: ${answers.completed_tasks || 'See repo files'}
Blockers: ${answers.active_blockers || 'None'}

Task for Agent:
${answers.next_agent_prompt || 'Read .agent/INDEX.md and AGENT_HANDOFF.md to proceed with next phase.'}`;
    navigator.clipboard?.writeText(prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const saveSession = async () => {
    setSaving(true);
    setError('');
    const codeSnapshot = parseCodeSnapshot();
    const docSnapshot = buildDoc();
    try {
      if (sessionId) {
        await updateHandoverSession(sessionId, {
          leaverAnswers: answers,
          codeSnapshot,
          docSnapshot,
        });
      } else {
        const session = await createHandoverSession({
          projectName,
          role,
          leaverAnswers: answers,
          codeSnapshot,
          docSnapshot,
          packLocalId,
        });
        setSessionId(session.id);
      }
    } catch (err) {
      setError(err.message || 'Could not save handover session');
    } finally {
      setSaving(false);
    }
  };

  const runVerify = async () => {
    setSaving(true);
    setError('');
    const codeSnapshot = parseCodeSnapshot();
    const handoverDoc = buildDoc();
    try {
      if (sessionId) {
        const { report: r } = await verifyHandoverSession(sessionId, {
          handoverDoc,
          codeSnapshot,
          packFiles,
        });
        setReport(r);
      } else {
        const r = verifyHandoverContext({ handoverDoc, codeSnapshot, packFiles });
        setReport(r);
      }
    } catch (err) {
      const r = verifyHandoverContext({
        handoverDoc: buildDoc(),
        codeSnapshot: parseCodeSnapshot(),
        packFiles,
      });
      setReport(r);
      if (!r.score) setError(err.message || 'Verification ran offline only');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        marginTop: 12,
        borderRadius: 12,
        border: `1px solid ${C.outlineVar}`,
        background: C.white,
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: isPhone ? '10px 12px' : '12px 14px',
          background: 'rgba(255,68,0,0.04)',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          minHeight: 44,
        }}
      >
        <div>
          <div style={{ fontSize: isPhone ? 12 : 11, fontWeight: 700, color: C.orange, letterSpacing: '0.02em' }}>
            Knowledge & Agent Handoff
          </div>
          <div style={{ fontSize: isPhone ? 10.5 : 11, color: C.onSurfVar, marginTop: 2, lineHeight: 1.35 }}>
            A2A checkpoints · leaver context capture · machine verification gates
          </div>
        </div>
        <span style={{ fontSize: 16, fontWeight: 600, color: C.onSurfVar }}>{expanded ? '−' : '+'}</span>
      </button>

      {expanded && (
        <div style={{ padding: isPhone ? '10px' : '14px', borderTop: `1px solid ${C.outlineVar}`, background: 'rgba(0,0,0,0.01)' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRole(opt.id);
                  setSessionId(null);
                  setReport(null);
                }}
                style={{
                  padding: isPhone ? '8px 10px' : '8px 12px',
                  borderRadius: 8,
                  fontSize: isPhone ? 11 : 11.5,
                  fontWeight: role === opt.id ? 600 : 500,
                  minHeight: 38,
                  display: 'inline-flex',
                  alignItems: 'center',
                  border: `1px solid ${role === opt.id ? C.orange : C.outlineVar}`,
                  background: role === opt.id ? 'rgba(255,68,0,0.08)' : C.white,
                  color: role === opt.id ? C.orange : C.navy,
                  cursor: 'pointer',
                  flex: isPhone ? '1 1 auto' : 'none',
                  justifyContent: 'center',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {questions.map((q) => (
            <div key={q.id} style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.navy, display: 'block', marginBottom: 4 }}>
                {q.label}
                {q.required && <span style={{ color: C.orange }}> *</span>}
              </label>
              <textarea
                value={answers[q.id] || ''}
                onChange={(e) => setAnswer(q.id, e.target.value)}
                placeholder={q.placeholder}
                rows={isPhone ? 3 : 2}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  fontSize: isPhone ? 13 : 12,
                  padding: 8,
                  borderRadius: 8,
                  border: `1px solid ${C.outlineVar}`,
                  background: C.white,
                  lineHeight: 1.4,
                }}
              />
            </div>
          ))}

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: C.navy, display: 'block', marginBottom: 4 }}>
              Minimal code snapshot
            </label>
            <textarea
              value={codeSnapshotText}
              onChange={(e) => setCodeSnapshotText(e.target.value)}
              placeholder={'// server/routes/billing.ts\nexport const billing = ...\n\n// prisma/schema.prisma\nmodel Invoice ...'}
              rows={5}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                fontFamily: C.mono,
                fontSize: 11,
                padding: 8,
                borderRadius: 8,
                border: `1px solid ${C.outlineVar}`,
              }}
            />
          </div>

          {error && <p style={{ color: C.red, fontSize: 11 }}>{error}</p>}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={saving}
              onClick={saveSession}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: `1px solid ${C.outlineVar}`,
                background: C.white,
                fontSize: 12,
                minHeight: 38,
                cursor: 'pointer',
                flex: isPhone ? '1 1 auto' : 'none',
              }}
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={runVerify}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                background: C.orange,
                color: '#fff',
                fontWeight: 600,
                fontSize: 12,
                minHeight: 38,
                cursor: 'pointer',
                flex: isPhone ? '1 1 auto' : 'none',
              }}
            >
              Verify context
            </button>
            {role === 'agent_checkpoint' && (
              <button
                type="button"
                onClick={copyAgentPrompt}
                style={{
                  padding: '8px 14px',
                  borderRadius: 8,
                  border: `1px solid ${C.navy}`,
                  background: C.navy,
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: 12,
                  minHeight: 38,
                  cursor: 'pointer',
                  width: isPhone ? '100%' : 'auto',
                }}
              >
                {copiedPrompt ? '✓ Copied A2A Prompt!' : '📋 Copy Prompt for Next Agent'}
              </button>
            )}
          </div>

          {report && (
            <div
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 10,
                background: C.bg,
                fontSize: 11,
                lineHeight: 1.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontWeight: 700, color: C.navy }}>
                  Handover readiness: {report.percentComplete}% ({report.score}/100)
                </span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 12,
                    fontSize: 10,
                    fontWeight: 700,
                    background:
                      report.score >= 70
                        ? 'rgba(52, 168, 83, 0.12)'
                        : report.score >= 40
                        ? 'rgba(251, 188, 5, 0.12)'
                        : 'rgba(234, 67, 53, 0.12)',
                    color:
                      report.score >= 70
                        ? C.green
                        : report.score >= 40
                        ? C.amber
                        : C.red,
                  }}
                >
                  {report.score >= 70
                    ? '● READY FOR AGENT'
                    : report.score >= 40
                    ? '▲ NEEDS CLARIFICATION'
                    : '✕ BLOCKED'}
                </span>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: 2,
                  background: 'rgba(0,0,0,0.06)',
                  marginBottom: 10,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${report.percentComplete}%`,
                    background:
                      report.score >= 70
                        ? C.green
                        : report.score >= 40
                        ? C.amber
                        : C.red,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
              {report.verifiedItems?.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontWeight: 600, color: C.vGreen }}>Verified</div>
                  <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                    {report.verifiedItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {report.missingItems?.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontWeight: 600, color: C.red }}>Gaps</div>
                  <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                    {report.missingItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {report.recommendations?.length > 0 && (
                <div>
                  <div style={{ fontWeight: 600, color: C.orange }}>Next steps</div>
                  <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                    {report.recommendations.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
