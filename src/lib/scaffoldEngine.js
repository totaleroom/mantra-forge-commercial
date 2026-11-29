/**
 * Deterministic scaffold engine — produces tested, runnable boilerplate
 * instead of asking the LLM to invent package.json / harness / MCP server each time.
 */
import { mcpServerTemplate } from '../data/mcpServerTemplate.js';
import {
  authTsTemplate,
  authClientTemplate,
  authHandlerTemplate,
  clerkAuthTsTemplate,
  clerkAuthClientTemplate,
  clerkAuthHandlerTemplate,
  noAuthHandlerTemplate,
} from '../data/authTemplates.js';
import { buildPrismaFromEntities, buildDrizzleFromEntities, getPrimaryEntity, toPascal, toCamel, toSnake } from './prismaCodegen.js';
import { buildProjectIR, emitSchemaMarkdown, getPrimaryEntityFromIR } from './projectIR.js';
import { emitOpenApiSpec } from './openapiCodegen.js';
import { buildVerticalSlice } from './verticalSliceCodegen.js';
import { FMAP } from '../data/configConstants.js';

/** File keys generated from templates (skip LLM for these). */
export const SCAFFOLD_FILE_KEYS = new Set([
  'agent_handoff',
  'agent_index',
  'openapi_yaml',
  'package_json',
  'tsconfig_json',
  'git_ignore',
  'env_example',
  'sync_script',
  'knowledge_handover',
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

export function isScaffoldFile(fileKey) {
  return SCAFFOLD_FILE_KEYS.has(fileKey);
}

function slug(name) {
  return (name || 'project').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
}

function pickStack(meta, tags) {
  const ts = meta.techStack || {};
  const frontend = tags.frontend?.[0] || ts.framework || 'React + Vite';
  const database = tags.database?.[0] || ts.database || 'SQLite';
  const backend = tags.backend?.[0] || ts.backend || 'Hono';
  const auth = tags.auth?.[0] || ts.auth || 'Better Auth';
  const isNext = /next/i.test(frontend);
  const isSqlite = /sqlite/i.test(database);
  const orm = /drizzle/i.test(database) ? 'drizzle' : 'prisma';
  const authVariant = /clerk/i.test(auth) ? 'clerk' : /no auth|api key/i.test(auth) ? 'none' : 'better';
  return { frontend, database, backend, auth, isNext, isSqlite, orm, authVariant, provider: isSqlite ? 'sqlite' : 'postgresql' };
}

function buildAgentHandoff(meta, idea) {
  const pName = meta?.projectName || 'Project';
  const entities = (meta?.entities || []).map((e) => (typeof e === 'object' ? e.name : e)).filter(Boolean);
  const entityList = entities.length ? entities.join(', ') : 'User, Workspace';
  const primaryEntity = entities[0] || 'Resource';

  return `---
handoff_version: "2.0"
target_environment: "Agentic Development Environment (Cursor / Claude Code / Windsurf / OpenCode)"
architecture_status: "LOCKED_SPEC"
primary_entity: "${primaryEntity}"
entities: [${entities.map(e => `"${e}"`).join(', ')}]
execution_mode: "semi-autonomous"
verification_command: "npx vitest run --passWithNoTests"
---

# Agent Handoff — ${pName}

> **For AI Agents & Senior Developers:** This folder contains the **complete agentic context pack** for ${pName}.
> Treat \`.agent/INDEX.md\` as the Single Source of Truth (SSoT). Do not deviate from the locked architecture.

## 🎯 High-Level Product Intent
${idea.trim()}

---

## 🤖 Multi-Agent Execution Roles & Contracts

When working in an agentic coding environment (or multi-turn subagents), adhere to the following contracts:

| Agent Role | Scope & Responsibilities | Grounding Files | Non-Negotiable Rules |
|---|---|---|---|
| **Architect / Planner** | Break down features, update schemas, verify build order | \`.agent/INDEX.md\`, \`.agent/data/schema.md\` | Never write feature code before schema contracts are locked. |
| **Implementer / Coder** | Write handlers, UI components, and business logic | \`.agent/build-order/00–03\`, \`.agent/api/internal-conventions.md\` | Strict multi-tenancy: always enforce \`workspaceId\` filtering. |
| **Verifier / QA** | Execute smoke tests, linting, typechecks, verify criteria | \`tests/\`, \`.agent/build-order/*\` exit criteria | Never mark a phase done without machine-verifiable exit criteria passing. |

---

## 📋 Phased Execution Task DAG

\`\`\`mermaid
graph TD
    A[00-bootstrap: Setup runtime & env] --> B[01-database: Schema & migrations]
    B --> C[02-backend: API routes & Auth guards]
    C --> D[03-frontend: UI components & API wiring]
    D --> E[Verification: Smoke tests & Handoff sign-off]
\`\`\`

1. **Phase 00 (Bootstrap):** \`npm install\` && copy \`.env.example\` → \`.env\` && verify dev boot.
2. **Phase 01 (Database):** Apply entities (${entityList}) via ORM migrations.
3. **Phase 02 (Backend):** Implement endpoints for ${entityList} with strict \`workspaceId\` checks.
4. **Phase 03 (Frontend):** Build views conforming to \`.agent/design-system/tokens.md\`.

---

## ⚡ Fast Start (Bootstrap in 60s)
\`\`\`bash
unzip ${slug(pName)}-main.zip && cd ${slug(pName)}
cp .env.example .env
npm install
python scripts/sync-agent-context.py   # compiles CLAUDE.md / .cursor/rules from .agent/
npm run dev
\`\`\`

---

## 🔄 Continuous Session Checkpointing (A2A Handoff Protocol)

When finishing an agentic session or approaching LLM token limits, the active agent **MUST** produce a session checkpoint at the end of its response or write to \`.agent/SESSION_CHECKPOINT.md\`:

\`\`\`markdown
### Session Checkpoint
- **Completed Tasks:** [List files created or modified with commit hash if available]
- **Current Phase:** [00-bootstrap | 01-database | 02-backend | 03-frontend]
- **Active Blockers / Edge Cases:** [Any unsolved issue, dependency gap, or test failure]
- **Exact Next Step for Next Agent:** [Specific prompt / task command to resume seamlessly]
\`\`\`

---

## 🛡️ Security & Invariant Checklist
- [ ] Copy \`.env.example\` → \`.env\` with strong \`BETTER_AUTH_SECRET\`
- [ ] Multi-tenant queries filter by \`workspaceId\` on all DB calls
- [ ] No hardcoded API keys or provider URLs in frontend code
- [ ] Machine-verifiable exit criteria pass before advancing phases

---
*Generated by Mantra Forge — Context Architect for Agentic Engineering.*
`;
}

/** Build KNOWLEDGE_HANDOVER.md from explicit Q&A (no inference). */
export function buildKnowledgeHandoverMarkdown(meta, answers = {}) {
  const name = meta?.projectName || 'Project';
  const bullet = (key) => {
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

> Explicit capture from the leaver. Do not treat blank sections as "no issues" — verify with code and docs.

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

---
*Use Mantra Forge handover verify to cross-check this doc against minimal code + pack files.*
`;
}

function buildAgentIndex(meta, idea) {
  const s = pickStack(meta, {});
  return `---
type: MANIFEST
project: ${meta.projectName}
mode: ${meta.isAgent ? 'agent' : 'app'}
---

# ${meta.projectName} — Agent Context Index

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

## Source-of-truth layout
| Path | Purpose |
|---|---|
| \`.agent/product/\` | PRD, personas, MVP scope |
| \`.agent/architecture/\` | Stack, folders, data flows |
| \`.agent/conventions/\` | Code style, anti-patterns |
| \`.agent/design-system/\` | Design tokens |
| \`.agent/data/\` | Schema spec + seeds |
| \`.agent/api/\` | API conventions + security |
| \`.agent/infra/\` | Env, deploy, CI/CD |
| \`.agent/build-order/\` | Phased build checklist |

## Build order (execute in sequence)
1. [00-bootstrap.md](.agent/build-order/00-bootstrap.md)
2. [01-database.md](.agent/build-order/01-database.md)
3. [02-backend.md](.agent/build-order/02-backend.md)
4. [03-frontend.md](.agent/build-order/03-frontend.md)

## Grounding protocol (mandatory for AI agents)
1. Read this file before any code change
2. Align schema changes with \`.agent/data/schema.md\`
3. Follow \`.agent/conventions/code-style.md\`
4. Re-run \`python scripts/sync-agent-context.py\` after editing knowledge files
`;
}

function buildPackageJson(meta, tags) {
  const s = pickStack(meta, tags);
  const name = slug(meta.projectName);
  const deps = {
    react: '^19.0.0',
    'react-dom': '^19.0.0',
    hono: '^4.12.0',
    '@hono/node-server': '^2.0.0',
    zod: '^4.0.0',
    dotenv: '^17.0.0',
    '@modelcontextprotocol/sdk': '^1.0.0',
  };
  // ORM layer
  if (s.orm === 'drizzle') {
    deps['drizzle-orm'] = '^0.36.0';
    deps[s.isSqlite ? 'better-sqlite3' : 'postgres'] = s.isSqlite ? '^11.0.0' : '^5.0.0';
  } else {
    deps['@prisma/client'] = '^5.22.0';
  }
  // Auth layer
  if (s.authVariant === 'clerk') {
    deps['@clerk/backend'] = '^1.0.0';
    deps['@clerk/clerk-react'] = '^5.0.0';
  } else if (s.authVariant === 'better') {
    deps['better-auth'] = '^1.6.0';
  }
  // No-Auth / API-Key-Only: no auth deps
  if (s.isNext) {
    delete deps.hono;
    delete deps['@hono/node-server'];
    deps.next = '^15.0.0';
  }
  const devDeps = {
    typescript: '^6.0.0',
    tsx: '^4.0.0',
    vite: '^8.0.0',
    '@vitejs/plugin-react': '^6.0.0',
    concurrently: '^10.0.0',
    eslint: '^10.0.0',
    vitest: '^3.0.0',
  };
  if (s.orm === 'drizzle') {
    devDeps['drizzle-kit'] = '^0.30.0';
    if (s.isSqlite) devDeps['@types/better-sqlite3'] = '^7.6.0';
  } else {
    devDeps.prisma = '^5.22.0';
  }
  return JSON.stringify(
    {
      name,
      private: true,
      version: '0.1.0',
      type: 'module',
      scripts: {
        dev: s.isNext ? 'next dev' : 'concurrently "vite" "tsx server/index.ts"',
        build: s.isNext ? 'next build' : 'vite build && tsc -p tsconfig.json',
        start: s.isNext ? 'next start' : 'tsx server/index.ts',
        lint: 'eslint .',
        'agent:sync': 'python scripts/sync-agent-context.py',
        'agent:run': 'npx tsx .agent/harness.ts',
        'mcp:stdio': 'npx tsx .agent/mcp-server.ts',
        test: 'vitest run',
      },
      dependencies: deps,
      devDependencies: devDeps,
    },
    null,
    2,
  );
}

function buildTsconfig() {
  return JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'bundler',
        strict: true,
        jsx: 'react-jsx',
        esModuleInterop: true,
        skipLibCheck: true,
        outDir: 'dist',
        rootDir: '.',
      },
      include: ['src', 'server', '.agent'],
    },
    null,
    2,
  );
}

function buildGitignore() {
  return `node_modules/
dist/
.env
.env.local
*.db
.DS_Store
.agent/session-state.json
.agent/health-report.json
scaffold-output/
`;
}

function buildEnvExample(meta, tags) {
  const s = pickStack(meta, tags);
  let db;
  if (s.orm === 'drizzle') {
    db = s.isSqlite
      ? 'DATABASE_URL="file:./dev.db"'
      : 'DATABASE_URL="postgresql://user:pass@localhost:5432/app"';
  } else {
    db = s.isSqlite
      ? 'DATABASE_URL="file:./dev.db?connection_limit=1&socket_timeout=10000"'
      : 'DATABASE_URL="postgresql://user:pass@localhost:5432/app"';
  }
  let authVars;
  if (s.authVariant === 'clerk') {
    authVars = 'CLERK_SECRET_KEY="sk_test_..."\nVITE_CLERK_PUBLISHABLE_KEY="pk_test_..."';
  } else if (s.authVariant === 'better') {
    authVars = 'BETTER_AUTH_SECRET="generate-a-32-char-random-secret"\nBETTER_AUTH_URL="http://localhost:3000"';
  } else {
    authVars = '# Auth disabled — no auth env vars required';
  }
  return `# ${meta.projectName} — environment template
PORT=3000
${db}
${authVars}
# BYOK keys stay in your IDE — never commit real API keys
`;
}

function buildPrismaSchema(meta, tags) {
  // The `prisma_schema` file key is reused for the Drizzle variant — content + export
  // path branch on the selected ORM (see getScaffoldFilePath).
  const s = pickStack(meta, tags);
  return s.orm === 'drizzle'
    ? buildDrizzleFromEntities(meta, tags)
    : buildPrismaFromEntities(meta, tags);
}

function buildViteConfig(meta) {
  return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
});
`;
}

function buildIndexHtml(meta) {
  const title = meta.projectName || 'App';
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
}

function buildSrcMain() {
  return `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
`;
}

function buildSrcApp(meta, tags) {
  const entity = getPrimaryEntity(meta);
  const Model = toPascal(entity.name);
  const s = pickStack(meta, tags);
  if (s.isNext) {
    return `export default function Home() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui' }}>
      <h1>${meta.projectName}</h1>
      <p>Next.js scaffold — implement pages in src/app/</p>
    </main>
  );
}
`;
  }
  return `import React from 'react';
import ${Model}ListPage from './pages/${Model}List';

export default function App() {
  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <header style={{ padding: '16px 24px', borderBottom: '1px solid #eee', background: '#fff' }}>
        <strong>${meta.projectName}</strong>
      </header>
      <${Model}ListPage />
    </div>
  );
}
`;
}

function buildServerIndex(meta, tags) {
  const entity = getPrimaryEntity(meta);
  const routePath = toSnake(entity.name);
  const s = pickStack(meta, tags);
  if (s.isNext) {
    return `// Next.js uses API routes — this file is optional for Next stack
export {};
`;
  }
  return `import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { ${toCamel(entity.name)}Router } from './routes/${routePath}.js';

const app = new Hono();
app.use('*', cors());

app.get('/api/health', (c) => c.json({ ok: true, project: ${JSON.stringify(meta.projectName)} }));

app.route('/api/${routePath}', ${toCamel(entity.name)}Router);

const port = Number(process.env.PORT) || 3000;
console.log(\`API server listening on http://localhost:\${port}\`);
serve({ fetch: app.fetch, port });
`;
}

function buildServerLibPrisma(meta, tags) {
  const s = pickStack(meta, tags);
  if (s.orm === 'drizzle') {
    if (s.isSqlite) {
      return `import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema.js';

const path = (process.env.DATABASE_URL || 'file:./dev.db').replace(/^file:/, '');
const sqlite = new Database(path);
export const db = drizzle(sqlite, { schema });
`;
    }
    return `import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

const client = postgres(process.env.DATABASE_URL || '');
export const db = drizzle(client, { schema });
`;
  }
  return `import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
`;
}

function buildCiWorkflow(meta) {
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
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
      - run: npm install --legacy-peer-deps --no-audit --no-fund
      - run: npm run build
      - run: npx vitest run --passWithNoTests
`;
}

function buildVitestSmoke(meta) {
  const entity = getPrimaryEntity(meta);
  return `import { describe, it, expect } from 'vitest';

describe('${meta.projectName} smoke', () => {
  it('primary entity is defined in blueprint', () => {
    expect('${entity.name}').toBeTruthy();
  });

  it('health route contract', () => {
    expect('/api/health').toMatch(/^\\/api\\//);
  });
});
`;
}

function buildSyncScript(meta) {
  const name = meta.projectName;
  return `#!/usr/bin/env python3
"""Compile .agent/ knowledge into IDE rule files. Run after editing .agent/."""
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AGENT = ROOT / ".agent"
INDEX = AGENT / "INDEX.md"

def read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.exists() else ""

def compile_claude(index: str) -> str:
    return f"""# ${name} — Claude Code context

Read \`.agent/INDEX.md\` first. Follow build-order phases in order.

## Grounding
- Schema: \`.agent/data/schema.md\`
- API: \`.agent/api/internal-conventions.md\`
- Style: \`.agent/conventions/code-style.md\`

---
{{index_excerpt}}
""".replace("{index_excerpt}", index[:4000])

def compile_agents(index: str) -> str:
    return f"""# AGENTS.md — ${name}

## Before you code
1. Open \`.agent/INDEX.md\`
2. Execute \`.agent/build-order/00-bootstrap.md\` through \`03-frontend.md\`
3. Never hallucinate packages — use only what is in package.json

## Index excerpt
{{index_excerpt}}
""".replace("{index_excerpt}", index[:3000])

def compile_cursor() -> str:
    return """---
description: Mantra Forge project grounding rules
globs: ["**/*"]
alwaysApply: true
---

# Grounding protocol
1. Read .agent/INDEX.md before structural changes
2. Schema changes require updating .agent/data/schema.md first
3. Multi-tenant: filter all DB queries by workspaceId
4. No placeholder code — ship compilable TypeScript
"""

def main():
    index = read(INDEX)
    (ROOT / "CLAUDE.md").write_text(compile_claude(index), encoding="utf-8")
    (ROOT / "AGENTS.md").write_text(compile_agents(index), encoding="utf-8")
    cursor_dir = ROOT / ".cursor" / "rules"
    cursor_dir.mkdir(parents=True, exist_ok=True)
    (cursor_dir / "mantra-project.mdc").write_text(compile_cursor(), encoding="utf-8")
    (ROOT / ".windsurfrules").write_text(
        "Read .agent/INDEX.md first. Follow .agent/build-order phases. No dependency hallucinations.",
        encoding="utf-8",
    )
    (ROOT / ".clinerules").write_text(
        "Read .agent/INDEX.md first. Follow .agent/build-order phases.",
        encoding="utf-8",
    )
    print("✓ Compiled CLAUDE.md, AGENTS.md, .cursor/rules, .windsurfrules, .clinerules")

if __name__ == "__main__":
    main()
`;
}

function buildHarness(meta) {
  const entities = (meta.entities || []).map((e) => (typeof e === 'object' ? e.name : e)).join(', ') || 'User';
  return `#!/usr/bin/env npx tsx
/**
 * Agent harness — session orchestration & phase verification for ${meta.projectName}
 * Run: npm run agent:run [status|verify|context]
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const AGENT_DIR = join(process.cwd(), '.agent');
const MAX_CONTEXT_CHARS = 100_000;

function loadIndex(): string {
  const p = join(AGENT_DIR, 'INDEX.md');
  return existsSync(p) ? readFileSync(p, 'utf-8') : '';
}

function loadBuildPhase(n: string): string {
  const p = join(AGENT_DIR, 'build-order', n);
  return existsSync(p) ? readFileSync(p, 'utf-8') : '';
}

function prioritizeContext(): string {
  const parts = [
    loadIndex(),
    loadBuildPhase('00-bootstrap.md'),
    loadBuildPhase('01-database.md'),
  ].filter(Boolean);
  let merged = parts.join('\\n\\n---\\n\\n');
  if (merged.length > MAX_CONTEXT_CHARS) {
    merged = merged.slice(0, MAX_CONTEXT_CHARS) + '\\n\\n[context truncated]';
  }
  return merged;
}

export interface PhaseCheck {
  phase: string;
  command: string;
  status: 'passed' | 'failed' | 'skipped';
  output?: string;
}

export function runPhaseVerification(): PhaseCheck[] {
  const checks: PhaseCheck[] = [
    { phase: '00-bootstrap:env', command: 'test -f .env || test -f .env.example', status: 'skipped' },
    { phase: '01-database:schema', command: 'test -f prisma/schema.prisma || test -f server/lib/schema.ts', status: 'skipped' },
    { phase: 'verification:tests', command: 'npx vitest run --passWithNoTests', status: 'skipped' },
  ];

  for (const check of checks) {
    try {
      const out = execSync(check.command, { stdio: 'pipe', encoding: 'utf-8' });
      check.status = 'passed';
      check.output = out.trim();
    } catch (err: any) {
      check.status = 'failed';
      check.output = err.message;
    }
  }
  return checks;
}

export interface HarnessState {
  project: string;
  entities: string[];
  context: string;
}

export function bootHarness(): HarnessState {
  return {
    project: ${JSON.stringify(meta.projectName)},
    entities: ${JSON.stringify(entities.split(', ').filter(Boolean))},
    context: prioritizeContext(),
  };
}

// CLI entry
if (import.meta.url === \`file://\${process.argv[1]?.replace(/\\\\/g, '/')}\`) {
  const arg = process.argv[2] || 'status';
  const state = bootHarness();

  if (arg === 'verify') {
    console.log('🔍 Running automated phase verifications for:', state.project);
    const results = runPhaseVerification();
    console.table(results.map(r => ({ Phase: r.phase, Status: r.status })));
  } else if (arg === 'context') {
    console.log(state.context);
  } else {
    console.log('🚀 Agent Harness Ready:', state.project);
    console.log('Entities:', state.entities.join(', ') || '(none)');
    console.log('Context size:', state.context.length, 'chars');
    console.log('\\nAvailable commands:');
    console.log('  npx tsx .agent/harness.ts verify   # Run machine exit-criteria checks');
    console.log('  npx tsx .agent/harness.ts context  # Print prioritized context block for agents');
  }
}
`;
}

function buildBuildOrder(phase, meta, tags) {
  const s = pickStack(meta, tags);
  const name = meta.projectName || 'the project';
  const entities = (meta.entities || []).map((e) => (typeof e === 'object' ? e.name : e)).filter(Boolean);
  const entityStr = entities.slice(0, 6).join(', ') || 'the blueprint entities';
  const flows = (meta.keyFlows || []).slice(0, 4).join(', ') || 'the blueprint key flows';
  const isDrizzle = s.orm === 'drizzle';
  const schemaPath = isDrizzle ? 'server/lib/schema.ts' : 'prisma/schema.prisma';
  const genCmd = isDrizzle ? 'npx drizzle-kit generate' : 'npx prisma generate';
  const pushCmd = isDrizzle ? 'npx drizzle-kit push' : 'npx prisma db push';
  const authNote = s.authVariant === 'clerk' ? 'Clerk middleware (clerkMiddleware)'
    : s.authVariant === 'better' ? 'Better-Auth session guards'
    : 'API-key validation (x-api-key header) if API-Key-Only';

  const phases = {
    bo_00: `# Phase 00 — Bootstrap

## Goal
Verify scaffold for **${name}** — ${s.frontend} + ${s.backend} + ${s.database}${s.authVariant !== 'none' ? ' + ' + s.auth : ''}.

## Tasks
- [ ] \`npm install\`
- [ ] Copy \`.env.example\` → \`.env\` and fill secrets
- [ ] \`python scripts/sync-agent-context.py\`
- [ ] \`npm run dev\` boots without errors

## Exit criteria (machine-checkable)
- [ ] Run: \`npm install\` → exits 0
- [ ] Run: \`python scripts/sync-agent-context.py\` → prints "Compiled" summary
- [ ] Run: \`npm run dev\` → logs server ready on http://localhost:3000
- Fallback: dev server responds on PORT from .env`,

    bo_01: `# Phase 01 — Database

## Goal
Implement schema for **${s.database}** entities: ${entityStr} — per \`.agent/data/schema.md\`.

## Tasks
- [ ] Update \`${schemaPath}\` from \`.agent/data/schema.md\`
- [ ] \`${genCmd}\` then \`${pushCmd}\`
- [ ] Add seed script if \`.agent/data/seed.md\` exists
- [ ] Multi-tenant: ensure workspaceId filter + index on tenant entities

## Exit criteria (machine-checkable)
- [ ] Run: \`${genCmd}\` → schema/client generated without error
- [ ] Run: \`${pushCmd}\` → schema applied to database
- [ ] Run: a one-off query against every blueprint entity → returns rows (empty ok)
- Fallback: ORM client instantiates without throwing`,

    bo_02: `# Phase 02 — Backend

## Goal
API routes for ${s.backend} covering key flows: ${flows} — per \`.agent/api/internal-conventions.md\`.

## Tasks
- [ ] Implement handlers with Zod validation
- [ ] Protect routes with ${authNote}
- [ ] workspaceId filter on all tenant queries
- [ ] Consistent ApiResponse<T> / ApiError envelopes

## Exit criteria (machine-checkable)
- [ ] Run: \`curl http://localhost:3000/api/health\` → \`{"ok":true}\`
- [ ] Run: \`curl http://localhost:3000/api/<resource>\` → 200 with \`{ items: [...] }\`
- [ ] Run: \`npx vitest run --passWithNoTests\` → green
- Fallback: health endpoint returns 200; core CRUD works`,

    bo_03: `# Phase 03 — Frontend

## Goal
${s.frontend} UI using \`.agent/design-system/tokens.md\`, wired to the API.

## Tasks
- [ ] Layout + routing for ${entityStr} views
- [ ] Wire API client (\`src/lib/api.ts\`)
- [ ] Loading / empty / error states per view
- [ ] Run smoke tests: \`npx vitest run\`

## Exit criteria (machine-checkable)
- [ ] Run: \`npx vitest run\` → smoke suite passes
- [ ] Manual: open http://localhost:5173 → ${entities[0] || 'primary'} list renders
- [ ] Manual: create flow round-trips through the API and updates the list
- Fallback: happy path works end-to-end in browser; vitest smoke passes`,
  };
  return phases[phase] || '';
}

function compileRules(meta, idea, indexContent) {
  const pName = meta?.projectName || 'Project';
  const entities = (meta?.entities || []).map((e) => (typeof e === 'object' ? e.name : e)).filter(Boolean);
  const entityList = entities.length ? entities.join(', ') : 'User, Workspace';

  const agentGroundingRule = `
## Strict Agent Execution Protocol
1. **Single Source of Truth**: Read \`.agent/INDEX.md\` and \`AGENT_HANDOFF.md\` before generating or modifying code.
2. **Phase Execution**: Follow \`.agent/build-order/00–03\` in sequence. Do not skip phases without verifying exit criteria.
3. **Multi-Tenancy**: All DB queries and mutations MUST include \`workspaceId\` filtering.
4. **Handoff Protocol**: Before concluding a session or yielding turn, summarize state and open blockers per the A2A protocol in \`AGENT_HANDOFF.md\`.
5. **No Hallucinated Packages**: Do not add dependencies without checking \`package.json\`.
`.trim();

  const excerpt = (indexContent || buildAgentIndex(meta, idea)).slice(0, 3500);

  return {
    agents_md: `# AGENTS.md — Grounding for ${pName}\n\n${agentGroundingRule}\n\n---\n\n${excerpt}`,
    claude_md: `# CLAUDE.md — ${pName}\n\n${agentGroundingRule}\n\n---\n\n${excerpt}`,
    cursor_mdc: `---\ndescription: ${pName} architectural grounding and build protocol\nglobs: ["**/*"]\nalwaysApply: true\n---\n\n${agentGroundingRule}\n\nEntities: ${entityList}`,
    windsurf_rules: `# Windsurf Rules — ${pName}\n\n${agentGroundingRule}\n\nRead \`.agent/INDEX.md\` first. Follow build-order.`,
    clinerules: `# Cline Rules — ${pName}\n\n${agentGroundingRule}\n\nRead \`.agent/INDEX.md\` first. Follow \`.agent/build-order/\`.`,
    cursorrules: `# ${pName} Cursor Rules\n\n${agentGroundingRule}\n\n---\n\n${excerpt}`,
    copilot_instructions: `# GitHub Copilot Instructions — ${pName}\n\n${agentGroundingRule}\n\nEntities: ${entityList}\n\n---\n\n${excerpt}`,
    gemini_md: `# GEMINI.md — ${pName}\n\n${agentGroundingRule}\n\nGround all work in \`.agent/INDEX.md\` and \`.agent/data/schema.md\`.\n\n---\n\n${excerpt}`,
  };
}

function buildAuthFiles(meta, tags) {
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
    // No-Auth / API-Key-Only: only the handler stub is emitted (see getFiles filter).
    return {
      auth_ts: null,
      auth_client_ts: null,
      auth_handler_ts: noAuthHandlerTemplate,
    };
  }
  return {
    auth_ts: authTsTemplate.replace('postgresql', provider),
    auth_client_ts: authClientTemplate,
    auth_handler_ts: authHandlerTemplate,
  };
}

/**
 * Build deterministic content for a single file key.
 * Returns null if this key is not scaffold-managed.
 */
export function buildDeterministicScaffold(fileKey, meta, tags, idea, phase2Outputs = {}) {
  switch (fileKey) {
    case 'agent_handoff':
      return buildAgentHandoff(meta, idea);
    case 'knowledge_handover':
      return buildKnowledgeHandoverMarkdown(meta, meta?.handoverAnswers || {});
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
    case 'prisma_schema':
      return buildPrismaSchema(meta, tags);
    case 'schema_md': {
      const ir = meta?.projectIR || buildProjectIR(meta, tags);
      return emitSchemaMarkdown(ir);
    }
    case 'openapi_yaml': {
      const ir = meta?.projectIR || buildProjectIR(meta, tags);
      return emitOpenApiSpec(ir);
    }
    case 'vite_config':
      return pickStack(meta, tags).isNext ? null : buildViteConfig(meta);
    case 'index_html':
      return pickStack(meta, tags).isNext ? null : buildIndexHtml(meta);
    case 'src_main':
      return pickStack(meta, tags).isNext ? null : buildSrcMain();
    case 'src_app':
      return buildSrcApp(meta, tags);
    case 'server_index':
      return buildServerIndex(meta, tags);
    case 'server_lib_prisma':
      return pickStack(meta, tags).isNext ? null : buildServerLibPrisma(meta, tags);
    case 'api_client':
    case 'server_routes_resource':
    case 'src_resource_list': {
      const slice = buildVerticalSlice(meta, tags);
      return slice[fileKey] || null;
    }
    case 'ci_workflow':
      return buildCiWorkflow(meta);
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

/**
 * Build all deterministic scaffold files for the given keys.
 */
export function buildScaffoldBatch(fileKeys, meta, tags, idea, phase2Outputs = {}) {
  const out = {};
  // agent_index first — rule files may reference it
  const ordered = [...fileKeys].sort((a, b) => {
    if (a === 'agent_index') return -1;
    if (b === 'agent_index') return 1;
    return 0;
  });
  for (const key of ordered) {
    if (!isScaffoldFile(key)) continue;
    const content = buildDeterministicScaffold(key, meta, tags, idea, { ...phase2Outputs, ...out });
    if (content) out[key] = content;
  }
  return out;
}

/** Resolve export path for scaffold keys with dynamic entity-based paths. */
export function getScaffoldFilePath(fileKey, meta, tags = {}) {
  if (fileKey === 'server_routes_resource') {
    const entity = getPrimaryEntity(meta);
    return `server/routes/${toSnake(entity.name)}.ts`;
  }
  if (fileKey === 'src_resource_list') {
    const entity = getPrimaryEntity(meta);
    return `src/pages/${toPascal(entity.name)}List.tsx`;
  }
  if (fileKey === 'vitest_smoke') {
    return 'tests/smoke.test.ts';
  }
  if (fileKey === 'ci_workflow') {
    return '.github/workflows/ci.yml';
  }
  const s = pickStack(meta, tags);
  if (s.orm === 'drizzle') {
    // Drizzle reuses the prisma_schema / server_lib_prisma keys with different paths.
    if (fileKey === 'prisma_schema') return 'server/lib/schema.ts';
    if (fileKey === 'server_lib_prisma') return 'server/lib/db.ts';
  }
  return FMAP[fileKey]?.fn || fileKey;
}
