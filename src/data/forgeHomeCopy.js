/** Home forge panel & tier messaging — aligned with landingCopy, tierFileGate, docs/agent/TIERS.md */

export const FORGE_HOME_COPY = {
  upgradeCta: 'Upgrade to Team',
  workflowSubtitle:
    '① Directives → ② AI Pick stack → ③ Ayu DB/API (Team) → ④ Re-check → ⑤ Generate context pack',
  freeStackHint:
    'Free: AI Pick stack preview + 5 preview files. Team unlocks tag pills, Golden Paths, Ayu Architect, and the full ~25–35 file pack with IR-consistent schema.',
  freePillsLocked:
    'Parameter configuration is locked on Free. Upgrade to Team to customize frameworks and stack tags.',
  goldenPathsLockedTitle: 'Golden Paths are a Team feature',
  goldenPathsLockedBody:
    'Upgrade to Team to apply pre-configured expert stack patterns.',
  ayuLockedAlert:
    'Ayu Architect is a Team feature. Upgrade for guided database & API blueprinting.',
  ayuProbeBadge: 'Gaps detected — auto-probes on open',
  ayuStepHint:
    'Tip: Open Ayu Architect in Configure Environment (Step 2) to probe DB/API gaps and merge a blueprint into your directives.',
  projectIrNote:
    'Team packs compile schema.md and prisma/schema.prisma from one Project IR — less drift between docs and scaffold.',
  freeGenerateSuffix: 'preview files',
  teamGenerateSuffix: 'files in full pack',
  compareTiersLink: 'Compare Free vs Team →',
  freeUpgradeBlurb:
    'Team unlocks IDE rules, build order, runnable boilerplate, Ayu Architect, MCP console, and ~25–35 files.',
  chatbotLockedTitle: 'AI Assistant is a Team feature',
  configureEnvSubtitle:
    'Validate stack, architect DB/API (Team), then generate scaffolding. Stack summary updates from your directives even on Free.',
  freeStackPreviewNote:
    'Stack below is inferred from your directives (heuristic preview). Team unlocks LLM AI Pick and manual tag pills.',
  contextMapFreeHint:
    'Preview queue updates from your directive text — 5 IDE-openable files on Free.',
  contextMapTeamHint:
    'Queue updates from AI Pick, tag pills, and Ayu — full pack with IR-consistent schema + Prisma.',
  chatbotLockedHint:
    'Upgrade to Team to unlock the context-aware chatbot panel, Hermes bridge, and MCP console.',
  learningCenterFreeEmpty:
    'Free tier uses heuristic stack from your directives — no tag pills yet. Write database, frontend, and API hints in Step 1, or upgrade to Team for LLM AI Pick and manual parameters.',
  learningCenterFreeCta: 'Upgrade to Team for parameter pills →',
};

export function tierLockedTooltip(feature = 'this feature') {
  return `${FORGE_HOME_COPY.upgradeCta} to unlock ${feature}`;
}
