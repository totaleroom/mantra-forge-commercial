const AYU_SECTION_MARKER = '\n\n---\n## Architecture Blueprint (Ayu Architect)\n';

function hasAyuSection(idea = '') {
  return String(idea).includes(AYU_SECTION_MARKER.trim());
}

/** Gap categories Ayu Architect can actively probe. */
export const CLARITY_GAP_IDS = {
  TARGET_USERS: 'target_users',
  MVP_FEATURES: 'mvp_features',
  AUTH_MODEL: 'auth_model',
  DATA_ENTITIES: 'data_entities',
  INTEGRATIONS: 'integrations',
  DEPLOYMENT: 'deployment',
  SCOPE_BOUNDARY: 'scope_boundary',
  AYU_BLUEPRINT: 'ayu_blueprint',
};

const GAP_DEFINITIONS = [
  {
    id: CLARITY_GAP_IDS.TARGET_USERS,
    label: 'Target users',
    hint: 'Who is this for? (e.g. solo founders, enterprise teams)',
    priority: 1,
    test: (text) =>
      /\b(user|users|customer|client|founder|team|developer|enterprise|b2b|b2c|audience|persona|for\s+\w+\s+who)\b/i.test(text),
  },
  {
    id: CLARITY_GAP_IDS.MVP_FEATURES,
    label: 'MVP features',
    hint: 'List 2–3 core features you need in v1',
    priority: 1,
    test: (text) => {
      const bullets = (text.match(/^[\s]*[•\-\*]\s+/gm) || []).length;
      const numbered = (text.match(/^[\s]*\d+[\.\)]\s+/gm) || []).length;
      const featureWords = (text.match(/\b(feature|module|dashboard|crud|workflow|notification|payment|billing|search|chat|upload)\b/gi) || []).length;
      return bullets >= 2 || numbered >= 2 || featureWords >= 3;
    },
  },
  {
    id: CLARITY_GAP_IDS.AUTH_MODEL,
    label: 'Authentication',
    hint: 'How do users sign in? (email, OAuth, SSO, API keys)',
    priority: 2,
    test: (text) =>
      /\b(auth|login|sign[\s-]?in|oauth|sso|password|jwt|session|rbac|role|permission|multi[\s-]?tenant)\b/i.test(text),
  },
  {
    id: CLARITY_GAP_IDS.DATA_ENTITIES,
    label: 'Data entities',
    hint: 'Key nouns in your domain (e.g. Invoice, Client, Workspace)',
    priority: 2,
    test: (text) => {
      const entityHints = (text.match(/\b(entity|entities|schema|table|model|database|record|workspace|tenant)\b/gi) || []).length;
      const capitalizedNouns = (text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g) || []).length;
      return entityHints >= 1 || capitalizedNouns >= 3;
    },
  },
  {
    id: CLARITY_GAP_IDS.INTEGRATIONS,
    label: 'External integrations',
    hint: 'Third-party APIs, webhooks, or services you must connect to',
    priority: 3,
    test: (text) =>
      /\b(api|webhook|integration|stripe|polar|whatsapp|slack|email|sms|payment|oauth provider|third[\s-]?party)\b/i.test(text),
  },
  {
    id: CLARITY_GAP_IDS.DEPLOYMENT,
    label: 'Deployment target',
    hint: 'Where will this run? (VPS, Vercel, Docker, on-prem)',
    priority: 3,
    test: (text) =>
      /\b(deploy|hosting|vercel|render|docker|vps|cloudflare|aws|gcp|azure|on[\s-]?prem|self[\s-]?host)\b/i.test(text),
  },
  {
    id: CLARITY_GAP_IDS.SCOPE_BOUNDARY,
    label: 'Scope clarity',
    hint: 'Enough detail to distinguish MVP from nice-to-have',
    priority: 2,
    test: (text) => text.trim().length >= 120,
  },
  {
    id: CLARITY_GAP_IDS.AYU_BLUEPRINT,
    label: 'DB/API blueprint',
    hint: 'Run Ayu Architect to shape database & API boundaries',
    priority: 2,
    test: (_text, ctx) => ctx.hasAyuSection === true,
  },
];

export const DIRECTIVE_EXPANSION_MODES = [
  {
    id: 'lean_mvp',
    label: 'Lean MVP',
    description: 'Fastest buildable v1 with tight scope and clear acceptance criteria.',
    lines: [
      'MVP mode: Lean MVP',
      'Must-have v1 features:',
      '-',
      'Explicitly out of scope for v1:',
      '-',
      'Success criteria:',
      '-',
    ],
  },
  {
    id: 'enterprise_saas',
    label: 'Enterprise SaaS',
    description: 'Adds tenant boundaries, roles, auditability, and operational constraints.',
    lines: [
      'MVP mode: Enterprise SaaS',
      'Tenant model:',
      '- Workspace or organization scoped data',
      'Roles and permissions:',
      '-',
      'Audit/compliance needs:',
      '-',
    ],
  },
  {
    id: 'ai_native',
    label: 'AI-native',
    description: 'Frames the idea around agent workflows, human review, and model boundaries.',
    lines: [
      'MVP mode: AI-native product',
      'AI jobs the system should perform:',
      '-',
      'Human-in-the-loop review points:',
      '-',
      'Model safety and fallback rules:',
      '-',
    ],
  },
  {
    id: 'marketplace',
    label: 'Marketplace',
    description: 'Clarifies supply, demand, transactions, trust, and dispute flows.',
    lines: [
      'MVP mode: Marketplace',
      'Supply side users:',
      '-',
      'Demand side users:',
      '-',
      'Transaction or matching flow:',
      '-',
      'Trust, verification, or dispute needs:',
      '-',
    ],
  },
];

/**
 * Analyze project directives for gaps that block autonomous AI development.
 * @param {string} idea - Raw directive text
 * @param {{ hasAyuSection?: boolean, minLength?: number }} [options]
 */
export function analyzeDirectiveClarity(idea = '', options = {}) {
  const text = String(idea || '').trim();
  const baseText = text.split('---')[0].trim();
  const hasAyu = options.hasAyuSection ?? hasAyuSection(text);
  const minLength = options.minLength ?? 15;

  if (baseText.length < minLength) {
    const checks = GAP_DEFINITIONS.map((g) => ({
      id: g.id,
      label: g.label,
      hint: g.hint,
      priority: g.priority,
      satisfied: false,
    }));

    return {
      score: 0,
      level: 'empty',
      checks,
      gaps: GAP_DEFINITIONS.map((g) => ({
        id: g.id,
        label: g.label,
        hint: g.hint,
        priority: g.priority,
      })),
      shouldProbeAyu: false,
      shouldNudgeUser: false,
      probePriority: null,
      summary: 'Add a short description of what you are building.',
    };
  }

  const ctx = { hasAyuSection: hasAyu };
  const gaps = [];
  const checks = [];
  let covered = 0;

  for (const def of GAP_DEFINITIONS) {
    const satisfied = def.test(baseText, ctx);
    checks.push({
      id: def.id,
      label: def.label,
      hint: def.hint,
      priority: def.priority,
      satisfied,
    });
    if (satisfied) {
      covered += 1;
    } else {
      gaps.push({
        id: def.id,
        label: def.label,
        hint: def.hint,
        priority: def.priority,
      });
    }
  }

  const total = GAP_DEFINITIONS.length;
  const score = Math.round((covered / total) * 100);
  const level = score >= 80 ? 'clear' : score >= 50 ? 'partial' : 'vague';

  gaps.sort((a, b) => a.priority - b.priority);
  const probePriority = gaps[0] || null;

  const missingHighPriority = gaps.filter((g) => g.priority <= 2);
  const shouldNudgeUser = level !== 'clear' && baseText.length >= minLength;
  const shouldProbeAyu =
    shouldNudgeUser &&
    missingHighPriority.some((g) => g.id !== CLARITY_GAP_IDS.AYU_BLUEPRINT);

  const summary =
    level === 'clear'
      ? 'Directives are detailed enough for autonomous context generation.'
      : level === 'partial'
        ? `Add clarity on: ${missingHighPriority.slice(0, 2).map((g) => g.label.toLowerCase()).join(', ')}.`
        : 'Your idea needs more structure before AI agents can build autonomously.';

  return {
    score,
    level,
    checks,
    gaps,
    shouldProbeAyu,
    shouldNudgeUser,
    probePriority,
    summary,
  };
}

export function buildDirectiveExpansion(modeId) {
  const mode = DIRECTIVE_EXPANSION_MODES.find((item) => item.id === modeId);
  if (!mode) return '';
  return [
    '',
    '---',
    `## ${mode.label} Expansion`,
    ...mode.lines,
  ].join('\n');
}

/** Build Ayu system-prompt injection for gap-directed probing. */
export function buildAyuGapProbeContext(clarity, idea = '') {
  if (!clarity?.gaps?.length) return '';

  const topGaps = clarity.gaps
    .filter((g) => g.id !== CLARITY_GAP_IDS.AYU_BLUEPRINT)
    .slice(0, 4);

  const gapList = topGaps
    .map((g, i) => `${i + 1}. ${g.label}: ${g.hint}`)
    .join('\n');

  return `
<directive_clarity_probe>
Clarity score: ${clarity.score}% (${clarity.level})
The user's INITIAL DRAFT may be incomplete. Your FIRST response must acknowledge their draft, then probe the highest-priority gap below with ONE targeted question and interactive options.

Priority gaps to resolve:
${gapList}

Draft excerpt:
"""
${String(idea).split('---')[0].trim().slice(0, 500)}
"""

Probe protocol:
- Start at PHASE_1 if completeness < 30%, otherwise resume from inferred phase.
- Do NOT ask about gaps already clearly answered in the draft.
- After each answer, update STATE_TRACKER completeness by +15–20% per resolved gap.
</directive_clarity_probe>`;
}

/** User-facing nudge copy for the forge UI. */
export function getClarityNudgeMessage(clarity) {
  if (!clarity?.shouldNudgeUser) return null;
  if (clarity.level === 'vague') {
    return `Your directives are ${clarity.score}% complete. Ayu can probe missing details (${clarity.gaps.slice(0, 2).map((g) => g.label).join(', ')}) so generated files stay coherent.`;
  }
  if (clarity.probePriority?.id === CLARITY_GAP_IDS.AYU_BLUEPRINT) {
    return 'Directives look solid. Open Ayu Architect to lock DB & API boundaries before generating.';
  }
  return clarity.summary;
}
