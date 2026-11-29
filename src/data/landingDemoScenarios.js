// src/data/landingDemoScenarios.js
// Landing hero demo scenarios — extracted from LandingHeroDemo per .cursorrules
// (no large static arrays/objects in JSX view files). Consumed by the hero
// animated preview on the marketing landing page.

import { C } from './configConstants';

export const LANDING_DEMO_SCENARIOS = [
  {
    tag: '🏗️ App',
    color: C.orange,
    idea: 'A SaaS for freelancers to track time, invoice clients, and share a client portal',
    pills: ['SaaS', 'React + Vite', 'PostgreSQL', 'Better Auth', 'Cursor'],
    files: [
      { name: '.agent/INDEX.md', type: 'manifest' },
      { name: '.agent/product/PRD.md', type: 'product' },
      { name: '.agent/data/schema.md', type: 'schema' },
      { name: 'package.json', type: 'scaffold' },
      { name: 'prisma/schema.prisma', type: 'scaffold' },
      { name: '.cursor/rules/mantra-project.mdc', type: 'ide' },
      { name: 'AGENTS.md', type: 'ide' },
      { name: '.github/workflows/ci.yml', type: 'ci' },
    ],
  },
  {
    tag: '🧠 Agent',
    color: C.vPurple,
    idea: 'WhatsApp CS bot for 3 stores with customer memory and escalation to humans',
    pills: ['AI-Native (Web4)', 'PostgreSQL', 'MCP', 'Claude Code'],
    files: [
      { name: '.agent/INDEX.md', type: 'manifest' },
      { name: 'AGENT_HANDOFF.md', type: 'handoff' },
      { name: '.agent/session/session.md', type: 'agent' },
      { name: '.agent/harness.ts', type: 'agent' },
      { name: 'CLAUDE.md', type: 'ide' },
      { name: 'mcp-server.ts', type: 'agent' },
    ],
  },
];
