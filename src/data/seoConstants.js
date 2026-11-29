/**
 * SEO, GEO & AEO (Answer Engine Optimization) — single source of truth.
 * Used by SeoHead, static public files, and server sitemap generation.
 */

const DEFAULT_SITE_URL = 'https://mantraroom.my.id';

export function getSiteUrl() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL) {
    return String(import.meta.env.VITE_SITE_URL).replace(/\/$/, '');
  }
  return DEFAULT_SITE_URL;
}

export const SEO_BRAND = {
  name: 'Mantra Forge',
  legalName: 'Mantra Inc.',
  tagline: 'Context Architect for AI & Vibecoding',
  email: 'support@mantraroom.my.id',
  locale: 'en_US',
  geoRegion: 'ID',
  geoPlacename: 'Indonesia',
  twitterHandle: '@MantraForge',
};

export const SEO_DEFAULT = {
  title: 'Mantra Forge — Context Architect for AI & Vibecoding',
  description:
    'Generate structured AI context packs (CLAUDE.md, .cursorrules, PRD, schema) from one description. BYOK — your API key stays in your browser. Works with Cursor, Claude Code, Windsurf & MCP.',
  keywords:
    'AI context engine, CLAUDE.md generator, cursorrules, MCP server, vibecoding, BYOK, Cursor, Claude Code, Windsurf, answer engine optimization, context drift',
  ogImagePath: '/og-image.png',
};

/** Per-view meta overrides (SPA — updated by SeoHead) */
export const SEO_VIEWS = {
  landing: SEO_DEFAULT,
  signin: {
    title: 'Sign In — Mantra Forge',
    description: 'Sign in to Mantra Forge. Generate AI context packs with your own API key.',
    robots: 'noindex, follow',
  },
  signup: {
    title: 'Create Account — Mantra Forge',
    description: 'Start free. Generate your first AI context pack in minutes — no credit card.',
    robots: 'noindex, follow',
  },
  'forgot-password': {
    title: 'Reset Password — Mantra Forge',
    description: 'Reset your Mantra Forge account password.',
    robots: 'noindex, nofollow',
  },
  workspace: {
    title: 'Workspace — Mantra Forge',
    description: 'Your Mantra Forge context generation workspace.',
    robots: 'noindex, nofollow',
  },
  docs: {
    title: 'Platform Docs — Mantra Forge',
    description: 'Mantra Forge documentation, wiki, and learning center.',
    robots: 'noindex, follow',
  },
};

export const SEO_FAQ = [
  {
    q: 'What is Mantra Forge?',
    a: 'Mantra Forge is an AI Context Architect that turns a plain-language project description into structured context packs — PRD, database schema, CLAUDE.md, .cursorrules, and agent runtimes — so your coding AI stays consistent every session.',
  },
  {
    q: 'How do I prevent AI context drift?',
    a: 'Load a Mantra-generated context pack at the start of each session. INDEX.md and layered rules tell Cursor, Claude Code, or Windsurf your stack, constraints, and build order so the model does not re-invent architecture.',
  },
  {
    q: 'Does Mantra Forge store my API key?',
    a: 'No. Mantra Forge uses BYOK (Bring Your Own Key). Keys live in your browser local storage and are sent directly to OpenAI, Anthropic, Gemini, or OpenRouter — never stored on Mantra servers.',
  },
  {
    q: 'How much does Mantra Forge cost?',
    a: 'Free tier includes 5 preview files per generation. Team is $8.80/month for the full ~30-file context pack, MCP console, tag pills, and cloud history. You still pay your AI provider directly for tokens.',
  },
  {
    q: 'Which AI coding tools does Mantra Forge support?',
    a: 'Mantra Forge outputs files for Cursor (.cursorrules), Claude Code (CLAUDE.md), Windsurf, Cline, OpenCode (AGENTS.md), and MCP-compatible agents. Any tool that reads markdown context files works.',
  },
  {
    q: 'What is vibecoding?',
    a: 'Vibecoding is rapid AI-assisted development where you describe intent and iterate with an agent. Mantra Forge makes vibecoding reliable by generating the context layer that stops your agent from guessing stack and rules each session.',
  },
];

export const SEO_OFFERS = [
  { name: 'Free Foundation', price: '0', description: '5 preview files per generation' },
  { name: 'Mantra Team', price: '8.80', description: 'Full context pack, MCP, unlimited generations' },
];

export const SEO_PUBLIC_PATHS = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/legal/', changefreq: 'monthly', priority: '0.5' },
  { path: '/llms.txt', changefreq: 'monthly', priority: '0.8' },
  { path: '/ai.txt', changefreq: 'monthly', priority: '0.7' },
];

export const SEO_FOOTER_LINKS = [
  { label: 'Privacy & Terms', href: '/legal/' },
  { label: 'llms.txt', href: '/llms.txt' },
  { label: 'For AI agents', href: '/ai.txt' },
];
