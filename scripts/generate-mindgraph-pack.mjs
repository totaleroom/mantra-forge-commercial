// scripts/generate-mindgraph-pack.mjs
//
// Directly drives Mantra Forge's actual generation pipeline (forgeEngine +
// scaffoldEngine + chatbot API) to produce a context pack for the MindGraph
// note-taking app. The LLM calls go through the chatbot route with
// apiKey=LOCAL_AGENT_TAKEOVER, which writes request files to
// node_modules/.agents/ and waits for response files. An external agent
// (Claude, the "Frontier" model) reads each request, generates a response,
// and writes the response file. This script just orchestrates the pipeline.
//
// Run with: node scripts/generate-mindgraph-pack.mjs

import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Shim browser globals so the app's modules load cleanly in Node.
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

// Import the app's actual generation logic.
const forge = await import(path.resolve(ROOT, 'src/lib/forgeEngine.js'));
const {
  FORGE_META_SYS,
  FORGE_PERSONA,
  EXPERT_PROMPTS,
  buildMetaPrompt,
  buildFilePrompt,
  getFiles,
} = forge;

const scaffold = await import(path.resolve(ROOT, 'src/lib/scaffoldEngine.js'));
const { isScaffoldFile, buildScaffoldBatch } = scaffold;

const stack = await import(path.resolve(ROOT, 'src/lib/stackResolver.js'));
const { resolveStack } = stack;

const cfg = await import(path.resolve(ROOT, 'src/data/configConstants.js'));
const { FMAP } = cfg;

const API_BASE = process.env.API_BASE || `http://localhost:${process.env.PORT || 3000}`;
const OUT_DIR = process.env.OUT_DIR || path.resolve(ROOT, 'examples', 'mindgraph-pack');

// ────────────────────────────────────────────────────────────────────────────
// MindGraph product idea (verbatim from the user's request)
// ────────────────────────────────────────────────────────────────────────────
const MINDGRAPH_IDEA = `What are you building?
A note-taking app called MindGraph that recalls users' memories based on their inputs and connects notes that are logically and conceptually related.

Who is it for?
People with ADHD who constantly think about random things but have difficulty recalling memories — they capture dozens of fragmented thoughts a day but lose the threads.

Core features (MVP):
• Zero-friction capture — quick text, voice, and image notes from a mobile + web app
• AI memory recall — semantic + conceptual graph search that surfaces the most relevant past notes when the user searches or asks a question
• Auto-link related notes — build a knowledge graph of concept relationships, surfacing connections the user might otherwise forget
• Daily "memory recall" session — proactive resurfacing of forgotten notes based on time, context, and related concepts
• Graph visualization — interactive per-user graph of note clusters and concept relationships to support memory consolidation
• ADHD-friendly UX — calm, low-noise interface with gentle focus mode and reminder nudges

Data & API notes (optional):
• Entities: User, Note, Concept, ConceptLink, RecallSession, Embedding
• Auth: Better Auth with email/password + passkeys
• Database: PostgreSQL with Prisma + pgvector for semantic search; graph relations for concept links
• AI: OpenAI text-embedding-3-large for embeddings, Whisper for voice transcription, GPT-4o-mini for concept extraction
• Deployment: Render (web service + managed Postgres)`;

// Stack tags — aligned with the user's idea (React + Vite + Postgres + Better Auth + Render).
const MINDGRAPH_TAGS = {
  scale: ['< 100 users'],
  appType: ['SaaS'],
  money: ['Freemium'],
  targetIde: ['All IDEs'],
  database: ['PostgreSQL', 'Prisma'],
  backend: ['Hono'],
  deployment: ['Render'],
  auth: ['Better Auth'],
  aiFrame: ['Direct API Call'],
  caching: ['None'],
  apiProto: 'REST API',
  stateMgmt: 'Zustand',
  frontend: ['React + Vite'],
  uiLibrary: ['Shadcn/UI', 'Framer Motion'],
  formValid: ['Zod', 'React Hook Form'],
  tooling: ['ESLint + Prettier'],
};

// ────────────────────────────────────────────────────────────────────────────
// Auth + LLM call helpers
// ────────────────────────────────────────────────────────────────────────────

async function authenticate() {
  const res = await fetch(`${API_BASE}/api/admin/verify-totp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@mantra.com', code: 'MantraForge2026!' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Auth failed: ${data.error || res.status}`);
  // The signed token is also returned in the JSON body for explicit cookie use.
  const token = data.signedToken || data.token;
  if (!token) throw new Error('No signedToken in verify-totp response');
  return token;
}

async function callAI(cookie, systemPrompt, userPrompt, maxTokens = 4000, label = '') {
  const t0 = Date.now();
  const res = await fetch(`${API_BASE}/api/chatbot/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `better-auth.session_token=${cookie}`,
    },
    body: JSON.stringify({
      providerId: 'openai',
      model: 'claude-frontier-test',
      apiKey: 'LOCAL_AGENT_TAKEOVER',
      customBase: '',
      systemPrompt,
      userPrompt,
      maxTokens,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`[${label}] HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const text = await res.text();
  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`  ✓ ${label} (${text.length} chars, ${dt}s)`);
  return text;
}

// ────────────────────────────────────────────────────────────────────────────
// Main pipeline — mirrors GenerationContext.jsx startGeneration()
// ────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== MindGraph context pack generation ===');
  console.log(`API: ${API_BASE}`);
  console.log(`Out: ${OUT_DIR}`);
  console.log();

  // 1. Authenticate
  const cookie = await authenticate();
  console.log('[auth] admin session established');
  console.log();

  // 2. Resolve stack
  const mode = 'app';
  const resolved = resolveStack(mode, MINDGRAPH_TAGS, MINDGRAPH_IDEA);
  const tags = { ...resolved.tags, _stackSummary: resolved.summary };
  console.log('[stack] resolved:');
  for (const s of resolved.summary) {
    console.log(`  ${s.layer.padEnd(10)} → ${s.choice}  (${s.reason})`);
  }
  console.log();

  // 3. Get the list of active files for this mode + stack
  const activeFiles = getFiles(mode, tags);
  console.log(`[files] ${activeFiles.length} active files for mode='${mode}'`);
  console.log();

  // ── Phase 1: Blueprint Architect ──────────────────────────────────────────
  console.log('[phase 1] Blueprint Architect → generating project metadata JSON...');
  const metaRaw = await callAI(
    cookie,
    FORGE_META_SYS,
    buildMetaPrompt(MINDGRAPH_IDEA, mode, tags),
    3000,
    'blueprint'
  );
  let meta;
  try {
    const clean = metaRaw.replace(/```json|```/g, '').trim();
    const match = clean.match(/\{[\s\S]*\}/);
    meta = match ? JSON.parse(match[0]) : {};
  } catch (e) {
    console.error('[phase 1] meta JSON parse failed, using fallback:', e.message);
    meta = {};
  }
  meta = {
    projectName: 'MindGraph',
    oneLiner: "ADHD-friendly note-taking app that recalls memories and connects related notes",
    appType: 'SaaS',
    isMultiTenant: true,
    isAgent: false,
    techStack: {
      framework: tags.frontend?.[0] || 'React + Vite',
      language: 'TypeScript',
      database: (tags.database || []).join(' + '),
      auth: (tags.auth || []).join(', '),
      hosting: (tags.deployment || []).join(', '),
      backend: tags.backend,
      apiProto: tags.apiProto,
      stateMgmt: tags.stateMgmt,
      caching: (tags.caching || []).join(', '),
      uiLibrary: (tags.uiLibrary || []).join(', '),
      formValidation: (tags.formValid || []).join(', '),
      tooling: (tags.tooling || []).join(', '),
      cooperativeEngine: 'Architect+SRE+Security+QA',
    },
    entities: ['User', 'Note', 'Concept', 'ConceptLink', 'RecallSession', 'Embedding'],
    roles: ['admin', 'member'],
    coreFeatures: [
      'Zero-friction note capture (text/voice/image)',
      'AI memory recall (semantic + conceptual graph search)',
      'Auto-link related notes',
      'Daily memory recall session',
      'Graph visualization',
      'ADHD-friendly focus mode + reminders',
    ],
    externalIntegrations: ['OpenAI Embeddings', 'Whisper', 'GPT-4o-mini'],
    pricingModel: 'Freemium',
    keyFlows: ['Authentication', 'Note Capture', 'Memory Recall', 'Daily Resurface'],
    constraints: [
      'Multi-tenant workspaceId isolation',
      'pgvector for semantic search',
      'Better Auth HMAC-SHA256 signed sessions',
      'Render deployment target',
    ],
    vpsSpec: '2vCPU/4GB',
    ...meta,
  };
  console.log(`[phase 1] project: ${meta.projectName} | ${meta.oneLiner}`);
  console.log(`[phase 1] entities: ${meta.entities.join(', ')}`);
  console.log();

  const gen = {};

  // ── Phase 1.5: Deterministic scaffold (templates, no LLM) ─────────────────
  const scaffoldKeys = activeFiles.map((f) => f.key).filter(isScaffoldFile);
  Object.assign(gen, buildScaffoldBatch(scaffoldKeys, meta, tags, MINDGRAPH_IDEA));
  console.log(`[scaffold] ${Object.keys(gen).length} runnable boilerplate files (templates, no LLM)`);
  console.log();

  // ── Phase 2: Specialist Experts (parallel LLM) ────────────────────────────
  const phase2Files = activeFiles.filter((f) => f.phase === 2 && !gen[f.key]);
  console.log(`[phase 2] Specialist Experts → ${phase2Files.length} knowledge docs in parallel...`);
  const phase2Results = await Promise.allSettled(
    phase2Files.map(async (file) => {
      const expertPrompt = EXPERT_PROMPTS[file.expertRole] || FORGE_PERSONA;
      try {
        const content = await callAI(
          cookie,
          expertPrompt,
          buildFilePrompt(file.key, meta, MINDGRAPH_IDEA, tags, null),
          file.maxT || 4000,
          file.fn
        );
        return [file.key, content];
      } catch (err) {
        console.error(`  ❌ ${file.fn}: ${err.message}`);
        throw err;
      }
    })
  );
  for (const r of phase2Results) {
    if (r.status === 'fulfilled') gen[r.value[0]] = r.value[1];
  }
  console.log(`[phase 2] done — ${phase2Results.filter((r) => r.status === 'fulfilled').length}/${phase2Files.length} succeeded`);
  console.log();

  // Refresh IDE rule files now that Phase 2 knowledge docs exist
  const ruleKeys = ['agents_md', 'claude_md', 'cursor_mdc', 'windsurf_rules', 'clinerules'];
  Object.assign(gen, buildScaffoldBatch(ruleKeys, meta, tags, MINDGRAPH_IDEA, gen));
  console.log(`[rules] refreshed ${ruleKeys.length} IDE rule files from Phase 2 outputs`);
  console.log();

  // ── Phase 3: Context Synthesizer (parallel LLM, sees Phase 2 outputs) ─────
  const phase3Files = activeFiles.filter((f) => (f.phase === 3 || !f.phase) && !gen[f.key]);
  console.log(`[phase 3] Context Synthesizer → ${phase3Files.length} context files in parallel...`);
  const phase2Outputs = {};
  for (const file of phase2Files) {
    if (gen[file.key]) phase2Outputs[file.key] = gen[file.key];
  }
  const phase3Results = await Promise.allSettled(
    phase3Files.map(async (file) => {
      const expertPrompt = EXPERT_PROMPTS[file.expertRole] || FORGE_PERSONA;
      try {
        const content = await callAI(
          cookie,
          expertPrompt,
          buildFilePrompt(file.key, meta, MINDGRAPH_IDEA, tags, null, phase2Outputs),
          file.maxT || 4000,
          file.fn
        );
        return [file.key, content];
      } catch (err) {
        console.error(`  ❌ ${file.fn}: ${err.message}`);
        throw err;
      }
    })
  );
  for (const r of phase3Results) {
    if (r.status === 'fulfilled') gen[r.value[0]] = r.value[1];
  }
  console.log(`[phase 3] done — ${phase3Results.filter((r) => r.status === 'fulfilled').length}/${phase3Files.length} succeeded`);
  console.log();

  // ── Save all generated files to artifacts ─────────────────────────────────
  mkdirSync(OUT_DIR, { recursive: true });
  const savedPaths = [];
  for (const [key, content] of Object.entries(gen)) {
    const file = FMAP[key];
    if (!file) continue;
    const filePath = path.join(OUT_DIR, file.fn);
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
    savedPaths.push(file.fn);
  }

  // Save a manifest
  const manifest = {
    projectName: meta.projectName,
    oneLiner: meta.oneLiner,
    mode,
    stackSummary: resolved.summary,
    tags,
    meta,
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(gen).length,
    files: savedPaths,
  };
  writeFileSync(path.join(OUT_DIR, '_manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(`=== DONE ===`);
  console.log(`Saved ${Object.keys(gen).length} files to ${OUT_DIR}`);
  console.log(`Manifest: ${path.join(OUT_DIR, '_manifest.json')}`);
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
