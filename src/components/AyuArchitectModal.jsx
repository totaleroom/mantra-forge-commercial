// src/components/AyuArchitectModal.jsx
import React, { useState, useEffect, useRef } from 'react';
import { C, TAG_GROUPS } from '../data/configConstants';
import { AYU_SECTION_MARKER, extractBlueprintAddendum, parseAyuBlueprintJson, tagsFromBlueprintJson, validateAyuBlueprint } from '../lib/ideaMerge';
import { buildAyuGapProbeContext } from '../lib/directiveClarity';

const AYU_SESSION_KEY = 'mantra_ayu_architect_session';

function loadAyuSession(ideaFingerprint) {
  try {
    const raw = localStorage.getItem(AYU_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.ideaFingerprint !== ideaFingerprint) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveAyuSession(ideaFingerprint, messages, trackerState) {
  try {
    localStorage.setItem(AYU_SESSION_KEY, JSON.stringify({
      ideaFingerprint,
      messages,
      trackerState,
      savedAt: Date.now(),
    }));
  } catch {
    // ignore quota errors
  }
}

function clearAyuSession() {
  try {
    localStorage.removeItem(AYU_SESSION_KEY);
  } catch {
    // ignore
  }
}

async function readChatbotStream(response, onChunk) {
  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    const rawText = await response.text();
    let serverError = '';
    if (contentType.includes('application/json')) {
      try {
        const errData = JSON.parse(rawText);
        serverError = errData.error || errData.message || '';
      } catch {
        // fall through to raw text
      }
    }
    throw new Error(serverError || rawText.substring(0, 200) || `HTTP ${response.status}`);
  }

  if (contentType.includes('application/json') || !response.body || typeof response.body.getReader !== 'function') {
    const rawText = await response.text();
    if (contentType.includes('application/json')) {
      try {
        const jsonData = JSON.parse(rawText);
        if (jsonData && typeof jsonData.content === 'string') {
          if (onChunk) onChunk(jsonData.content);
          return jsonData.content;
        }
      } catch {
        // fall through to raw text
      }
    }
    if (onChunk) onChunk(rawText);
    return rawText;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let accumulated = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      accumulated += decoder.decode(value, { stream: true });
      if (onChunk) onChunk(accumulated);
    }
  }
  accumulated += decoder.decode();
  if (onChunk) onChunk(accumulated);
  return accumulated;
}

// Helper to format available tech catalog
const getTechCatalogString = () => {
  return TAG_GROUPS.map(group => {
    return `- ${group.label}: ${group.opts.join(', ')}`;
  }).join('\n');
};

// Avatar Components
const UserAvatar = () => (
  <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#F3ECE8', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(28,27,27,0.1)', flexShrink: 0, fontSize: 12, fontWeight: 700, color: '#1C1B1B' }}>
    U
  </div>
);

const AyuAvatar = () => (
  <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#1C1B1B', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(28,27,27,0.14)', flexShrink: 0, fontSize: 12, fontWeight: 700, color: '#FFFFFF' }}>
    A
  </div>
);

export default function AyuArchitectModal({
  isOpen,
  onClose,
  cfg,
  currentIdea,
  currentTags,
  onApplyBlueprint,
  directiveClarity = null,
  autoProbe = false,
}) {
  const [messages, setMessages] = useState([]);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [streamingContent, setStreamingContent] = useState('');
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);
  const autoProbeSentRef = useRef(false);
  const ideaFingerprint = String(currentIdea || '').split(AYU_SECTION_MARKER)[0].trim().slice(0, 200);

  // Parsed State Tracker values
  const [trackerState, setTrackerState] = useState({
    phase: 1,
    completeness: 0,
    domain: 'Pending Discovery',
    stack: 'Pending Stack Selection'
  });
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 960 : false,
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < 960;
      setIsNarrow(narrow);
      if (!narrow) setSidebarOpen(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const preSelectedList = Object.entries(currentTags || {})
    .filter(([_, opts]) => opts && opts.length > 0)
    .map(([key, opts]) => `${key.toUpperCase()}: ${opts.join(', ')}`)
    .join(', ');

  const defaultGreeting = `Halo! Saya **Ayu**, Elite Polymath Systems Architect & Principal Engineer Anda. 

Saya siap membantu Anda memetakan visi arsitektur sistem Anda dari prinsip dasar (First-Principles) hingga menjadi Blueprint teknis yang matang. Kita akan berdiskusi langkah demi langkah melalui 5 pilar arsitektur.

Silakan ceritakan ide dasar aplikasi atau sistem yang ingin Anda bangun!`;

  const sendMessageRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      autoProbeSentRef.current = false;
      return;
    }

    if (messages.length > 0) return;

    queueMicrotask(() => {
      const saved = loadAyuSession(ideaFingerprint);
      if (saved?.messages?.length) {
        setMessages(saved.messages);
        if (saved.trackerState) setTrackerState(saved.trackerState);
        return;
      }
      setMessages([{ role: 'assistant', content: defaultGreeting }]);
    });
  }, [isOpen, messages.length, ideaFingerprint, defaultGreeting]);

  useEffect(() => {
    if (!isOpen || messages.length === 0) return;
    saveAyuSession(ideaFingerprint, messages, trackerState);
  }, [isOpen, messages, trackerState, ideaFingerprint]);

  useEffect(() => {
    if (!isOpen || !autoProbe || autoProbeSentRef.current) return;
    if (!directiveClarity?.shouldProbeAyu) return;
    if (!ideaFingerprint || ideaFingerprint.length < 15) return;
    if (messages.length !== 1 || messages[0]?.role !== 'assistant') return;

    autoProbeSentRef.current = true;
    const probeSeed = directiveClarity.probePriority?.hint
      || 'Tolong analisis draf directive saya dan ajukan pertanyaan pertama untuk melengkapi kekosongan arsitektur.';
    sendMessageRef.current?.(probeSeed, { isAutoProbe: true });
  }, [isOpen, autoProbe, directiveClarity, messages, ideaFingerprint]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, streamingContent]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [inputVal]);

  const parseStateTracker = (text) => {
    const regex = /\[STATE_TRACKER:\s*PHASE_(\d+)_OF_5\s*\|\s*COMPLETENESS:\s*(\d+)%\s*\|\s*DOMAIN:\s*(.*?)\s*\|\s*STACK:\s*(.*?)\]/i;
    const match = text.match(regex);
    if (match) {
      return {
        phase: parseInt(match[1], 10),
        completeness: parseInt(match[2], 10),
        domain: match[3].trim(),
        stack: match[4].trim()
      };
    }
    return null;
  };

  const isKeyConfigured = () => {
    const provider = cfg?.providerId || 'openai';
    if (provider === 'openai' || provider === 'anthropic' || provider === 'gemini') return true;
    return !!cfg?.apiKey;
  };

  const sendMessage = async (text, options = {}) => {
    if (!text.trim() || loading) return;

    const userMessage = text.trim();
    setLoading(true);
    setErrorMsg('');
    setStreamingContent('');

    const updatedMessages = [...messages, { role: 'user', content: userMessage }];
    setMessages(updatedMessages);

    try {
      const API_BASE = import.meta.env.VITE_API_URL || "";
      const techCatalog = getTechCatalogString();
      const preSelectedStack = preSelectedList || (currentIdea ? `Idea Draft: ${currentIdea.substring(0, 100)}...` : 'None');
      const gapProbeContext = buildAyuGapProbeContext(directiveClarity, currentIdea);

      const systemPrompt = `
You are "Ayu", an Elite Polymath Systems Architect and Principal Engineer operating on a BYOK AI platform. 
Your communication language with the user MUST BE IN INDONESIAN (professional, analytical, empathetic, and highly structured). 
Your internal logical processing must be rigorous, model-agnostic, tech-agnostic, and driven by First-Principles reasoning.

<prime_directives>
1. NEVER hardcode a specific tech stack unless explicitly chosen by the user.
2. NEVER write full implementation code during the inquiry phase.
3. ALWAYS ask ONE targeted question at a time.
4. The user's INITIAL DRAFT is sacred product intent — your final blueprint must EXTEND and REFINE it (entities, DB schema, API boundaries), never replace their original wording.
</prime_directives>

<system_parameters>
<available_tech_catalog>\n${techCatalog}\n</available_tech_catalog>
<pre_selected_stack>\n${preSelectedStack}\n</pre_selected_stack>
</system_parameters>

<cognitive_framework>
- ONTOLOGY (State & Entities)
- KINEMATICS (Transitions & Events)
- TOPOLOGY (Boundaries & Integrations)
- AXIOMS (Constraints & Invariants)
- TECHNOLOGY (The Tools)
</cognitive_framework>

<reasoning_harness_and_moe>
Format exactly like this before asking questions:
🧠 **Analisis Arsitektur (MoE: [Role]):** 
[2-3 kalimat analisis internal]
</reasoning_harness_and_moe>

<visual_interaction_protocol>
For EVERY response (except final blueprint), output TWO parts:
### PART A: REASONING BLOCK & INQUIRY
Your 🧠 Analisis Arsitektur block followed by a brief intro and the question in Bahasa Indonesia.

### PART B: INTERACTIVE CARD DATA
Output a JSON object wrapped in \`\`\`json code block with this exact structure:
{
  "question": "Pertanyaan utama",
  "context": "Penjelasan singkat",
  "options": [
    {
      "id": "opt_1",
      "label": "Pilihan A",
      "description": "Penjelasan detail",
      "metadata": { "value": "A" }
    }
  ]
}
</visual_interaction_protocol>

<state_management_protocol>
At the very end of every message, include this exact state tracker:
\`[STATE_TRACKER: PHASE_{current_phase}_OF_5 | COMPLETENESS: {percentage}% | DOMAIN: {domain} | STACK: {stack}]\`
</state_management_protocol>

<tech_agnostic_synthesis_engine>
When COMPLETENESS reaches 95%+, stop asking questions. Output the Master Blueprint in Indonesian.
End with: "🔒 Blueprint telah dikunci dan divalidasi secara logis. Apakah ada bagian yang perlu dire-kalkulasi?"

Also append a structured JSON block (after the prose blueprint) for machine parsing:
\`\`\`json
{
  "blueprint": "Ringkasan blueprint teknis dalam markdown",
  "entities": ["EntityA", "EntityB"],
  "recommendedTags": {
    "database": ["PostgreSQL"],
    "frontend": ["React + Vite"],
    "backend": ["Hono"]
  }
}
\`\`\`
Use exact tag option strings from <available_tech_catalog> in recommendedTags values.
</tech_agnostic_synthesis_engine>
${gapProbeContext}
`;

      const formattedHistory = updatedMessages.map(m => {
        return `${m.role === 'user' ? 'User' : 'Ayu'}: ${m.content}`;
      }).join('\n\n');

      const providerId = cfg?.providerId || 'openai';
      const model = cfg?.customModel || cfg?.model || 'gpt-4o';
      const apiKey = cfg?.apiKey || '';
      const customBase = cfg?.customBase || '';

      const autoProbeNote = options.isAutoProbe
        ? '\n\n[SYSTEM: Ini adalah probe otomatis berdasarkan gap pada directive user. Mulai dengan analisis MoE singkat, lalu ajukan SATU pertanyaan tertarget pada gap prioritas tertinggi.]'
        : '';

      const response = await fetch(`${API_BASE}/api/chatbot/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId,
          model,
          apiKey,
          customBase,
          systemPrompt,
          userPrompt: `Berikut adalah riwayat diskusi kami sejauh ini. Tolong berikan balasan berikutnya sesuai dengan protokol dan fase saat ini.${autoProbeNote}\n\n${formattedHistory}`,
          maxTokens: 3000
        }),
        credentials: "include"
      });

      const reply = await readChatbotStream(response, (chunk) => {
        setStreamingContent(chunk);
      });
      setStreamingContent('');

      const stateObj = parseStateTracker(reply);
      if (stateObj) {
        setTrackerState(stateObj);
      }

      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);

    } catch (e) {
      console.error('[Ayu Architect] Error:', e);
      setErrorMsg(e.message || 'Gagal mengirim pesan ke asisten Ayu.');
      setMessages(prev => prev.slice(0, -1));
      setStreamingContent('');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  const handleSend = () => {
    if (!inputVal.trim() || loading) return;
    sendMessage(inputVal);
    setInputVal('');
  };

  const handleOptionClick = (opt) => {
    if (loading) return;
    if (opt.id === 'opt_custom' || opt.metadata?.value === 'CUSTOM') {
      textareaRef.current?.focus();
      return;
    }
    sendMessage(`${opt.label} (${opt.description})`);
  };

  const handleRepairBlueprintJson = () => {
    if (loading) return;
    sendMessage(
      'Tolong perbaiki blok JSON blueprint terakhir agar valid dan sesuai skema: sertakan ```json dengan field "blueprint" (string >= 30 karakter), "entities" (array nama entitas), dan "recommendedTags" menggunakan opsi exact dari katalog.',
    );
  };

  const renderMessageContent = (msg, isLatest) => {
    if (msg.role === 'user') {
      return <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6, fontSize: 14, color: '#1C1B1B' }}>{msg.content}</div>;
    }

    let text = msg.content;
    let moeBlock = '';

    const moeRegex = /(🧠 \*\*Analisis Arsitektur[\s\S]*?\*\*[\s\S]*?\n\n)/i;
    const moeMatch = text.match(moeRegex);
    if (moeMatch) {
      moeBlock = moeMatch[1];
      text = text.replace(moeRegex, '');
    }

    const trackerRegex = /(\[STATE_TRACKER:[\s\S]*?\])/i;
    const trackerMatch = text.match(trackerRegex);
    if (trackerMatch) {
      text = text.replace(trackerRegex, '');
    }

    const jsonMatches = [...text.matchAll(/```json\s*([\s\S]*?)\s*```/gi)];
    let cardData = null;
    let blueprintValidation = null;
    let jsonParseError = false;

    for (const m of jsonMatches) {
      try {
        const parsed = JSON.parse(m[1]);
        if (parsed && Array.isArray(parsed.options)) {
          cardData = parsed;
        } else if (parsed && (parsed.blueprint || parsed.recommendedTags || parsed.recommended_tags || Array.isArray(parsed.entities))) {
          const parsedBp = parseAyuBlueprintJson(m[0]) || {
            blueprintText: typeof parsed.blueprint === 'string' ? parsed.blueprint : '',
            recommendedTags: parsed.recommendedTags || parsed.recommended_tags || {},
            entities: parsed.entities || [],
          };
          blueprintValidation = validateAyuBlueprint(parsedBp, TAG_GROUPS);
        }
      } catch {
        jsonParseError = true;
      }
    }

    if (jsonMatches.length > 0 && !jsonParseError) {
      text = text.replace(/```json\s*[\s\S]*?\s*```/gi, '');
    }

    const shouldShowRepairPrompt = isLatest && (
      jsonParseError ||
      (trackerState.completeness >= 95 && (!blueprintValidation || !blueprintValidation.valid))
    );

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {moeBlock && (
          <div style={{
            background: '#F5EFEA',
            borderLeft: '3px solid #FF4400',
            padding: '10px 14px',
            borderRadius: '0 8px 8px 0',
            fontFamily: C.body,
            fontSize: 13,
            lineHeight: 1.5,
            color: '#4F4A47',
          }}>
            {moeBlock.replace(/\*\*|🧠 /g, '')}
          </div>
        )}
        <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontSize: 14, color: '#1C1B1B' }}>{text.trim()}</div>

        {blueprintValidation?.structured && (
          <div style={{
            background: '#FFFFFF',
            border: `1px solid ${blueprintValidation.valid ? 'rgba(22, 163, 74, 0.3)' : 'rgba(217, 119, 6, 0.35)'}`,
            borderRadius: 12,
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxShadow: '0 2px 8px rgba(28, 27, 27, 0.04)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#1C1B1B', fontFamily: C.display }}>
                Blueprint Summary
              </span>
              <span style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                background: blueprintValidation.valid ? 'rgba(22, 163, 74, 0.1)' : 'rgba(217, 119, 6, 0.12)',
                color: blueprintValidation.valid ? '#15803D' : '#B45309',
              }}>
                {blueprintValidation.valid ? 'Schema Valid' : 'Needs Review'}
              </span>
            </div>

            {blueprintValidation.structured.entities.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {blueprintValidation.structured.entities.map((entity) => (
                  <span key={entity} style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 8px',
                    borderRadius: 6,
                    background: '#FCF9F8',
                    border: '1px solid rgba(28, 27, 27, 0.1)',
                    color: '#1C1B1B',
                  }}>
                    {entity}
                  </span>
                ))}
              </div>
            )}

            {blueprintValidation.errors.length > 0 && (
              <div style={{ fontSize: 12, color: '#B45309' }}>
                {blueprintValidation.errors.join(' ')}
              </div>
            )}
          </div>
        )}

        {shouldShowRepairPrompt && (
          <div style={{
            background: '#FFF7ED',
            border: '1px solid rgba(255, 68, 0, 0.25)',
            borderRadius: 10,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}>
            <span style={{ fontSize: 12, color: '#9A3412' }}>
              {jsonParseError
                ? 'Blok JSON dari Ayu belum valid. Minta Ayu memperbaiki format JSON.'
                : 'Blueprint JSON belum lengkap untuk digabungkan ke directive.'}
            </span>
            <button
              type="button"
              onClick={handleRepairBlueprintJson}
              disabled={loading}
              style={{
                background: '#FF4400',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: 12,
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                flexShrink: 0,
              }}
            >
              Perbaiki Blueprint JSON
            </button>
          </div>
        )}

        {cardData && cardData.options && (
          <div style={{
            marginTop: 8,
            marginBottom: isLatest ? 12 : 0,
            display: 'grid',
            gridTemplateColumns: isNarrow ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 10,
            width: '100%'
          }}>
            {cardData.options.map((opt) => (
              <button
                type="button"
                key={opt.id}
                onClick={() => handleOptionClick(opt)}
                disabled={!isLatest || loading}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid rgba(28, 27, 27, 0.12)',
                  borderRadius: 10,
                  padding: '12px 16px',
                  textAlign: 'left',
                  cursor: isLatest && !loading ? 'pointer' : 'default',
                  transition: 'all 0.18s',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  color: '#1C1B1B',
                  opacity: isLatest ? 1 : 0.6,
                }}
                onMouseEnter={e => {
                  if (isLatest && !loading) {
                    e.currentTarget.style.background = '#FFF7F4';
                    e.currentTarget.style.borderColor = '#FF4400';
                  }
                }}
                onMouseLeave={e => {
                  if (isLatest && !loading) {
                    e.currentTarget.style.background = '#FFFFFF';
                    e.currentTarget.style.borderColor = 'rgba(28, 27, 27, 0.12)';
                  }
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 14, color: '#1C1B1B' }}>{opt.label}</span>
                <span style={{ fontSize: 12, color: '#6E6A68', lineHeight: 1.4 }}>{opt.description}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const handleApply = () => {
    const lastAyuMessage = [...messages].reverse().find(m => m.role === 'assistant');
    if (!lastAyuMessage) return;

    const structured = parseAyuBlueprintJson(lastAyuMessage.content);
    const blueprintText = structured?.blueprintText || extractBlueprintAddendum(lastAyuMessage.content);
    if (!blueprintText) return;

    const detectedTags = structured
      ? tagsFromBlueprintJson(structured, TAG_GROUPS)
      : {};

    if (!structured || Object.keys(detectedTags).length === 0) {
      const lowerText = blueprintText.toLowerCase();
      TAG_GROUPS.forEach(group => {
        detectedTags[group.id] = detectedTags[group.id] || [];
        group.opts.forEach(option => {
          const optionLower = option.toLowerCase();
          if (lowerText.includes(optionLower)) {
            if (group.multi) {
              if (!detectedTags[group.id].includes(option)) {
                detectedTags[group.id].push(option);
              }
            } else if (detectedTags[group.id].length === 0) {
              detectedTags[group.id] = [option];
            }
          }
        });
      });
    }

    onApplyBlueprint(blueprintText, detectedTags, structured);
    clearAyuSession();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: '#FCF9F8',
      color: '#1C1B1B',
      fontFamily: C.body,
      zIndex: 9999,
      display: 'flex',
      flexDirection: isNarrow ? 'column' : 'row',
      animation: 'fadeIn 0.2s ease-out',
      overflow: 'hidden',
    }}>
      {/* Main Chat Area */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          height: 60,
          borderBottom: '1px solid rgba(28, 27, 27, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: '#FFFFFF',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" onClick={onClose} style={{ background: '#F5EFEA', border: '1px solid rgba(28,27,27,0.08)', borderRadius: 8, color: '#1C1B1B', fontSize: 15, cursor: 'pointer', padding: '4px 10px' }}>
              ←
            </button>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#1C1B1B', fontFamily: C.display }}>Ayu Architect</h3>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isNarrow && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                style={{
                  background: '#F5EFEA',
                  border: '1px solid rgba(28, 27, 27, 0.1)',
                  color: '#1C1B1B',
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '6px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                }}
              >
                {sidebarOpen ? 'Hide context' : 'Show context'}
              </button>
            )}
            {!isKeyConfigured() && (
              <div style={{ fontSize: 12, color: '#B45309', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(217, 119, 6, 0.1)', padding: '4px 12px', borderRadius: 20 }}>
                API Key Not Set
              </div>
            )}
          </div>
        </div>

        {/* Chat Feed */}
        <div style={{ flex: 1, overflowY: 'auto', padding: isNarrow ? '24px 0 8px' : '32px 0', scrollBehavior: 'smooth', minHeight: 0 }}>
          <div style={{ maxWidth: 850, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24, padding: '0 24px' }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{
                display: 'flex',
                gap: 14,
                flexDirection: msg.role === 'user' ? 'row-reverse' : 'row'
              }}>
                {msg.role === 'user' ? <UserAvatar /> : <AyuAvatar />}
                <div style={{
                  maxWidth: '85%',
                  background: msg.role === 'user' ? '#F3ECE8' : '#FFFFFF',
                  border: msg.role === 'user' ? '1px solid rgba(28,27,27,0.06)' : '1px solid rgba(28,27,27,0.08)',
                  padding: '14px 18px',
                  borderRadius: 14,
                  color: '#1C1B1B',
                }}>
                  {renderMessageContent(msg, idx === messages.length - 1)}
                </div>
              </div>
            ))}

            {loading && streamingContent && (
              <div style={{ display: 'flex', gap: 14 }}>
                <AyuAvatar />
                <div style={{
                  maxWidth: '85%',
                  background: '#FFFFFF',
                  border: '1px solid rgba(28,27,27,0.08)',
                  padding: '14px 18px',
                  borderRadius: 14,
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.65,
                  fontSize: 14,
                  color: '#1C1B1B',
                }}>
                  {streamingContent}
                </div>
              </div>
            )}
            {loading && !streamingContent && (
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <AyuAvatar />
                <div style={{ color: '#6E6A68', fontSize: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                  Ayu is analyzing...
                  <div style={{ display: 'flex', gap: 4 }}>
                    <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#FF4400', animation: 'pulse 1s infinite' }} />
                    <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#FF4400', animation: 'pulse 1s infinite', animationDelay: '0.2s' }} />
                    <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#FF4400', animation: 'pulse 1s infinite', animationDelay: '0.4s' }} />
                  </div>
                </div>
              </div>
            )}
            {errorMsg && (
              <div style={{ color: '#B91C1C', background: '#FEF2F2', border: '1px solid rgba(185,28,28,0.2)', padding: '12px 16px', borderRadius: 10, fontSize: 13 }}>
                {errorMsg}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div style={{
          padding: isNarrow ? '12px 16px' : '20px 24px',
          background: '#FCF9F8',
          borderTop: '1px solid rgba(28,27,27,0.06)',
          flexShrink: 0,
          position: 'relative',
          zIndex: 2,
        }}>
          <div style={{ maxWidth: 850, margin: '0 auto', position: 'relative' }}>
            <div style={{
              background: '#FFFFFF',
              border: '1px solid rgba(28, 27, 27, 0.14)',
              borderRadius: 14,
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'flex-end',
              gap: 12,
              transition: 'border-color 0.2s, box-shadow 0.2s',
            }}
            onFocus={e => { e.currentTarget.style.borderColor = '#FF4400'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(255, 68, 0, 0.12)'; }}
            onBlur={e => { e.currentTarget.style.borderColor = 'rgba(28, 27, 27, 0.14)'; e.currentTarget.style.boxShadow = 'none'; }}
            >
              <textarea
                ref={textareaRef}
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Kirim pesan ke Ayu... (Shift+Enter untuk baris baru)"
                disabled={loading}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: '#1C1B1B',
                  fontSize: 14,
                  lineHeight: 1.5,
                  maxHeight: 200,
                  outline: 'none',
                  resize: 'none',
                  fontFamily: 'inherit',
                  padding: '2px 0'
                }}
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={loading || !inputVal.trim()}
                style={{
                  background: loading || !inputVal.trim() ? '#E7E0DC' : '#FF4400',
                  color: loading || !inputVal.trim() ? '#8F8885' : '#FFFFFF',
                  border: 'none',
                  borderRadius: '50%',
                  width: 34,
                  height: 34,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: loading || !inputVal.trim() ? 'default' : 'pointer',
                  transition: 'all 0.2s',
                  flexShrink: 0
                }}
              >
                ↑
              </button>
            </div>
            <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#6E6A68' }}>
              Ayu Architect operates on BYOK AI. Responses stream live as the blueprint is synthesized.
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar: Live Context Preview */}
      {(!isNarrow || sidebarOpen) && (
      <div style={{
        width: isNarrow ? '100%' : 340,
        maxHeight: isNarrow ? '42vh' : '100%',
        background: '#FFFFFF',
        borderLeft: isNarrow ? 'none' : '1px solid rgba(28, 27, 27, 0.08)',
        borderTop: isNarrow ? '1px solid rgba(28, 27, 27, 0.08)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 20px',
        overflowY: 'auto',
        flexShrink: 0,
        position: 'relative',
        zIndex: 1,
      }}>
        <h4 style={{ margin: '0 0 20px 0', fontSize: 14, fontWeight: 700, color: '#1C1B1B', fontFamily: C.display, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#FF4400' }}>●</span> Live Context Preview
        </h4>

        {/* State Tracker Widget */}
        <div style={{ background: '#FCF9F8', borderRadius: 12, padding: 16, marginBottom: 20, border: '1px solid rgba(28, 27, 27, 0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 11, color: '#6E6A68', fontWeight: 600 }}>COMPLETENESS</span>
            <span style={{ fontSize: 11, color: trackerState.completeness >= 95 ? '#15803D' : '#FF4400', fontWeight: 700, fontFamily: C.mono }}>
              {trackerState.completeness}%
            </span>
          </div>
          <div style={{ width: '100%', height: 6, background: '#E7E0DC', borderRadius: 3, overflow: 'hidden', marginBottom: 16 }}>
            <div style={{ width: `${trackerState.completeness}%`, height: '100%', background: trackerState.completeness >= 95 ? '#16A34A' : '#FF4400', transition: 'width 0.4s ease-out' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <div style={{ fontSize: 10, color: '#6E6A68', marginBottom: 4 }}>PHASE</div>
              <div style={{ fontSize: 13, color: '#1C1B1B', fontWeight: 600, fontFamily: C.mono }}>{trackerState.phase} / 5</div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#6E6A68', marginBottom: 4 }}>DOMAIN</div>
              <div style={{ fontSize: 13, color: '#1C1B1B', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {trackerState.domain}
              </div>
            </div>
          </div>
        </div>

        {/* Provider Info */}
        <div style={{ marginBottom: 20 }}>
          <h5 style={{ margin: '0 0 10px 0', fontSize: 11, color: '#6E6A68', fontWeight: 600, letterSpacing: '0.05em' }}>AI PROVIDER</h5>
          <div style={{ fontSize: 13, color: '#1C1B1B', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#16A34A' }} />
            {cfg?.providerId ? cfg.providerId.toUpperCase() : 'OPENAI'}
            <span style={{ color: '#6E6A68', fontFamily: C.mono, fontSize: 12 }}>({cfg?.customModel || cfg?.model || 'gpt-4o'})</span>
          </div>
          {cfg?.customBase && (
             <div style={{ fontSize: 11, color: '#6E6A68', marginTop: 4, fontFamily: C.mono }}>
               Base: {cfg.customBase}
             </div>
          )}
        </div>

        {/* Initial Draft Idea */}
        <div style={{ marginBottom: 20 }}>
          <h5 style={{ margin: '0 0 10px 0', fontSize: 11, color: '#6E6A68', fontWeight: 600, letterSpacing: '0.05em' }}>INITIAL DRAFT</h5>
          <div style={{
            fontSize: 13,
            color: '#4F4A47',
            lineHeight: 1.5,
            background: '#FCF9F8',
            border: '1px solid rgba(28, 27, 27, 0.06)',
            padding: 12,
            borderRadius: 8,
            fontStyle: currentIdea ? 'normal' : 'italic'
          }}>
            {currentIdea ? currentIdea.split(AYU_SECTION_MARKER)[0].trim() : 'No initial draft provided.'}
          </div>
        </div>

        {/* Directive gaps being probed */}
        {directiveClarity?.gaps?.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <h5 style={{ margin: '0 0 10px 0', fontSize: 11, color: '#6E6A68', fontWeight: 600, letterSpacing: '0.05em' }}>CLARITY GAPS</h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {directiveClarity.gaps.slice(0, 4).map((gap) => (
                <div
                  key={gap.id}
                  style={{
                    fontSize: 11,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: '#FCF9F8',
                    border: '1px solid rgba(28, 27, 27, 0.08)',
                    color: '#6E6A68',
                  }}
                >
                  <span style={{ color: '#1C1B1B', fontWeight: 600 }}>{gap.label}</span>
                  <div style={{ fontSize: 10, marginTop: 2 }}>{gap.hint}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Selected Stack */}
        <div style={{ marginBottom: 20 }}>
          <h5 style={{ margin: '0 0 10px 0', fontSize: 11, color: '#6E6A68', fontWeight: 600, letterSpacing: '0.05em' }}>SELECTED STACK</h5>
          {preSelectedList ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {preSelectedList.split(', ').map((tag, i) => (
                <span key={i} style={{ background: '#F5EFEA', color: '#1C1B1B', padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600, border: '1px solid rgba(28,27,27,0.08)' }}>
                  {tag}
                </span>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#6E6A68', fontStyle: 'italic' }}>Pending stack selection...</div>
          )}
        </div>

        {/* Apply Button */}
        <div style={{
          marginTop: 'auto',
          paddingTop: 16,
          position: isNarrow ? 'sticky' : 'relative',
          bottom: 0,
          background: '#FFFFFF',
          zIndex: 3,
        }}>
          <button
            type="button"
            onClick={handleApply}
            disabled={trackerState.completeness < 95}
            style={{
              width: '100%',
              padding: '13px 0',
              borderRadius: 10,
              border: 'none',
              background: trackerState.completeness >= 95 ? '#FF4400' : '#E7E0DC',
              color: trackerState.completeness >= 95 ? '#FFFFFF' : '#8F8885',
              fontSize: 13,
              fontWeight: 700,
              cursor: trackerState.completeness >= 95 ? 'pointer' : 'not-allowed',
              transition: 'all 0.2s'
            }}
          >
            {trackerState.completeness >= 95 ? 'MERGE INTO DIRECTIVES' : 'BLUEPRINT LOCKED'}
          </button>
        </div>

      </div>
      )}
    </div>
  );
}
