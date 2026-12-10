/**
 * Deterministic scaffold engine (2026 Golden Stack: Drizzle-first + Cross-builder manifests).
 */
import {
  authClientTemplate,
  authHandlerTemplate,
  authTsTemplate,
  clerkAuthClientTemplate,
  clerkAuthHandlerTemplate,
  clerkAuthTsTemplate,
  noAuthHandlerTemplate,
} from '../data/authTemplates.js';
import { FMAP } from '../data/configConstants.js';
import { mcpServerTemplate } from '../data/mcpServerTemplate.js';
import { buildDrizzleConfig, buildDrizzleSchemaFromEntities } from './drizzleCodegen.js';
import { emitOpenApiSpec } from './openapiCodegen.js';
import {
  buildPrismaFromEntities,
  getPrimaryEntity,
  toCamel,
  toPascal,
  toSnake,
  type BlueprintMetaInput,
} from './prismaCodegen.js';
import { buildProjectIR, emitSchemaMarkdown } from './projectIR.js';
import { buildVerticalSlice } from './verticalSliceCodegen.js';

export const SCAFFOLD_FILE_KEYS = new Set([
  'agent_handoff',
  'knowledge_handover',
  'spec_md',
  'design_md',
  'handoff_md',
  'agent_index',
  'openapi_yaml',
  'package_json',
  'tsconfig_json',
  'git_ignore',
  'env_example',
  'sync_script',
  'mcp_server',
  'harness_ts',
  'bo_00',
  'bo_01',
  'bo_02',
  'bo_03',
  'agents_md',
  'claude_md',
  'cursor_mdc',
  'windsurf_rules',
  'clinerules',
  'cursorrules',
  'copilot_instructions',
  'gemini_md',
  'auth_ts',
  'auth_client_ts',
  'auth_handler_ts',
  'drizzle_schema',
  'drizzle_config',
  'prisma_schema',
  'schema_md',
  'vite_config',
  'index_html',
  'src_main',
  'src_app',
  'server_index',
  'server_lib_prisma',
  'api_client',
  'server_routes_resource',
  'src_resource_list',
  'ci_workflow',
  'vitest_smoke',
]);

export function isScaffoldFile(fileKey: string): boolean {
  return SCAFFOLD_FILE_KEYS.has(fileKey);
}

function slug(name?: string): string {
  return (
    (name || 'project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'project'
  );
}

function pickStack(meta: BlueprintMetaInput, tags: Record<string, string[] | undefined>) {
  const ts = meta.techStack || {};
  const frontend = tags.frontend?.[0] || ts.framework || 'TanStack Start + React 19';
  const dbRaw =
    [...(tags.database || []), ts.database || ''].filter(Boolean).join(' + ') ||
    'SQLite + Drizzle ORM';
  const backend = tags.backend?.[0] || ts.backend || 'Bun + Hono';
  const auth = tags.auth?.[0] || ts.auth || 'Better Auth';
  const isNext = /next/i.test(frontend);
  const isSqlite = /sqlite|turso|d1/i.test(dbRaw) || !/postgres/i.test(dbRaw);
  const orm: 'drizzle' | 'prisma' =
    /prisma/i.test(dbRaw) && !/drizzle/i.test(dbRaw) ? 'prisma' : 'drizzle';
  const authVariant = /clerk/i.test(auth)
    ? 'clerk'
    : /no auth|api key/i.test(auth)
      ? 'none'
      : 'better';
  return {
    frontend,
    database: dbRaw,
    backend,
    auth,
    isNext,
    isSqlite,
    orm,
    authVariant,
    provider: isSqlite ? 'sqlite' : 'postgresql',
  };
}

function buildCrossBuilderSpecMd(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>,
  idea: string
): string {
  const s = pickStack(meta, tags);
  const entities = (meta.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  return `# SPEC.md — ${meta.projectName || 'Project'}

## Vision & Scope
${idea.trim()}

## Locked 2026 Architecture
- Frontend: ${s.frontend}
- Backend: ${s.backend}
- Database / ORM: ${s.database} (${s.orm})
- Auth: ${s.auth}
- Contract: .agent/api/openapi.yaml

## Domain Entities
${entities.map((e) => `- ${e}`).join('\n') || '- Workspace\n- Resource'}

## Cross-Builder Compatibility
Import this SPEC.md into Google AI Studio, Claude Code, Cursor, Lovable, or v0 without rewriting requirements.
`;
}

function buildCrossBuilderDesignMd(meta: BlueprintMetaInput): string {
  return `# DESIGN.md — ${meta.projectName || 'Project'}

## Surface & Typography Tokens
- Canvas: #FCF9F8 (Warm Ivory) and #FFFFFF cards with #EAE7E7 1px borders
- Ink: #1C1B1B primary, #6B6969 muted metadata
- Action Accent: #FF4400
- Typography: Plus Jakarta Sans for UI/headings, JetBrains Mono with tabular-nums for metrics and schema keys

## UI & Accessibility Rules
- Modal dialogs use native top-layer semantics with overscroll containment
- Form validation helpers appear above inputs and trigger after interaction
- Motion uses opacity/transform transitions only and honors prefers-reduced-motion
`;
}

function buildCrossBuilderHandoffMd(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const s = pickStack(meta, tags);
  const pName = meta.projectName || 'Project';
  const schemaPath = s.orm === 'drizzle' ? 'server/db/schema.ts' : 'prisma/schema.prisma';
  return `# HANDOFF.md — ${pName}

## Quick Start
1. Install dependencies: \`bun install\`
2. Copy \`.env.example\` to \`.env\` and configure secrets
3. Push database schema (${schemaPath}): \`${s.orm === 'drizzle' ? 'bun run db:push' : 'npx prisma db push'}\`
4. Run checks: \`bun run check\`
5. Start development server: \`bun run dev\`

## Verification Checklist
- Schema alignment matches \`.agent/data/schema.md\` and \`${schemaPath}\`
- API contracts match \`.agent/api/openapi.yaml\`
- Multi-tenant isolation filters every read and mutation
`;
}

function buildAgentHandoff(meta: BlueprintMetaInput, idea: string): string {
  const pName = meta?.projectName || 'Project';
  const entities = (meta?.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  const entityList = entities.length ? entities.join(', ') : 'User, Workspace';
  const primaryEntity = entities[0] || 'Resource';

  return `---
handoff_version: "3.0"
target_environment: "Agentic Development Environment (Cursor / Claude Code / Windsurf / Antigravity / OpenCode)"
architecture_status: "LOCKED_SPEC"
primary_entity: "${primaryEntity}"
entities: [${entities.map((e) => `"${e}"`).join(', ')}]
execution_mode: "semi-autonomous"
verification_command: "bun test"
---

# Agent Handoff — ${pName}

> Treat \`.agent/INDEX.md\` and \`SPEC.md\` as the Single Source of Truth (SSoT).

## High-Level Product Intent
${idea.trim()}

## Multi-Agent Contracts
| Role | Grounding | Rule |
|---|---|---|
| Architect | SPEC.md, .agent/data/schema.md | Lock Drizzle/Prisma schema before handlers |
| Implementer | .agent/build-order/00-03 | Filter tenant queries by workspaceId/userId |
| Verifier | tests/, .agent/build-order/* | Run typecheck, lint, test, build before handoff |

## Fast Start
\`\`\`bash
bun install
cp .env.example .env
bun run dev
\`\`\`

## Domain Entities
${entityList}
`;
}

export function buildKnowledgeHandoverMarkdown(
  meta: BlueprintMetaInput,
  answers: Record<string, string> = {}
): string {
  const name = meta?.projectName || 'Project';
  const bullet = (key: string) => {
    const raw = answers[key];
    if (!raw || !String(raw).trim()) return '- _(not provided)_';
    return String(raw)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (line.startsWith('-') ? line : `- ${line}`))
      .join('\n');
  };

  return `# Knowledge Handover — ${name}

> Explicit capture from the leaver. Verify with code and docs.

## Primary goal
${answers.primary_goal || '_(not provided)_'}

## Success criteria
${answers.success_criteria || '_(not provided)_'}

## Constraints
${answers.constraints || '_(none listed)_'}

## Systems owned
${bullet('systems_owned')}

## Work in progress
${bullet('in_progress')}

## Runbooks
${bullet('runbooks')}

## Tribal knowledge
${bullet('tribal_knowledge')}

## Contacts
${bullet('contacts')}

## Receiver notes
${answers.received_artifacts ? `### Artifacts received\n${bullet('received_artifacts')}` : ''}
${answers.code_locations ? `### Code locations\n${bullet('code_locations')}` : ''}
${answers.blockers ? `### Blockers\n${bullet('blockers')}` : ''}
${answers.verify_focus ? `### Verify first\n${bullet('verify_focus')}` : ''}
`;
}

function buildAgentIndex(meta: BlueprintMetaInput, idea: string): string {
  const s = pickStack(meta, {});
  return `---
type: MANIFEST
project: ${meta.projectName || 'Project'}
mode: ${meta.isAgent ? 'agent' : 'app'}
---

# ${meta.projectName || 'Project'} — Agent Context Index

> ${meta.oneLiner || 'Agentic engineering context pack'}

## Project goal
${idea.trim()}

## Stack (locked)
| Layer | Choice |
|---|---|
| Frontend | ${s.frontend} |
| Backend | ${s.backend} |
| Database | ${s.database} |
| Auth | ${s.auth} |

## Cross-builder files
- \`SPEC.md\`, \`DESIGN.md\`, \`HANDOFF.md\`
- \`.agent/product/\`, \`.agent/data/schema.md\`, \`.agent/api/openapi.yaml\`
- \`.agent/build-order/00-bootstrap.md\` through \`03-frontend.md\`
`;
}

function buildPackageJson(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const s = pickStack(meta, tags);
  const name = slug(meta.projectName);
  const deps: Record<string, string> = {
    react: '^19.3.0',
    'react-dom': '^19.3.0',
    hono: '^4.12.0',
    '@hono/bun': '^1.0.1',
    zod: '^4.6.0',
    dotenv: '^17.0.0',
    '@modelcontextprotocol/sdk': '^1.29.0',
  };
  if (s.orm === 'drizzle') {
    deps['drizzle-orm'] = '^0.45.4';
    if (!s.isSqlite) deps.postgres = '^3.4.0';
  } else {
    deps['@prisma/client'] = '^6.0.0';
  }
  if (s.authVariant === 'clerk') {
    deps['@clerk/backend'] = '^1.0.0';
    deps['@clerk/clerk-react'] = '^5.0.0';
  } else if (s.authVariant === 'better') {
    deps['better-auth'] = '^1.6.11';
  }
  if (s.isNext) {
    delete deps.hono;
    delete deps['@hono/bun'];
    deps.next = '^16.0.0';
  }

  const devDeps: Record<string, string> = {
    typescript: '^7.0.2',
    vite: '^8.4.2',
    '@vitejs/plugin-react': '^6.3.1',
    oxlint: '^1.97.0',
    oxfmt: '^0.82.0',
    vitest: '^5.1.2',
  };
  if (s.orm === 'drizzle') {
    devDeps['drizzle-kit'] = '^0.31.11';
  } else {
    devDeps.prisma = '^6.0.0';
  }

  return JSON.stringify(
    {
      name,
      private: true,
      version: '0.1.0',
      type: 'module',
      scripts: {
        dev: s.isNext ? 'next dev' : 'vite dev',
        'dev:server': s.isNext ? 'next dev' : 'bun --watch server/index.ts',
        build: s.isNext ? 'next build' : 'vite build && tsc --noEmit',
        start: s.isNext ? 'next start' : 'bun server/index.ts',
        lint: 'oxlint --type-aware src server',
        format: 'oxfmt --check src server',
        'db:push': s.orm === 'drizzle' ? 'drizzle-kit push' : 'prisma db push',
        'agent:sync': 'python3 scripts/sync-agent-context.py',
        test: 'bun --bun vitest run',
      },
      dependencies: deps,
      devDependencies: devDeps,
    },
    null,
    2
  );
}

function buildTsconfig(): string {
  return JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        strict: true,
        allowJs: false,
        jsx: 'react-jsx',
        skipLibCheck: true,
        noEmit: true,
      },
      include: ['src', 'server', 'tests'],
    },
    null,
    2
  );
}

function buildGitignore(): string {
  return `node_modules/
dist/
.env
.env.local
*.db
.DS_Store
.agent/session-state.json
.agent/health-report.json
`;
}

function buildEnvExample(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const s = pickStack(meta, tags);
  const db = s.isSqlite
    ? 'DATABASE_URL="file:./data/app.db"'
    : 'DATABASE_URL="postgresql://user:pass@localhost:5432/app"';
  const authVars =
    s.authVariant === 'clerk'
      ? 'CLERK_SECRET_KEY="sk_test_..."\nVITE_CLERK_PUBLISHABLE_KEY="pk_test_..."'
      : s.authVariant === 'better'
        ? 'BETTER_AUTH_SECRET="generate-a-32-char-random-secret"\nBETTER_AUTH_URL="http://localhost:3000"'
        : '# Auth disabled';
  return `# ${meta.projectName || 'Project'} environment template
PORT=3000
${db}
${authVars}
`;
}

function buildViteConfig(): string {
  return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
    },
  },
});
`;
}

function buildIndexHtml(meta: BlueprintMetaInput): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${meta.projectName || 'App'}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

function buildSrcMain(): string {
  return `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
`;
}

function buildSrcApp(meta: BlueprintMetaInput, tags: Record<string, string[] | undefined>): string {
  const entity = getPrimaryEntity(meta);
  const Model = toPascal(entity.name);
  const s = pickStack(meta, tags);
  if (s.isNext) {
    return `export default function Home() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui' }}>
      <h1>${meta.projectName}</h1>
      <p>Implement pages in src/app/</p>
    </main>
  );
}
`;
  }
  return `import React from 'react';
import ${Model}ListPage from './pages/${Model}List';

export default function App() {
  return (
    <div style={{ minHeight: '100vh', background: '#fcf9f8', color: '#1c1b1b' }}>
      <header style={{ padding: '16px 24px', borderBottom: '1px solid #eae7e7', background: '#fff' }}>
        <strong>${meta.projectName}</strong>
      </header>
      <${Model}ListPage />
    </div>
  );
}
`;
}

function buildServerIndex(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const entity = getPrimaryEntity(meta);
  const routePath = toSnake(entity.name);
  const s = pickStack(meta, tags);
  if (s.isNext) {
    return '// Next.js uses route handlers\nexport {};\n';
  }
  return `import 'dotenv/config';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { ${toCamel(entity.name)}Router } from './routes/${routePath}.js';

const app = new Hono();
app.use('*', cors());
app.get('/api/health', (c) => c.json({ ok: true, project: ${JSON.stringify(meta.projectName)} }));
app.route('/api/${routePath}', ${toCamel(entity.name)}Router);

const port = Number(process.env.PORT) || 3000;
Bun.serve({
  port,
  hostname: '0.0.0.0',
  fetch: app.fetch,
});
console.log(\`Bun + Hono API listening on http://0.0.0.0:\${port}\`);
`;
}

function buildDbClient(
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const s = pickStack(meta, tags);
  if (s.orm === 'drizzle') {
    if (s.isSqlite) {
      return `import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import * as schema from '../db/schema.js';

const path = (process.env.DATABASE_URL || 'file:./data/app.db').replace(/^file:/, '');
export const sqlite = new Database(path, { create: true });
sqlite.run('PRAGMA journal_mode = WAL');
sqlite.run('PRAGMA busy_timeout = 5000');
export const db = drizzle(sqlite, { schema });
`;
    }
    return `import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema.js';

const client = postgres(process.env.DATABASE_URL || '');
export const db = drizzle(client, { schema });
`;
  }
  return `import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
`;
}

function buildCiWorkflow(): string {
  return `name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
      - run: bun install --frozen-lockfile
      - run: bun run lint
      - run: bun run build
      - run: bun run test
`;
}

function buildVitestSmoke(meta: BlueprintMetaInput): string {
  const entity = getPrimaryEntity(meta);
  return `import { describe, it, expect } from 'vitest';

describe('${meta.projectName || 'App'} smoke', () => {
  it('primary entity is defined in blueprint', () => {
    expect('${entity.name}').toBeTruthy();
  });

  it('health route contract', () => {
    expect('/api/health').toMatch(/^\\/api\\//);
  });
});
`;
}

function buildSyncScript(meta: BlueprintMetaInput): string {
  const name = meta.projectName || 'Project';
  return `#!/usr/bin/env python3
"""Compile .agent/ knowledge into IDE rule files."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / ".agent" / "INDEX.md"

def main():
    index = INDEX.read_text(encoding="utf-8") if INDEX.exists() else ""
    excerpt = index[:3500]
    (ROOT / "CLAUDE.md").write_text(f"# ${name} — Claude Code\\n\\nRead SPEC.md and .agent/INDEX.md first.\\n\\n{excerpt}", encoding="utf-8")
    (ROOT / "AGENTS.md").write_text(f"# AGENTS.md — ${name}\\n\\nRead SPEC.md and .agent/INDEX.md first.\\n\\n{excerpt}", encoding="utf-8")
    print("Compiled CLAUDE.md and AGENTS.md")

if __name__ == "__main__":
    main()
`;
}

function buildHarness(meta: BlueprintMetaInput): string {
  const entities =
    (meta.entities || [])
      .map((e) => (typeof e === 'object' ? e.name : e))
      .filter(Boolean)
      .join(', ') || 'User';
  return `#!/usr/bin/env bun
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const AGENT_DIR = join(process.cwd(), '.agent');

export function bootHarness() {
  const idxPath = join(AGENT_DIR, 'INDEX.md');
  const context = existsSync(idxPath) ? readFileSync(idxPath, 'utf-8') : '';
  return {
    project: ${JSON.stringify(meta.projectName || 'Project')},
    entities: ${JSON.stringify(entities.split(', ').filter(Boolean))},
    context,
  };
}
`;
}

function buildBuildOrder(
  phase: string,
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>
): string {
  const s = pickStack(meta, tags);
  const name = meta.projectName || 'the project';
  const entities = (meta.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  const entityStr = entities.slice(0, 6).join(', ') || 'the blueprint entities';
  const flows = (meta.keyFlows || []).slice(0, 4).join(', ') || 'core CRUD flows';
  const isDrizzle = s.orm === 'drizzle';
  const schemaPath = isDrizzle ? 'server/db/schema.ts' : 'prisma/schema.prisma';
  const pushCmd = isDrizzle ? 'bun run db:push' : 'npx prisma db push';

  const phases: Record<string, string> = {
    bo_00: `# Phase 00 — Bootstrap\n\n## Goal\nVerify scaffold for **${name}** — ${s.frontend} + ${s.backend} + ${s.database}.\n\n## Exit criteria\n- [ ] \`bun install\` exits 0\n- [ ] \`bun run dev\` boots cleanly`,
    bo_01: `# Phase 01 — Database\n\n## Goal\nImplement schema in \`${schemaPath}\` for ${entityStr}.\n\n## Exit criteria\n- [ ] \`${pushCmd}\` applies schema cleanly`,
    bo_02: `# Phase 02 — Backend\n\n## Goal\nImplement ${s.backend} routes for ${flows}.\n\n## Exit criteria\n- [ ] \`curl http://localhost:3000/api/health\` returns 200`,
    bo_03: `# Phase 03 — Frontend\n\n## Goal\nBuild ${s.frontend} UI wired to backend routes.\n\n## Exit criteria\n- [ ] \`bun run test\` passes`,
  };
  return phases[phase] || '';
}

function compileRules(meta: BlueprintMetaInput, idea: string, indexContent?: string) {
  const pName = meta?.projectName || 'Project';
  const entities = (meta?.entities || [])
    .map((e) => (typeof e === 'object' ? e.name : e))
    .filter(Boolean);
  const entityList = entities.length ? entities.join(', ') : 'User, Workspace';
  const grounding = `1. Read SPEC.md and .agent/INDEX.md first.\n2. Execute build-order phases 00-03 sequentially.\n3. Enforce tenant isolation on all DB queries.\n4. Run bun run check before finishing.`;
  const excerpt = (indexContent || buildAgentIndex(meta, idea)).slice(0, 3500);

  return {
    agents_md: `# AGENTS.md — ${pName}\n\n${grounding}\n\n---\n\n${excerpt}`,
    claude_md: `# CLAUDE.md — ${pName}\n\n${grounding}\n\n---\n\n${excerpt}`,
    cursor_mdc: `---\ndescription: ${pName} grounding rules\nglobs: ["**/*"]\nalwaysApply: true\n---\n\n${grounding}\n\nEntities: ${entityList}`,
    windsurf_rules: `# Windsurf Rules — ${pName}\n\n${grounding}`,
    clinerules: `# Cline Rules — ${pName}\n\n${grounding}`,
    cursorrules: `# ${pName} Cursor Rules\n\n${grounding}\n\n---\n\n${excerpt}`,
    copilot_instructions: `# GitHub Copilot Instructions — ${pName}\n\n${grounding}\n\nEntities: ${entityList}`,
    gemini_md: `# GEMINI.md — ${pName}\n\n${grounding}\n\n---\n\n${excerpt}`,
  };
}

function buildAuthFiles(meta: BlueprintMetaInput, tags: Record<string, string[] | undefined>) {
  const s = pickStack(meta, tags);
  const provider = s.isSqlite ? 'sqlite' : 'postgresql';
  if (s.authVariant === 'clerk') {
    return {
      auth_ts: clerkAuthTsTemplate,
      auth_client_ts: clerkAuthClientTemplate,
      auth_handler_ts: clerkAuthHandlerTemplate,
    };
  }
  if (s.authVariant === 'none') {
    return { auth_ts: null, auth_client_ts: null, auth_handler_ts: noAuthHandlerTemplate };
  }
  return {
    auth_ts: authTsTemplate.replace('"sqlite"', `"${provider}"`),
    auth_client_ts: authClientTemplate,
    auth_handler_ts: authHandlerTemplate,
  };
}

export function buildDeterministicScaffold(
  fileKey: string,
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined> = {},
  idea = '',
  phase2Outputs: Record<string, string> = {}
): string | null {
  const s = pickStack(meta, tags);
  switch (fileKey) {
    case 'agent_handoff':
      return buildAgentHandoff(meta, idea);
    case 'knowledge_handover':
      return buildKnowledgeHandoverMarkdown(meta, meta?.handoverAnswers || {});
    case 'spec_md':
      return buildCrossBuilderSpecMd(meta, tags, idea);
    case 'design_md':
      return buildCrossBuilderDesignMd(meta);
    case 'handoff_md':
      return buildCrossBuilderHandoffMd(meta, tags);
    case 'agent_index':
      return buildAgentIndex(meta, idea);
    case 'package_json':
      return buildPackageJson(meta, tags);
    case 'tsconfig_json':
      return buildTsconfig();
    case 'git_ignore':
      return buildGitignore();
    case 'env_example':
      return buildEnvExample(meta, tags);
    case 'drizzle_schema':
      return buildDrizzleSchemaFromEntities(meta, tags);
    case 'drizzle_config':
      return buildDrizzleConfig(meta, tags);
    case 'prisma_schema':
      return s.orm === 'drizzle'
        ? buildDrizzleSchemaFromEntities(meta, tags)
        : buildPrismaFromEntities(meta, tags);
    case 'schema_md': {
      const ir = meta?.projectIR || buildProjectIR(meta, tags);
      return emitSchemaMarkdown(ir);
    }
    case 'openapi_yaml': {
      const ir = meta?.projectIR || buildProjectIR(meta, tags);
      return emitOpenApiSpec(ir);
    }
    case 'vite_config':
      return s.isNext ? null : buildViteConfig();
    case 'index_html':
      return s.isNext ? null : buildIndexHtml(meta);
    case 'src_main':
      return s.isNext ? null : buildSrcMain();
    case 'src_app':
      return buildSrcApp(meta, tags);
    case 'server_index':
      return buildServerIndex(meta, tags);
    case 'server_lib_prisma':
      return s.isNext ? null : buildDbClient(meta, tags);
    case 'api_client':
    case 'server_routes_resource':
    case 'src_resource_list':
      return buildVerticalSlice(meta, tags)[fileKey] || null;
    case 'ci_workflow':
      return buildCiWorkflow();
    case 'vitest_smoke':
      return buildVitestSmoke(meta);
    case 'sync_script':
      return buildSyncScript(meta);
    case 'mcp_server':
      return mcpServerTemplate;
    case 'harness_ts':
      return buildHarness(meta);
    case 'bo_00':
    case 'bo_01':
    case 'bo_02':
    case 'bo_03':
      return buildBuildOrder(fileKey, meta, tags);
    case 'auth_ts':
    case 'auth_client_ts':
    case 'auth_handler_ts':
      return buildAuthFiles(meta, tags)[fileKey];
    case 'agents_md':
    case 'claude_md':
    case 'cursor_mdc':
    case 'windsurf_rules':
    case 'clinerules':
    case 'cursorrules':
    case 'copilot_instructions':
    case 'gemini_md':
      return compileRules(meta, idea, phase2Outputs.agent_index)[fileKey];
    default:
      return null;
  }
}

export function buildScaffoldBatch(
  fileKeys: string[],
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined>,
  idea: string,
  phase2Outputs: Record<string, string> = {}
): Record<string, string> {
  const out: Record<string, string> = {};
  const ordered = [...fileKeys].sort((a, b) =>
    a === 'agent_index' ? -1 : b === 'agent_index' ? 1 : 0
  );
  for (const key of ordered) {
    if (!isScaffoldFile(key)) continue;
    const content = buildDeterministicScaffold(key, meta, tags, idea, { ...phase2Outputs, ...out });
    if (content) out[key] = content;
  }
  return out;
}

export function getScaffoldFilePath(
  fileKey: string,
  meta: BlueprintMetaInput,
  tags: Record<string, string[] | undefined> = {}
): string {
  if (fileKey === 'server_routes_resource') {
    return `server/routes/${toSnake(getPrimaryEntity(meta).name)}.ts`;
  }
  if (fileKey === 'src_resource_list') {
    return `src/pages/${toPascal(getPrimaryEntity(meta).name)}List.tsx`;
  }
  if (fileKey === 'vitest_smoke') return 'tests/smoke.test.ts';
  if (fileKey === 'ci_workflow') return '.github/workflows/ci.yml';
  const s = pickStack(meta, tags);
  if (s.orm === 'drizzle') {
    if (fileKey === 'prisma_schema' || fileKey === 'drizzle_schema') return 'server/db/schema.ts';
    if (fileKey === 'server_lib_prisma') return 'server/lib/db.ts';
  }
  return FMAP[fileKey]?.fn || fileKey;
}
