/** Guided forge workflow — keeps beginners oriented without duplicate features. */
export const FORGE_WORKFLOW_STEPS = [
  {
    id: 'directives',
    label: 'Directives',
    hint: 'Describe what you are building in your own words.',
  },
  {
    id: 'ai-pick',
    label: 'AI Pick',
    hint: 'Review the suggested stack — customize if something feels off.',
  },
  {
    id: 'ayu',
    label: 'Ayu DB/API',
    hint: 'Shape database & API boundaries before UI work.',
    teamOnly: true,
  },
  {
    id: 'recheck',
    label: 'Re-check stack',
    hint: 'Re-run AI Pick after Ayu refines your directives.',
    teamOnly: true,
  },
  {
    id: 'generate',
    label: 'Generate',
    hint: 'Compile scaffolding files for your AI-driven IDE.',
  },
];

export const DIRECTIVE_PLACEHOLDER = `What are you building?
(e.g. A multi-tenant SaaS for freelancers to track invoices and clients)

Who is it for?
(e.g. Solo founders in Indonesia who want simple billing)

Core features (MVP):
• ...
• ...

Data & API notes (optional — Ayu Architect can expand this):
• Entities, auth, integrations...`;

export const DIRECTIVE_PROMPT_HINTS = [
  'Add target users',
  'List 3 MVP features',
  'Note auth needs',
  'Mention deployment target',
];
