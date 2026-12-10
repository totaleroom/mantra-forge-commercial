/** Sidebar navigation groups — documentation structure per section. */

export interface DocNavItem {
  slug: string;
  title: string;
  category?: string;
}

export interface DocNavGroup {
  label: string;
  items: DocNavItem[];
}

export const WIKI_NAV_GROUPS: DocNavGroup[] = [
  {
    label: 'Getting Started',
    items: [
      { slug: 'wiki-introduction', title: 'Introduction' },
      { slug: 'wiki-quick-start', title: 'Quick Start' },
    ],
  },
  {
    label: 'Core Concepts',
    items: [
      { slug: 'wiki-problems-we-solve', title: 'Problems We Solve' },
      { slug: 'wiki-core-features', title: 'Core Features' },
      { slug: 'wiki-generation-engine', title: 'Generation Engine' },
      { slug: 'wiki-parameters-scaffolding', title: 'Parameters & Scaffolding' },
      { slug: 'wiki-quality-gates', title: 'Quality Gates' },
      { slug: 'wiki-about-mantra-forge', title: 'Architecture & Philosophy' },
    ],
  },
  {
    label: 'Integrations',
    items: [
      { slug: 'wiki-ide-integrations', title: 'IDE & Agent Ecosystem' },
      { slug: 'wiki-billing-mcp-api', title: 'Billing, MCP & API' },
    ],
  },
  {
    label: 'For Teams',
    items: [
      { slug: 'team-tier-overview', title: 'Team Tier Overview', category: 'operations' },
      { slug: 'mcp-console-operations', title: 'MCP Console', category: 'operations' },
      { slug: 'pack-generation-pipeline', title: 'Generation Pipeline', category: 'operations' },
    ],
  },
];

export const OPERATIONS_NAV_GROUPS: DocNavGroup[] = [
  {
    label: 'Runbooks',
    items: [
      { slug: 'team-tier-overview', title: 'Team Tier Overview' },
      { slug: 'mcp-console-operations', title: 'MCP Console' },
      { slug: 'pack-generation-pipeline', title: 'Pack Pipeline' },
      { slug: 'superadmin-cockpit', title: 'Superadmin Cockpit' },
    ],
  },
];

export const LEARNING_NAV_GROUPS: DocNavGroup[] = [
  {
    label: 'Overview',
    items: [{ slug: 'learning-center-overview', title: 'Learning Center' }],
  },
  {
    label: 'Parameters',
    items: [
      { slug: 'param-target-ide-cursor', title: 'Cursor IDE' },
      { slug: 'param-target-ide-claude', title: 'Claude Code' },
      { slug: 'param-database-postgresql', title: 'PostgreSQL' },
      { slug: 'param-deployment-render', title: 'VPS & Containers' },
    ],
  },
];

export function getNavGroupsForSection(section: string): DocNavGroup[] {
  switch (section) {
    case 'wiki':
      return WIKI_NAV_GROUPS;
    case 'operations':
      return OPERATIONS_NAV_GROUPS;
    case 'learning-center':
      return LEARNING_NAV_GROUPS;
    default:
      return [];
  }
}

export const WIKI_INTRO_SLUG = 'wiki-introduction';
