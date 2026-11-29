/** Fallback explanations when a pill label is not in TECH_DATABASE. */
export const PARAMETER_OPTION_GUIDE = {
  'Let AI Decide': {
    title: 'Defer to AI Pick',
    body: 'Mantra Forge will infer a sensible default for this category from your directives and AI Pick recommendations. Re-run AI Pick after changing your project description.',
  },
  Cursor: {
    title: 'Cursor IDE',
    body: 'Generates .cursorrules and .cursor/rules/ context tuned for Cursor Composer and Agent mode. Best when you want inline refactors and multi-file edits.',
  },
  Windsurf: {
    title: 'Windsurf IDE',
    body: 'Adds .windsurf/rules/ workflow files so Cascade understands your stack boundaries and coding standards.',
  },
  'Claude Code': {
    title: 'Claude Code',
    body: 'Prioritizes CLAUDE.md, hook files, and agent handoff docs formatted for Anthropic\'s CLI coding agent.',
  },
  Cline: {
    title: 'Cline',
    body: 'Emits .clinerules and MCP-oriented instructions for VS Code + Cline autonomous loops.',
  },
  'GitHub Copilot': {
    title: 'GitHub Copilot',
    body: 'Shapes copilot-instructions.md and repository-level guidance Copilot reads before suggesting code.',
  },
  'Gemini / Jules': {
    title: 'Gemini / Jules',
    body: 'Targets GEMINI.md and Google Jules agent conventions for multi-step implementation plans.',
  },
  'All IDEs': {
    title: 'All IDEs',
    body: 'Generates the full cross-ecosystem pack: Cursor, Windsurf, Claude, Cline, Copilot, and OpenCode files together.',
  },
  Render: {
    title: 'Render deployment',
    body: 'Adds Render-specific env, health-check, and Dockerfile hints in infra docs. Bind to 0.0.0.0:$PORT and plan for ephemeral filesystem on free tiers.',
  },
  'Docker / Container': {
    title: 'Container deployment',
    body: 'Includes Dockerfile, compose snippets, and CI steps for portable builds — works on Render, VPS, or local Coolify.',
  },
  'Netlify': {
    title: 'Netlify',
    body: 'Configures static/SSR deploy notes and serverless function boundaries for Netlify\'s build pipeline.',
  },
  'Single Agent': {
    title: 'Single agent architecture',
    body: 'One autonomous loop with tools and memory — simpler to debug, ideal for personal scripts and focused bots.',
  },
  'Multi-Agent Swarm': {
    title: 'Multi-agent swarm',
    body: 'Orchestrates specialist agents with handoff protocols. Context pack includes role boundaries and delegation rules.',
  },
  'Orchestrator-Worker': {
    title: 'Orchestrator–worker pattern',
    body: 'A planner agent delegates subtasks to workers. Generated docs define task queues, retries, and shared memory contracts.',
  },
  'Autonomous Script': {
    title: 'Autonomous script',
    body: 'Lightweight CLI or cron-style agent with minimal UI — optimized for batch jobs and one-shot automation.',
  },
  'Discord/Slack Bot': {
    title: 'Chat platform bot',
    body: 'Includes webhook routing, rate limits, and session-per-channel patterns for Discord or Slack integrations.',
  },
  'Local Terminal': {
    title: 'Local terminal runtime',
    body: 'Runs on your machine with file-system tools — no cloud deploy required. Great for prototyping agent behavior.',
  },
  'Web Browsing (Puppeteer)': {
    title: 'Web browsing tools',
    body: 'Adds browser automation guardrails: sandboxing, captcha fallbacks, and respectful scraping policies in agent rules.',
  },
  'File System Access': {
    title: 'File system tools',
    body: 'Defines safe read/write roots and ignore patterns so agents do not touch secrets or build artifacts.',
  },
  'Terminal/CLI Execution': {
    title: 'Shell execution',
    body: 'Documents allowed commands, working directories, and confirmation gates before destructive shell operations.',
  },
  'REST API Fetch': {
    title: 'HTTP tool calling',
    body: 'Standardizes API client patterns, auth header injection, and retry policies for agent HTTP tools.',
  },
  'No Memory': {
    title: 'Stateless agent',
    body: 'Each run starts fresh — lowest complexity, but no conversation or embedding recall between sessions.',
  },
  'Local File/JSON': {
    title: 'File-based memory',
    body: 'Persists agent state to JSON or markdown on disk. Simple and portable for solo developers.',
  },
  Ollama: {
    title: 'Ollama (local models)',
    body: 'Runs inference locally for privacy and zero API cost. Context pack notes GPU/RAM needs and model pull steps.',
  },
};

export function getParameterOptionGuide(label) {
  return PARAMETER_OPTION_GUIDE[label] || null;
}
