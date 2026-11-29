/**
 * Explicit onboarding / handover questions — never infer answers from heuristics alone.
 * UI must record user responses verbatim via UserIntentProfile or HandoverSession.
 */

export const INTENT_PERSONAS = [
  {
    id: 'creator',
    label: 'I have an idea',
    description: 'Describe a product; I will share the pack with a developer or agent.',
  },
  {
    id: 'developer',
    label: 'I build with agents',
    description: 'I use Cursor / Claude Code and want aligned context packs.',
  },
  {
    id: 'handover_leaver',
    label: 'I am handing off my work',
    description: 'Leaving a role — capture what I know before I go.',
  },
  {
    id: 'handover_receiver',
    label: 'I am receiving a handoff',
    description: 'Taking over from someone — verify docs against existing code.',
  },
];

/** Shared questions asked after persona selection (all personas). */
export const ONBOARDING_CORE_QUESTIONS = [
  {
    id: 'primary_goal',
    label: 'What is your primary goal right now?',
    placeholder: 'e.g. Ship MVP in 6 weeks, document legacy API, onboard new hire…',
    required: true,
  },
  {
    id: 'success_criteria',
    label: 'How will you know this succeeded?',
    placeholder: 'e.g. Veteran dev can deploy without asking me; agent generates correct schema…',
    required: true,
  },
  {
    id: 'constraints',
    label: 'Any hard constraints we must respect?',
    placeholder: 'e.g. Must use existing Postgres, no new vendors, Indonesia billing only…',
    required: false,
  },
];

/** Extra questions for handover leaver — do not assume tribal knowledge. */
export const HANDOVER_LEAVER_QUESTIONS = [
  {
    id: 'systems_owned',
    label: 'Which systems, repos, or services do you own?',
    placeholder: 'List each with URL or path (e.g. api-billing, cron-reports, admin dashboard)',
    required: true,
  },
  {
    id: 'in_progress',
    label: 'What is in progress that must not be lost?',
    placeholder: 'Open PRs, half-done features, blocked tickets…',
    required: true,
  },
  {
    id: 'runbooks',
    label: 'How do you deploy, debug, and on-call?',
    placeholder: 'Commands, dashboards, who to ping, known failure modes…',
    required: true,
  },
  {
    id: 'tribal_knowledge',
    label: 'What would a newcomer get wrong without your help?',
    placeholder: 'Undocumented quirks, "always do X before Y", customer-specific hacks…',
    required: true,
  },
  {
    id: 'contacts',
    label: 'Who should the veteran contact for what?',
    placeholder: 'Stakeholders, vendors, internal experts…',
    required: false,
  },
];

/** Extra questions for handover receiver — verify, do not guess. */
export const HANDOVER_RECEIVER_QUESTIONS = [
  {
    id: 'received_artifacts',
    label: 'What have you received so far?',
    placeholder: 'Docs, repo access, Loom videos, Slack threads…',
    required: true,
  },
  {
    id: 'code_locations',
    label: 'Where is the minimal code you can access today?',
    placeholder: 'Repo paths, key files, or paste snippets in the handover panel',
    required: true,
  },
  {
    id: 'blockers',
    label: 'What is blocking you from continuing work?',
    placeholder: 'Missing credentials, unclear ownership, failing tests…',
    required: false,
  },
  {
    id: 'verify_focus',
    label: 'What must be verified first?',
    placeholder: 'e.g. Auth flow, billing webhooks, nightly cron, customer X integration',
    required: true,
  },
];

export const HANDOVER_AGENT_CHECKPOINT_QUESTIONS = [
  {
    id: 'current_phase',
    label: 'Current Build Phase',
    placeholder: 'e.g. 00-bootstrap | 01-database | 02-backend | 03-frontend',
    required: true,
  },
  {
    id: 'completed_tasks',
    label: 'Completed Tasks & Modified Files',
    placeholder: 'e.g. Created prisma/schema.prisma, added server/routes/invoice.ts',
    required: true,
  },
  {
    id: 'active_blockers',
    label: 'Active Blockers / Test Failures',
    placeholder: 'e.g. Vitest smoke test failing on port 3000, need Better-Auth secret setup',
    required: false,
  },
  {
    id: 'next_agent_prompt',
    label: 'Exact Prompt for Incoming Agent',
    placeholder: 'e.g. Read .agent/build-order/02-backend.md and implement POST /api/invoices handler with workspaceId filter.',
    required: true,
  },
];

export function questionsForPersona(personaId) {
  const core = [...ONBOARDING_CORE_QUESTIONS];
  if (personaId === 'handover_leaver') {
    return [...core, ...HANDOVER_LEAVER_QUESTIONS];
  }
  if (personaId === 'handover_receiver') {
    return [...core, ...HANDOVER_RECEIVER_QUESTIONS];
  }
  return core;
}
