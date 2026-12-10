/**
 * SEO, GEO & AEO — single source of truth.
 */

const DEFAULT_SITE_URL = 'https://mantraroom.my.id';

export function getSiteUrl(): string {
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
    'Generate structured AI context packs (SPEC.md, DESIGN.md, HANDOFF.md, CLAUDE.md, AGENTS.md, Drizzle schema, OpenAPI 3.1) from one description. Instant Demo or BYOK — your API key stays in your browser.',
  keywords:
    'AI context engine, CLAUDE.md generator, AGENTS.md, SPEC.md, DESIGN.md, MCP server, vibecoding, BYOK, Cursor, Claude Code, TanStack Start, Drizzle ORM, oRPC',
  ogImagePath: '/og-image.png',
};

export const SEO_VIEWS = {
  landing: SEO_DEFAULT,
  signin: {
    title: 'Sign In — Mantra Forge',
    description:
      'Sign in to Mantra Forge. Save cloud context packs, unlock hosted previews, or bring your own API key.',
    robots: 'noindex, follow',
  },
  signup: {
    title: 'Create Account — Mantra Forge',
    description: 'Start free. Try Instant Demo or generate your first AI context pack with BYOK.',
    robots: 'noindex, follow',
  },
  'forgot-password': {
    title: 'Reset Password — Mantra Forge',
    description: 'Reset your Mantra Forge account password.',
    robots: 'noindex, nofollow',
  },
  workspace: {
    title: 'Studio V3 — Mantra Forge',
    description: '5-stage AI Context Architect & Preview Sandbox.',
    robots: 'noindex, nofollow',
  },
  docs: {
    title: 'Platform Docs — Mantra Forge',
    description: 'Mantra Forge documentation, wiki, and engineering runbooks.',
    robots: 'noindex, follow',
  },
};

export const SEO_FAQ = [
  {
    q: 'What is Mantra Forge?',
    a: 'Mantra Forge is an AI Context Architect that turns a plain-language project description into structured cross-builder context packs — SPEC.md, DESIGN.md, HANDOFF.md, Drizzle ORM schemas, OpenAPI 3.1 contracts, IDE rules, and sandboxed previews.',
  },
  {
    q: 'Can I test Mantra Forge without entering an API key?',
    a: 'Yes. Instant Demo Mode synthesizes complete interactive specifications, architecture graphs, code packs, and 24-hour sandboxed previews for any prompt without an API key.',
  },
  {
    q: 'Does Mantra Forge store my API key?',
    a: 'No. Mantra Forge uses BYOK. Keys live in your browser local storage and are sent directly to your chosen provider — never stored on Mantra servers.',
  },
  {
    q: 'How much does Mantra Forge cost?',
    a: 'Free tier and Instant Demo are $0. Team is $8.80/month for the full context pack, cloud sync, hosted preview publishing, and MCP server access.',
  },
  {
    q: 'Which AI coding tools does Mantra Forge support?',
    a: 'Mantra Forge emits standard files for Claude Code, Cursor, Windsurf, Cline, Google AI Studio, Stitch, Lovable, v0, OpenCode, and MCP-compatible agents.',
  },
];

export const SEO_OFFERS = [
  {
    name: 'Free Foundation',
    price: '0',
    description: 'Instant Demo + 5 preview files per generation',
  },
  {
    name: 'Mantra Team',
    price: '8.80',
    description: 'Full context pack, cloud sync, 24h previews & MCP',
  },
];

export const SEO_PUBLIC_PATHS = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/studio', changefreq: 'weekly', priority: '0.9' },
  { path: '/docs', changefreq: 'weekly', priority: '0.8' },
  { path: '/legal/', changefreq: 'monthly', priority: '0.5' },
  { path: '/llms.txt', changefreq: 'monthly', priority: '0.8' },
  { path: '/ai.txt', changefreq: 'monthly', priority: '0.7' },
];

export const SEO_FOOTER_LINKS = [
  { label: 'Privacy & Terms', href: '/legal/' },
  { label: 'llms.txt', href: '/llms.txt' },
  { label: 'For AI agents', href: '/ai.txt' },
];
