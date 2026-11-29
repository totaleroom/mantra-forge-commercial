/**
 * Paper Test Runner: Generate Mantra AI Dashboard (Aura Desk) Context Pack
 * Using Mantra Forge's isomorphic Forge & Scaffold Engine.
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Mock browser globals for isomorphic execution
globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
globalThis.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {},
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const scaffold = await import(path.resolve(ROOT, 'src/lib/scaffoldEngine.js'));
const { buildScaffoldBatch } = scaffold;

const projectIR = await import(path.resolve(ROOT, 'src/lib/projectIR.js'));
const { buildProjectIR, emitPrismaSchema, emitSchemaMarkdown } = projectIR;

const OUT_DIR = path.resolve(ROOT, 'examples', 'aura-desk-pack');

const IDEA = `What are you building?
Aura Desk — A WhatsApp-first AI Control Plane & Customer Relationship Suite for Indonesian businesses.
Features automated triage, knowledge base RAG, multi-tenant human inbox handover, customer CRM, and webhook orchestration.

Who is it for?
Indonesian businesses, customer support teams, and sales teams that operate primarily over WhatsApp and need 24/7 AI-first responses backed by strict human escalation.

Core features (MVP):
• Real-time WhatsApp Webhook Ingestion (GoWA / Evolution integration with HMAC verification and <200ms ACK)
• AI Triage & Response Pipeline (RAG with pgvector embeddings, business hours check, prompt injection defense, and persona switching)
• Omnichannel Operator Inbox (Live chat thread, quick canned responses, manual takeover with bot suppression, customer note tags)
• Knowledge Base Hub (Document upload, PDF/Text chunking, embedding generation via pgvector, and citation verification)
• Multi-tenant Tenant Isolation (Scoped organization workspaces, team role permissions: owner, admin, agent)
• CRM & Contact Management (WhatsApp JID tracking, contact custom fields, lead scoring, deal pipelines)

Data & API notes:
• Entities: Tenant, User, Contact, Conversation, Message, KnowledgeDocument, DocumentChunk, BotConfig, JobQueue
• Database: PostgreSQL with Prisma ORM + pgvector for semantic chunk search
• Backend: Next.js 15 App Router / Hono + Better Auth session management
• Cache & Queues: Redis / BullMQ for async AI replies
• Deployment: Docker Container / Render / Coolify VPS`;

const TAGS = {
  scale: ['1k-10k'],
  appType: ['SaaS'],
  money: ['Subscription'],
  targetIde: ['All IDEs'],
  database: ['PostgreSQL', 'Prisma'],
  backend: ['Next.js App Router'],
  deployment: ['Docker / Container'],
  auth: ['Better Auth'],
  aiFrame: ['Direct API Call'],
  caching: ['Redis Cache'],
  apiProto: 'REST API',
  stateMgmt: 'Zustand',
  frontend: ['React + Vite'],
  uiLibrary: ['Shadcn/UI', 'Framer Motion'],
  formValid: ['Zod', 'React Hook Form'],
  tooling: ['ESLint + Prettier'],
};

const META = {
  projectName: 'Aura Desk',
  tagline: 'WhatsApp-First AI Control Plane & Operator Suite',
  summary: 'Enterprise WhatsApp AI automation with RAG, operator inbox, and multi-tenant CRM.',
  primaryColor: '#FF4400',
  techStack: {
    framework: 'React + Vite',
    backend: 'Next.js App Router',
    database: 'PostgreSQL + Prisma',
    auth: 'Better Auth',
    styling: 'Tailwind CSS',
    orm: 'prisma',
  },
  entities: [
    { name: 'Tenant', plural: 'tenants', fields: [{ name: 'name', type: 'string' }, { name: 'slug', type: 'string' }] },
    { name: 'User', plural: 'users', fields: [{ name: 'email', type: 'string' }, { name: 'role', type: 'string' }] },
    { name: 'Contact', plural: 'contacts', fields: [{ name: 'phone', type: 'string' }, { name: 'name', type: 'string' }] },
    { name: 'Conversation', plural: 'conversations', fields: [{ name: 'status', type: 'string' }, { name: 'unreadCount', type: 'number' }] },
    { name: 'Message', plural: 'messages', fields: [{ name: 'body', type: 'string' }, { name: 'fromMe', type: 'boolean' }] },
    { name: 'KnowledgeDocument', plural: 'documents', fields: [{ name: 'title', type: 'string' }, { name: 'status', type: 'string' }] },
    { name: 'BotConfig', plural: 'botConfigs', fields: [{ name: 'persona', type: 'string' }, { name: 'active', type: 'boolean' }] },
  ],
};

console.log('Generating Project IR...');
const ir = buildProjectIR(META, TAGS);
META.projectIR = ir;

console.log('Building Deterministic Scaffold Batch...');
const fileKeys = [
  'agent_handoff',
  'agent_index',
  'package_json',
  'tsconfig_json',
  'git_ignore',
  'env_example',
  'sync_script',
  'knowledge_handover',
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
];

const generated = buildScaffoldBatch(fileKeys, META, TAGS, IDEA);

// Emit schema files from IR
generated['schema_prisma'] = emitPrismaSchema(ir);
generated['schema_md'] = emitSchemaMarkdown(ir);

// Write to OUT_DIR
fs.mkdirSync(OUT_DIR, { recursive: true });

const FILE_MAP = {
  agent_handoff: 'AGENT_HANDOFF.md',
  agent_index: '.agent/INDEX.md',
  agents_md: 'AGENTS.md',
  claude_md: 'CLAUDE.md',
  cursorrules: '.cursorrules',
  cursor_mdc: '.cursor/rules/project.mdc',
  clinerules: '.clinerules',
  windsurf_rules: '.windsurfrules',
  schema_prisma: 'prisma/schema.prisma',
  schema_md: '.agent/data/schema.md',
  package_json: 'package.json',
  tsconfig_json: 'tsconfig.json',
  git_ignore: '.gitignore',
  env_example: '.env.example',
  sync_script: 'scripts/sync-agent-context.py',
  knowledge_handover: '.agent/handover/KNOWLEDGE_TRANSFER.md',
  bo_00: '.agent/build-order/00-bootstrap.md',
  bo_01: '.agent/build-order/01-database.md',
  bo_02: '.agent/build-order/02-backend.md',
  bo_03: '.agent/build-order/03-frontend.md',
};

console.log(`Writing artifacts to ${OUT_DIR}...`);
for (const [key, content] of Object.entries(generated)) {
  const relPath = FILE_MAP[key] || `${key}.txt`;
  const absPath = path.join(OUT_DIR, relPath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, content, 'utf8');
  console.log(`✓ Generated ${relPath} (${content.length} chars)`);
}

console.log('\n--- VERIFICATION OF GENERATED ARTIFACTS ---');

// 1. Verify Python sync script syntax
import { execSync } from 'child_process';
try {
  execSync(`python3 -m py_compile ${path.join(OUT_DIR, 'scripts/sync-agent-context.py')}`);
  console.log('✓ Python sync script: Syntax Check PASSED');
} catch (e) {
  console.error('✗ Python sync script check FAILED:', e.message);
  process.exit(1);
}

// 2. Verify Prisma schema
try {
  execSync(`DATABASE_URL="postgresql://user:pass@localhost:5432/aura_db" npx prisma validate --schema ${path.join(OUT_DIR, 'prisma/schema.prisma')}`);
  console.log('✓ Prisma schema: Validation PASSED');
} catch (e) {
  console.error('✗ Prisma schema validation FAILED:', e.message);
  process.exit(1);
}

// 3. Verify JSON files
const pkg = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'package.json'), 'utf8'));
const ts = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'tsconfig.json'), 'utf8'));
console.log(`✓ package.json & tsconfig.json: Valid JSON (scripts: ${Object.keys(pkg.scripts || {}).join(', ')})`);

console.log('\nAll Paper Test Verifications PASSED 100%!');
