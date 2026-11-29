// scripts/save-pack-to-server.mjs — posts the generated MindGraph pack to /api/packs
// so the React UI can display it in History → ResultView.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const API_BASE = process.env.API_BASE || `http://localhost:${process.env.PORT || 3000}`;
const PACK_DIR = process.env.PACK_DIR || path.resolve(ROOT, 'examples', 'mindgraph-pack');
const FMAP_INV = {
  'AGENT_HANDOFF.md': 'agent_handoff',
  '.agent/INDEX.md': 'agent_index',
  '.agent/product/product-requirements.md': 'prd',
  '.agent/architecture/stack.md': 'arch_stack',
  '.agent/architecture/folder-structure.md': 'arch_folder',
  '.agent/architecture/data-flow.md': 'arch_dataflow',
  '.agent/conventions/code-style.md': 'conv_style',
  '.agent/conventions/anti-patterns.md': 'conv_antipatterns',
  '.agent/design-system/tokens.md': 'design_tokens',
  '.agent/data/schema.md': 'schema_md',
  '.agent/data/seed.md': 'data_seed',
  '.agent/api/internal-conventions.md': 'api_conventions',
  '.agent/api/security.md': 'api_security',
  '.agent/infra/environment.md': 'infra_environment',
  '.agent/infra/deploy.md': 'infra_deploy',
  '.agent/infra/ci-cd.md': 'infra_cicd',
  '.agent/domain/glossary.md': 'domain_glossary',
  '.agent/adr/001-initial-architecture.md': 'adr_001',
  '.agent/build-order/00-bootstrap.md': 'bo_00',
  '.agent/build-order/01-database.md': 'bo_01',
  '.agent/build-order/02-backend.md': 'bo_02',
  '.agent/build-order/03-frontend.md': 'bo_03',
  'scripts/sync-agent-context.py': 'sync_script',
  'package.json': 'package_json',
  'tsconfig.json': 'tsconfig_json',
  'tailwind.config.js': 'tailwind_config',
  '.env.example': 'env_example',
  '.gitignore': 'git_ignore',
  'AGENTS.md': 'agents_md',
  'CLAUDE.md': 'claude_md',
  '.cursor/rules/mantra-project.mdc': 'cursor_mdc',
  '.windsurfrules': 'windsurf_rules',
  '.clinerules': 'clinerules',
  '.cursorrules': 'cursorrules',
  '.github/copilot-instructions.md': 'copilot_instructions',
  'GEMINI.md': 'gemini_md',
  '.agent/skills/session-orchestration.skill.md': 'session_md',
  '.agent/harness.ts': 'harness_ts',
  '.agent/mcp-server.ts': 'mcp_server',
  '.agent/rag.ts': 'rag_ts',
  '.generated-code/auth.ts': 'auth_ts',
  '.generated-code/auth-client.ts': 'auth_client_ts',
  '.generated-code/auth-handler.ts': 'auth_handler_ts',
  'prisma/schema.prisma': 'prisma_schema',
  'vite.config.ts': 'vite_config',
  'index.html': 'index_html',
  'src/main.tsx': 'src_main',
  'src/App.tsx': 'src_app',
  'server/index.ts': 'server_index',
  'server/lib/prisma.ts': 'server_lib_prisma',
  'src/lib/api.ts': 'api_client',
  'server/routes/resource.ts': 'server_routes_resource',
  'src/pages/ResourceList.tsx': 'src_resource_list',
  '.github/workflows/ci.yml': 'ci_workflow',
  'tests/smoke.test.ts': 'vitest_smoke',
};

// 1. Authenticate
const authRes = await fetch(`${API_BASE}/api/admin/verify-totp`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@mantra.com', code: 'MantraForge2026!' }),
});
const authData = await authRes.json();
if (!authRes.ok) throw new Error(`Auth failed: ${authData.error}`);
const cookie = authData.signedToken || authData.token;
console.log('[auth] ok');

// 2. Read all pack files
const files = {};
function walk(dir, base = '') {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    if (statSync(full).isDirectory()) {
      walk(full, rel);
    } else {
      if (name === '_manifest.json') continue;
      const key = FMAP_INV[rel];
      if (key) {
        files[key] = readFileSync(full, 'utf-8');
      } else {
        console.warn(`[skip] no FMAP entry for ${rel}`);
      }
    }
  }
}
walk(PACK_DIR);
console.log(`[files] ${Object.keys(files).length} files mapped`);

// 3. POST to /api/packs
const idea = `A note-taking app called MindGraph that recalls users' memories based on their inputs and connects notes that are logically and conceptually related. Target users: people with ADHD who constantly think about random things but have difficulty recalling memories.`;

const res = await fetch(`${API_BASE}/api/packs`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    Cookie: `better-auth.session_token=${cookie}`,
  },
  body: JSON.stringify({
    projectName: 'MindGraph',
    oneLiner: "ADHD-friendly note-taking app that recalls memories and connects related notes",
    mode: 'app',
    idea,
    preferences: 'Frontend: React + Vite; Database: PostgreSQL + Prisma; Auth: Better Auth; Deploy: Render',
    branch: 'main',
    files,
  }),
});
const data = await res.json();
if (!res.ok) {
  console.error(`[save] failed: HTTP ${res.status}`, data);
  process.exit(1);
}
console.log(`[save] pack id: ${data.pack.id}`);
console.log(`[save] pack files: ${data.pack.files.length}`);
console.log(`[done] Open History in the UI to view the MindGraph pack`);
