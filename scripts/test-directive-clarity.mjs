import {
  DIRECTIVE_EXPANSION_MODES,
  analyzeDirectiveClarity,
  buildDirectiveExpansion,
  buildAyuGapProbeContext,
  getClarityNudgeMessage,
  CLARITY_GAP_IDS,
} from '../src/lib/directiveClarity.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const vague = analyzeDirectiveClarity('A simple todo application for personal use');
assert(vague.level === 'vague' || vague.level === 'partial', `short idea should not be clear, got ${vague.level}`);
assert(vague.gaps.length > 0, 'should have gaps');
assert(vague.checks.length > 0, 'should expose checklist checks');
assert(vague.shouldNudgeUser, 'should nudge user');

const detailed = analyzeDirectiveClarity(`
Multi-tenant SaaS for freelancers in Indonesia.
Users sign in with email and OAuth.
MVP features:
• Invoice tracking
• Client CRM
• Payment via Stripe webhook
Entities: Workspace, Invoice, Client, User
Deploy on Render with Docker.
`);

assert(detailed.score >= 50, `detailed idea score should be higher, got ${detailed.score}`);
assert(!detailed.gaps.some((g) => g.id === CLARITY_GAP_IDS.MVP_FEATURES), 'MVP features should be covered');
assert(detailed.checks.some((g) => g.id === CLARITY_GAP_IDS.MVP_FEATURES && g.satisfied), 'MVP checklist should be satisfied');

const probeCtx = buildAyuGapProbeContext(vague, 'A simple todo application for personal use');
assert(probeCtx.includes('<directive_clarity_probe>'), 'probe context should include tag');
assert(probeCtx.includes('Clarity score'), 'probe context should include score');

assert(DIRECTIVE_EXPANSION_MODES.length >= 4, 'expected out-of-box directive expansion modes');
const expansion = buildDirectiveExpansion('ai_native');
assert(expansion.includes('AI-native'), 'AI-native expansion should include heading');
assert(expansion.includes('Human-in-the-loop'), 'AI-native expansion should include review prompts');

const nudge = getClarityNudgeMessage(vague);
assert(typeof nudge === 'string' && nudge.length > 0, 'nudge message expected');

console.log('directiveClarity tests passed');
