/** Seed content for platform documentation, wiki, and learning center. */

export type SeedDocPage = {
  slug: string;
  title: string;
  category: "operations" | "wiki" | "learning-center";
  audience: "all" | "team" | "admin";
  sortOrder: number;
  content: string;
};

export type SeedChangelog = {
  version: string;
  title: string;
  category: "release" | "feature" | "fix" | "docs";
  body: string;
  publishedAt?: string;
};

export const SEED_DOC_PAGES: SeedDocPage[] = [
  {
    slug: "team-tier-overview",
    title: "Team Tier Overview",
    category: "operations",
    audience: "team",
    sortOrder: 0,
    content: `# Team Tier — Platform Operations Guide

Mantra Forge sells **Free** and **Team** only (\`landingCopy.js\`). **Team** (~$8.80/mo on landing) unlocks the full context engine: LLM AI Pick, tag pills, Golden Paths, Ayu Architect, Project IR schema sync, MCP console, self-learning harness, and cloud pack history.

## What Team includes

| Capability | Team | Free |
|------------|------|------|
| Files per generation | Full pack (~25–35) + harness | 5 preview files |
| Stack selection | LLM AI Pick + Golden Paths + Customize pills | Heuristic AI Pick (\`stackResolver.js\`) only |
| Ayu Architect | ✅ (single CTA in Configure Environment) | ❌ |
| Project IR (schema.md + prisma sync) | ✅ | ❌ |
| MCP SSE server | ✅ | ❌ |
| Collaboration branches | ✅ | ❌ |
| Pack history (cloud) | ✅ 3-day | Local only (3-day) |
| Self-learning harness | ✅ | ❌ |
| Telemetry CI docs | ✅ | ❌ |
| CI workflow file (\`.github/workflows/ci.yml\`) | ✅ | ❌ |
| Settings → Monitoring (health + local audit) | ✅ | ✅ (read-only health) |

> Legacy \`pro\` in code maps to the **team** engine bucket — not a separate product tier.

## Admin responsibilities

As a **workspace admin** or **superadmin**, you operate:

1. **BYOK provider keys** — Settings → Workspace → AI providers; keys stay client-side only.
2. **MCP tokens** — Settings → Integrations → MCP server; rotate on offboarding.
3. **Pack history** — synced via \`/api/packs\` when \`packHistory\` is enabled (Team); **3-day** TTL (same as local IndexedDB).
4. **Tier feature flags** — superadmin override via Settings → Superadmin → Engine & dev flags.
5. **Health & audit** — Settings → Monitoring → System health (\`/api/health\`) and Local pack audit (\`loadIdx\` / 3-day prune).

## Recommended workflow

\`\`\`
Describe idea → AI Pick stack → (Team) Ayu Architect → Re-check → Generate → Validate → Export ZIP → (Team) Connect IDE MCP
\`\`\`

## Multi-tenant safety

- All server pack queries filter by \`workspaceId\`.
- Session cookies are HMAC-SHA256 signed (\`BETTER_AUTH_SECRET\`).
- MCP active-pack sync requires authenticated session.

## Emergency access

- Shortcut: **Ctrl+Shift+A** (superadmin TOTP bypass)
- Whitelist: \`admin@mantra.com\` bypasses tier gates
`,
  },
  {
    slug: "mcp-console-operations",
    title: "MCP Console Operations",
    category: "operations",
    audience: "team",
    sortOrder: 1,
    content: `# MCP Console — Operations Runbook

The Mantra Forge MCP server exposes your **active context pack** to IDE agents (Cursor, Claude Code, Windsurf).

## Setup (per developer)

1. Open **Settings → MCP Server**.
2. Click **Generate Token** (**Team** required).
3. Copy the SSE URL: \`https://your-domain/api/mcp?token=<token>\`
4. Add to \`.cursor/mcp.json\` or IDE MCP settings.

## Active pack sync

When **auto MCP sync** is enabled (Developer flags), each generation POSTs the active pack to \`/api/mcp/active-pack\` (auth required). The server writes \`server/active-pack.json\` and notifies connected MCP clients.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| 401 on MCP | Regenerate token; ensure cookie session for sync |
| 403 Forbidden | Upgrade to **Team** or check workspace tier |
| Stale resources | Re-generate pack or toggle branch in Result view |
| No SSE connection | Verify server binds \`0.0.0.0:$PORT\` on Render/VPS |

## Security

- Treat MCP tokens like API keys — revoke on departure.
- Never commit tokens to git.
- Polar webhooks and internal Hermes routes use timing-safe signature verification.
`,
  },
  {
    slug: "pack-generation-pipeline",
    title: "Pack Generation Pipeline",
    category: "operations",
    audience: "team",
    sortOrder: 2,
    content: `# Context Pack Generation Pipeline

## Phases

| Phase | Output | Tier gate |
|-------|--------|-----------|
| 0 — Handoff | \`.agent/INDEX.md\`, \`AGENTS.md\`, \`AGENT_HANDOFF.md\` | All (Free: preview subset) |
| 1 — Product | PRD, architecture, design tokens | Team (Free: PRD + schema preview only) |
| 1.5 — Project IR | Deterministic \`schema.md\` + \`prisma/schema.prisma\` from blueprint | Team |
| 2 — Scaffold | \`package.json\`, Prisma, CI workflow, smoke tests | Team |
| 3 — IDE rules | Cursor, Claude, Windsurf, Cline, Copilot, Gemini | Team |

## Validation gates

Before export, Mantra Forge runs:

- **YAML / JSON syntax** checks on generated files
- **Entity coverage** — blueprint entities appear in schema
- **P2.1 contract validator** — schema ↔ API ↔ design alignment
- **Boot readiness** — \`package.json\`, Prisma, Vite/Next entry files

## Export bundle

ZIP downloads include:

- Full \`.agent/\` tree and IDE rule files
- \`README.md\` — agent handoff instructions
- \`EXPORT_MANIFEST.json\` — machine-readable file index
- \`.cursor/mcp.json\` — MCP SSE stub

## Cloud history

**Team** workspaces persist packs to \`GET /api/packs\`. History view merges local and cloud entries (both use a **3-day** retention window). **Project IR** (\`src/lib/projectIR.js\`) compiles schema artifacts after Phase 1 so LLM prose cannot drift from Prisma codegen.

For the full technical pipeline, see Wiki → [Generation Engine](wiki-generation-engine).
`,
  },
  {
    slug: "superadmin-cockpit",
    title: "Superadmin Cockpit",
    category: "operations",
    audience: "admin",
    sortOrder: 3,
    content: `# Superadmin Cockpit

Access via **Settings → Superadmin** sections (requires \`admin@mantra.com\` or role \`admin\`).

## Available controls

- **Superadmin portal** — users, workspaces, tier overrides
- **Engine & dev flags** — per-tier simulation delays, MCP allowances, routing
- **Bot diagnostics** — AI orchestrator job queue
- **Platform docs** — this documentation wiki (editable)

## Tier feature matrix

Edit \`config/tier-features.json\` via API or dev flags UI. Keys include: \`mcpServer\`, \`selfLearning\`, \`packHistory\`, \`goldenPaths\`, \`ayuArchitect\`.

## Deployment

Universal deployment supports Docker, Render, Cloudflare Pages, VPS:

\`\`\`bash
sudo bash scripts/deploy.sh --domain <domain> --email <admin_email>
\`\`\`

SQLite uses \`connection_limit=1\` — all writes must use \`prisma.$transaction\`.

**Co-hosted Hermes Agent:** see Wiki → [VPS & Hermes Operations](wiki-vps-hermes-operations), [Hermes Website Clone Pipeline](wiki-hermes-clone-pipeline), and repo \`docs/ops/HERMES_CLONE_PIPELINE.md\`.
`,
  },
  {
    slug: "ops-hermes-agent-runbook",
    title: "Hermes Agent on VPS",
    category: "operations",
    audience: "admin",
    sortOrder: 4,
    content: `# Hermes Agent — VPS Operations Runbook

> **Audience:** Superadmins co-hosting [Hermes Agent](https://github.com/NousResearch/hermes-agent) on the same VPS as Mantra Forge.  
> **Full runbook:** repo \`docs/ops/VPS_HERMES_RUNBOOK.md\`

## Two stacks, one host

| Stack | Path | Manager | Rule |
|-------|------|---------|------|
| Mantra Forge | \`/opt/mantra-forge\` | PM2 | Do not touch unless explicitly ordered |
| Hermes Agent | \`/home/hermes/.hermes\` | systemd (\`hermes-gateway\`) | Run as \`hermes\` user only |

## Gateway (Telegram)

\`\`\`bash
systemctl status hermes-gateway
systemctl restart hermes-gateway
journalctl -u hermes-gateway -f
\`\`\`

**Unit must set:** \`User=hermes\`, \`WorkingDirectory=/home/hermes/projects\`, \`EnvironmentFile=-/home/hermes/.hermes/.env\`.

| Symptom | Fix |
|---------|-----|
| "No messaging platforms enabled" | Gateway started before \`.env\` had \`TELEGRAM_BOT_TOKEN\` — restart gateway |
| \`Permission denied: /root/.git\` | Never run Hermes from \`/root\` — use \`hermes-chat\` or \`su - hermes\` |

## Uteke MCP (second brain)

HTTP MCP at \`http://127.0.0.1:8767/mcp\` with Bearer auth in \`config.yaml\` → \`mcp_servers.uteke\`.

**Connection reset from host:** \`uteke-serve\` bound to \`127.0.0.1\` *inside* the container — Docker port mapping fails. Fix: \`--host 0.0.0.0 --port 8767\`.

## Dual-layer memory

| Layer | Use for |
|-------|---------|
| Hermes \`MEMORY.md\` | Profile, voice, preferences |
| Uteke namespace \`yura\` | Research, decisions, project facts |

Never store API keys or passwords in Uteke. Session ritual documented in \`SOUL.md\`.

## Web research

- **Search:** DuckDuckGo (\`web.backend: ddgs\` in \`config.yaml\`)
- **Deep read:** Crawl4AI skill + scripts in \`~/.hermes/scripts/\`
- **Cron:** daily GitHub trending digest → Telegram (\`hermes cron list\`)

See Wiki → [VPS & Hermes Operations](wiki-vps-hermes-operations) and [Hermes Website Clone Pipeline](wiki-hermes-clone-pipeline) for the full troubleshooting matrix.

## Website clone pipeline

Install and run autonomous Pipeline B (capture → Vite build → verify → publish):

\`\`\`bash
sudo bash /opt/mantra-forge/scripts/install-hermes-clone-skills.sh
su - hermes -c "bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app"
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh linear-app mantraroom.my.id https://linear.app
\`\`\`

Repo: \`docs/ops/HERMES_CLONE_PIPELINE.md\` · Admin skill: \`.agents/skills/admin-hermes-clone-ops/SKILL.md\`  
Security / red-team: \`docs/ops/HERMES_SECURITY_ARSENAL.md\` · Wiki → [Hermes Security Arsenal](wiki-hermes-security-arsenal)
`,
  },
  {
    slug: "wiki-introduction",
    title: "Introduction",
    category: "wiki",
    audience: "all",
    sortOrder: -1,
    content: `# Mantra Forge: Turn Ideas into Agent-Ready Context

> The next generation of software will be built by smaller teams with better context. Mantra Forge makes that handoff possible.

## What is Mantra Forge?

Turn your product idea into a **complete AI context pack** — PRD, schema, IDE rules, scaffold, and MCP server — without writing boilerplate from scratch.

## Beyond Prompt Templates

Unlike static prompt libraries, Mantra Forge provides **complete billing-aware infrastructure** for context generation: tier gates, validation, boot checks, export manifests, and live MCP streaming to your IDE.

## BYOK Security Model

Your LLM keys never touch our servers. Mantra Forge orchestrates generation client-side while persisting **workspace-scoped** pack history and MCP tokens server-side.

## Core Features

:::cardgrid
:::card Context Packs | Team: full structured output (PRD, schema, IDE rules, scaffold). Free: 5 preview files.
:::card MCP Live Sync | Stream active pack to Cursor, Claude Code, and Windsurf agents via SSE (Team)
:::card Ayu Architect | AI systems architect refines your blueprint before generation (Team; single CTA in Configure Environment)
:::card Boot Guarantee | Validates package.json, Prisma, and cross-file entity contracts before ZIP export (Team)
:::card Project IR | Deterministic schema.md + prisma/schema.prisma from blueprint — less doc/code drift (Team)
:::

## Quick Links

- **New here?** → [Quick Start](wiki-quick-start)
- **Team admin?** → [Team Tier Overview](team-tier-overview)
- **Integrating?** → [IDE & Agent Ecosystem](wiki-ide-integrations)
- **How it works?** → [Generation Engine](wiki-generation-engine)
- **Release notes** → Changelog tab
- **VPS + Hermes?** → [VPS & Hermes Operations](wiki-vps-hermes-operations)

## Ready to Start?

1. Sign in and add your **BYOK API key** in Settings → Workspace → AI providers
2. Describe your product in the workspace
3. Run **AI Pick** (Free: heuristic stack preview) → **Generate** → **Download ZIP** (upgrade to **Team** for full pack + runnable scaffold)
4. **(Team)** Open **Ayu Architect** in Configure Environment, then connect **MCP** in Settings → Integrations
`,
  },
  {
    slug: "wiki-quick-start",
    title: "Quick Start",
    category: "wiki",
    audience: "all",
    sortOrder: 0,
    content: `# Quick Start Guide

Get from idea to agent-ready context pack in under 10 minutes.

## 1. Create Your Account

Sign up with email or GitHub (when OAuth is configured). Free tier includes **5 preview files** per generation — handoff, INDEX, AGENTS.md, PRD, and schema — so you can evaluate quality before upgrading.

## 2. Configure BYOK Provider

Open **Settings → Workspace → AI providers** and paste your API key (Anthropic, OpenAI, Gemini, or OpenRouter). Keys stay in your browser — never on our servers.

## 3. Describe Your Product

In the workspace, write a one-liner and expand your idea. **(Team)** Optional: open **Ayu Architect** from Configure Environment for a guided blueprint in Bahasa Indonesia.

## 4. AI Pick Your Stack

- **Free:** Heuristic **AI Pick** via \`stackResolver.js\` — stack inferred from directive keywords; no tag pills or LLM recommendations.
- **Team:** LLM **AI Pick** (\`canRunLlmTagPick\` when \`goldenPaths\` feature is on) plus Golden Path presets and Customize parameter pills. Enable **Learning Center** (🧠) to see in-app explanations; Free shows an empty-state hint when no pills are available.

## 5. Generate & Validate

Hit **Generate**. Mantra Forge runs four phases:

\`\`\`
Phase 0: Handoff (INDEX, AGENTS.md)
Phase 1: Product (PRD, architecture, design tokens)
Phase 2: Scaffold (package.json, Prisma, CI, smoke tests)
Phase 3: IDE rules (Cursor, Claude, Windsurf, Cline, Copilot, Gemini)
\`\`\`

Validation runs automatically: syntax checks, entity coverage, P2.1 contract alignment, boot readiness.

## 6. Export & Connect

- **Download ZIP** — includes README.md, EXPORT_MANIFEST.json, and .cursor/mcp.json
- **MCP Console** (**Team**) — Settings → Integrations → MCP server
- **Monitoring** — Settings → Monitoring → System health & local pack audit
- **GitHub Export** — push directly from Result view

## Choose Your Path

:::cardgrid
:::card No-Code Handoff | Download ZIP, unzip, open in Cursor — fastest path
:::card MCP Connected | Live SSE stream keeps agents synced with your active pack
:::card Team Workspace | Cloud history, branches, self-learning harness
:::
`,
  },
  {
    slug: "wiki-problems-we-solve",
    title: "Problems We Solve",
    category: "wiki",
    audience: "all",
    sortOrder: 1,
    content: `# Problems We Solve

## Context Chaos

> **The Problem:** Developers paste random prompts into Cursor or Claude Code. Agents hallucinate dependencies, ignore your schema, and ship inconsistent architecture across sessions.
>
> **Mantra's Solution:** Structured context packs with \`.agent/INDEX.md\` as single source of truth, validation gates, and IDE-specific rule files generated from one blueprint.

## Boilerplate Fatigue

> **The Problem:** Every new project means re-writing package.json, Prisma schema, CI workflows, and MCP server stubs — weeks before you write feature code.
>
> **Mantra's Solution:** Deterministic scaffold engine produces tested boilerplate. LLM fills product-specific docs; templates handle infrastructure.

## Agent Handoff Friction

> **The Problem:** ZIPs without README, missing MCP config, no boot check — agents fail on \`npm run dev\` and waste tokens debugging setup.
>
> **Mantra's Solution:** Export bundle includes README, EXPORT_MANIFEST.json, boot validation, and smoke test stubs. **Team** adds \`.github/workflows/ci.yml\` and telemetry CI documentation.

## Tier & Key Sprawl

> **The Problem:** Teams share API keys in Slack, lose track of who has MCP access, and can't audit generation history across workspaces.
>
> **Mantra's Solution:** BYOK per user, workspace-scoped pack history, revocable MCP tokens, and superadmin tier controls via Settings.
`,
  },
  {
    slug: "wiki-core-features",
    title: "Core Features",
    category: "wiki",
    audience: "all",
    sortOrder: 2,
    content: `# Core Features

## Flexible Pack Generation

:::cardgrid
:::card App Mode | Full-stack SaaS context: PRD, schema, API conventions, UI tokens, scaffold
:::card Agent Mode | Autonomous agent context: session orchestration, tool boundaries, MCP server
:::card Collaboration Branches | Team — version packs per feature branch (Git-style workflow)
:::

## Powerful Export Experience

:::cardgrid
:::card ZIP Download | Complete .agent/ tree + IDE rules + README + manifest
:::card GitHub Push | PAT-based export directly to your repository
:::card MCP SSE | Real-time context streaming to connected IDE agents
:::

## Automated Validation (Entitlements)

Set once during generation — Mantra Forge enforces quality before export:

- **YAML / JSON syntax** on all generated files
- **Entity coverage** — blueprint entities appear in schema
- **P2.1 contract validator** — schema ↔ API ↔ design alignment
- **Boot readiness** — package.json, Prisma, Vite/Next entry files

## Global Deployment Ready

- **Universal Deployment** — Docker, Render, Cloudflare, VPS via \`scripts/deploy.sh\`
- **SQLite locally** — zero-config dev with \`connection_limit=1\`
- **Multi-tenant** — every query filters by \`workspaceId\`

See also: [Generation Engine](wiki-generation-engine) · [Parameters & Scaffolding](wiki-parameters-scaffolding) · [Quality Gates](wiki-quality-gates)
`,
  },
  {
    slug: "wiki-generation-engine",
    title: "Generation Engine",
    category: "wiki",
    audience: "all",
    sortOrder: 3,
    content: `# How the Generation Engine Works

Mantra Forge is a **client-side context compiler**. Your BYOK API key never leaves the browser; the Hono backend stores pack history and MCP sync — it does not run generation.

## High-level flow

\`\`\`
Describe idea + stack tags
    → Phase 1: Blueprint JSON (1 LLM call, architect persona)
    → Phase 1.5: Deterministic scaffold (templates, instant)
    → Phase 2: Core specs (parallel LLM, expert personas)
    → Phase 2b: Re-compile IDE rules from scaffold + agent_index
    → Phase 3: Context synthesis (parallel LLM, fed Phase 2 outputs)
    → Validation + optional self-correction (Team)
    → Boot readiness check
    → ZIP export / MCP sync
\`\`\`

Orchestration: \`GenerationContext.jsx\`. Prompts and file registry: \`forgeEngine.js\`.

## Phase 1 — Blueprint Architect

**Input:** product idea, \`app\` or \`agent\` mode, all selected tags.

**Output:** JSON blueprint with \`projectName\`, \`entities[]\`, \`techStack\`, \`coreFeatures\`, \`keyFlows\`, \`constraints\`, etc.

Tags are serialized into the meta prompt so scale, database, deployment, auth, and frontend choices shape the blueprint even before file generation.

If JSON parsing fails, a safe fallback blueprint is used — generation continues.

## Phase 1.5 — Deterministic Scaffold

**No LLM.** \`scaffoldEngine.js\` generates runnable boilerplate from templates:

- \`package.json\`, \`tsconfig.json\`, \`.env.example\`, \`.gitignore\`
- Prisma schema from blueprint entities (\`prismaCodegen.js\`)
- Vite + React + Hono server spine (or Next entry files when frontend is Next.js)
- Vertical-slice CRUD stub on the primary entity (\`verticalSliceCodegen.js\`)
- Build-order phases \`bo_00\`–\`bo_03\`
- CI workflow, vitest smoke test, MCP server stub, harness stub (tier-gated)
- IDE rule file stubs (Cursor, Claude, Windsurf, Cline, Copilot, Gemini)

**Why templates?** LLMs hallucinate dependency versions and break \`npm run dev\`. Templates are pinned and boot-checked.

## Phase 2 — Specialist Experts

Each file with \`phase: 2\` in \`FILES_CORE\` gets a dedicated LLM call with an **expert persona**:

| Persona | Example files |
|---------|----------------|
| docs | \`prd\`, \`design_tokens\`, \`domain_glossary\` |
| architect | \`arch_stack\`, \`arch_folder\`, \`arch_dataflow\` |
| schema | \`schema_md\`, \`data_seed\` |
| api | \`api_conventions\`, \`api_security\` |
| devops | \`infra_environment\`, \`infra_deploy\`, \`infra_cicd\` |
| ui | \`design_tokens\`, \`tailwind_config\` |

Calls run **in parallel** within the phase.

## Phase 2b — Rule re-compile

After Phase 2, scaffold re-runs for \`agents_md\`, \`claude_md\`, \`cursor_mdc\`, \`windsurf_rules\`, \`clinerules\` — injecting content from the LLM-generated \`agent_index\` when available.

## Phase 3 — Context Synthesizer

Files with \`phase: 3\` (or unset): \`session_md\`, \`rag_ts\`, advanced agent docs. Prompts include **Phase 2 outputs** so later files reference PRD, schema, and API conventions consistently.

## App vs Agent mode

| Mode | Focus |
|------|--------|
| **app** | Full-stack SaaS: product docs + runnable Vite/Hono or Next scaffold |
| **agent** | Autonomous agent: session orchestration, tool boundaries, MCP — drops app-only Vite server files |

Same \`FILES_CORE\` registry; \`getFiles(mode, tags)\` filters by \`modes\` array on each file.

## Tier interaction

Generation always runs the pipeline; **tier gates filter which files are kept** in the final pack (\`tierFileGate.js\`). Free tier exports 5 preview files; **Team** exports the full filtered set.

## Project IR (Team)

After Phase 1 blueprint JSON, \`projectIR.js\` builds a deterministic intermediate representation and emits \`schema_md\` + \`prisma_schema\` before LLM Phase 2 — raising quality floor for weaker models and preventing schema drift.

## Source files

| Module | Role |
|--------|------|
| \`src/context/GenerationContext.jsx\` | Orchestration |
| \`src/lib/forgeEngine.js\` | Prompts, \`getFiles()\`, \`buildFilePrompt()\` |
| \`src/lib/scaffoldEngine.js\` | Template codegen |
| \`src/data/configConstants.js\` | \`FILES_CORE\` registry (~50 files) |
| \`src/lib/tierFileGate.js\` | Per-tier file allowlist |
`,
  },
  {
    slug: "wiki-parameters-scaffolding",
    title: "Parameters & Scaffolding",
    category: "wiki",
    audience: "all",
    sortOrder: 4,
    content: `# Parameters & Scaffolding

Stack parameters are not decorative — they **filter files**, **steer LLM prompts**, and **select scaffold variants**. Understanding the split between *prompt influence* and *deterministic codegen* is key to effective packs.

## Three ways to set your stack

### 1. AI Pick

- **Free (heuristic):** \`stackResolver.js\` fills \`Let AI Decide\` slots from idea keywords (saas, mobile, realtime, ai, edge…). No LLM call; no tag pills.
- **Team (LLM):** When \`canRunLlmTagPick\` is true (\`goldenPaths\` tier feature), \`MANTRA_SUGGEST_SYS\` recommends exact strings from \`TAG_GROUPS\`; UI merges matches into tags.

### 2. Golden Paths (Team)

Six curated presets in the workspace (Edge Serverless, T3 SaaS, AI Agent Engine, Go Enterprise, Vue SPA, Realtime Workspace). Each applies a full \`tags\` object with architectural "red line" rationale.

### 3. Customize (Team)

Manual parameter pills across five sections: Product & Scale, Data & Backend, Logic & Security, API & Presentation, UI & Animation.

Free tier: **heuristic AI Pick only** — Customize pills and Golden Paths are locked. Learning Center shows a Free empty-state explaining the upgrade path.

## Ayu Architect (Team)

Multi-turn Indonesian systems-architect chat. **Single entry point:** Configure Environment → "Ayu Architect — Define DB & API" (auto-probes when clarity gaps exist). On **Apply**:

1. Blueprint prose appended to your idea
2. Recommended tags merged from JSON or keyword scan
3. Nudge to re-run AI Pick before Generate

Ayu does not generate files — it enriches directives before the forge runs. The left-panel clarity banner shows hints only (no duplicate Ayu button).

## What parameters control (honest matrix)

| Parameter group | File filtering | Scaffold codegen | LLM prompts |
|-----------------|----------------|------------------|-------------|
| \`frontend\` | Next vs Vite file sets | ✅ \`pickStack()\` | ✅ |
| \`database\` | — | ✅ Prisma provider (sqlite/postgresql) | ✅ |
| \`auth\` (Better Auth) | Auth template trio | ✅ | ✅ |
| \`targetIde\` | Which IDE rule files export | — | ✅ |
| \`scale\`, \`deployment\`, \`caching\`, \`apiProto\`, \`uiLibrary\`, etc. | — | ❌ (docs only) | ✅ |

> **Important:** Selecting Gin, Fastify-only, Vue, or Expo updates **architecture docs and conventions** — the default runnable scaffold remains **React + Vite + Hono + Prisma** unless frontend is Next.js. This is by design: one tested boot path, LLM-filled product specificity.

## Golden Path → file count preview

The Learning Center panel shows a live **file count preview** via \`getPreviewFiles(mode, tags, tier)\` — use it before generating to see what your stack selection will produce.

## Agent mode parameters

\`AGENT_TAG_GROUPS\` cover memory/vector, orchestration (CrewAI, LangGraph…), tool capabilities, and deployment. Same pipeline; \`agent\` mode drops app-only scaffold keys.

## Promised vs delivered

| UI promise | Delivery |
|------------|----------|
| "Full stack for any backend" | Docs + API conventions match; runnable spine is Vite/Hono or Next |
| "MCP server included" | Template stub + LLM \`session_md\`; connect live via Mantra Forge MCP SSE (**Team**) |
| "Self-learning harness" | Team tier: \`harness_ts\` template + LLM-enriched agent runtime docs |
| "PostgreSQL / Qdrant / Redis" | Reflected in schema.md, infra docs, Prisma provider when applicable |

For maximum alignment: pick a Golden Path closest to your target, run Ayu, re-AI-Pick, then Generate and review validation warnings before export.
`,
  },
  {
    slug: "wiki-quality-gates",
    title: "Quality Gates",
    category: "wiki",
    audience: "all",
    sortOrder: 5,
    content: `# Quality Gates & Boot Guarantee

Mantra Forge treats context packs as **ship candidates**, not prompt dumps. Multiple validation layers run before export.

## 1. Per-file validation (\`validator.js\`)

For each generated file:

- YAML frontmatter parse (when present)
- Fenced JSON blocks must parse
- Placeholder detection (\`[TODO]\`, \`PLACEHOLDER\` — \`[FILL]\` allowed in \`session_md\`)
- Minimum content length (threshold varies by file type)
- Brace/paren balance on code keys

**Status:** \`pass\` · \`warn\` (1 issue) · \`fail\` (>1 issues)

## 2. Cross-file semantic checks

Attached to specific keys during validation:

| Check | Files |
|-------|-------|
| Entity coverage in schema | \`schema_md\`, \`prisma_schema\` |
| Tech stack in AGENTS.md | \`agents_md\` |
| API references schema entities | \`api_conventions\` |
| P2.1 entity contract | \`api_conventions\` or \`schema_md\` |

## 3. P2.1 Contract Validator (\`contractValidator.js\`)

Compares blueprint \`entities[]\` against names extracted from:

- Schema markdown / Prisma models
- API route conventions
- Design token references

Soft-fail when ≤1 entity mismatch; surfaces alignment gaps before ZIP download.

## 4. Boot readiness (\`bootCheck.js\`)

Verifies minimum files for \`npm run dev\`:

**Vite stack:** \`package_json\`, \`vite_config\`, \`index_html\`, \`src_main\`, \`src_app\`, \`server_index\`, \`prisma_schema\`

**Next stack:** \`package_json\`, \`prisma_schema\`

Also validates \`package.json\` JSON syntax, \`scripts.dev\` presence, and Prisma generator/datasource/models.

Logged for **Team** tiers; advisory (does not block export).

## 5. Self-correction (Team)

When dev flags enable \`enableSelfCorrection\`, failed validation keys retry once:

- Scaffold keys → deterministic regen
- LLM keys → fix prompt with validation errors

## 6. Export bundle integrity

ZIP exports include:

- Full \`.agent/\` tree + IDE rules
- \`README.md\` — agent handoff instructions
- \`EXPORT_MANIFEST.json\` — machine-readable file index
- \`.cursor/mcp.json\` — MCP SSE stub

## Engineering rules enforced in prompts

Every expert persona inherits **FORGE_PERSONA** rules:

- Zero hallucination — only packages from generated \`package.json\`
- Multi-tenant \`workspaceId\` on all DB queries
- HMAC-SHA256 signed sessions (\`BETTER_AUTH_SECRET\`)
- SQLite writes via \`prisma.$transaction\`

## What validation does not do

- Does not compile TypeScript or run \`npm install\` in CI (smoke test stub is provided)
- Does not verify external API keys or deployment credentials
- Does not guarantee LLM-chosen dependencies outside \`package.json\` pins exist on npm

Use validation warnings as a **pre-flight checklist** before handing the ZIP to an AI agent or human developer.
`,
  },
  {
    slug: "wiki-ide-integrations",
    title: "IDE & Agent Ecosystem",
    category: "wiki",
    audience: "all",
    sortOrder: 6,
    content: `# IDE & Agent Ecosystem

Mantra Forge generates native context files for every major 2026 AI development tool.

## Framework Adapters

| IDE / Agent | Output Files | Best For |
|-------------|--------------|----------|
| **Cursor** | \`.cursorrules\`, \`.cursor/rules/\`, \`.cursor/mcp.json\` | Composer, Agent mode, MCP |
| **Claude Code** | \`CLAUDE.md\`, hook files | Terminal-first agent loops |
| **Windsurf** | \`.windsurfrules\` | Cascade multi-file edits |
| **Cline** | \`.clinerules\` | VS Code autonomous loops |
| **GitHub Copilot** | \`.github/copilot-instructions.md\` | Repository-level guidance |
| **Gemini / Jules** | \`GEMINI.md\` | Google agent conventions |
| **OpenCode** | \`AGENTS.md\` | Generic agent bootstrap |

## MCP Connection

\`\`\`json
{
  "mcpServers": {
    "mantra-forge": {
      "type": "sse",
      "url": "https://your-domain/api/mcp?token=<your-token>"
    }
  }
}
\`\`\`

Generate your token in **Settings → Integrations → MCP server** (**Team** required).

## Learning Center

The in-app **Learning Center** (🧠 toggle on the Configure Environment panel) shows explanations from the tech dictionary when you click parameter pills.

Platform Docs **Learning Center** articles (this section) are the long-form reference for the same topics — browse them here or bookmark for your team. They are not auto-opened from every pill click today.
`,
  },
  {
    slug: "wiki-billing-mcp-api",
    title: "Billing, MCP & API",
    category: "wiki",
    audience: "all",
    sortOrder: 7,
    content: `# Billing, MCP & API

## Subscription Tiers

| Feature | Free | Team (~$8.80/mo) |
|---------|------|------------------|
| Files per generation | 5 preview files | Full pack (~25–35) + harness |
| Stack selection | Heuristic AI Pick | LLM AI Pick + Golden Paths + Customize |
| Ayu Architect | ❌ | ✅ |
| Project IR (schema + Prisma sync) | ❌ | ✅ |
| MCP console | ❌ | ✅ |
| Pack history | Local 3-day | Cloud 3-day |
| Self-learning harness | ❌ | ✅ |
| Telemetry CI docs | ❌ | ✅ |
| CI workflow file | ❌ | ✅ |
| Settings → Monitoring | Health + local audit | Health + local audit |

Billing is handled via **Polar.sh** webhooks with timing-safe signature verification. Legacy \`pro\` records map to the team engine bucket — not a separate plan.

## API Endpoints

| Endpoint | Auth | Purpose |
|----------|------|---------|
| \`GET /api/docs/pages\` | Session | List documentation articles |
| \`GET /api/packs\` | Session | Workspace pack history |
| \`POST /api/mcp/active-pack\` | Session | Sync active pack to MCP server |
| \`GET /api/mcp?token=\` | MCP token | SSE stream for IDE agents |
| \`GET /api/settings/runtime\` | Session | Tier features & dev flags |

## Webhooks

Polar.sh subscription events update workspace tier automatically. Configure \`POLAR_WEBHOOK_SECRET\` in production.

## Admin Override

- **Ctrl+Shift+A** — emergency superadmin TOTP bypass
- \`admin@mantra.com\` — whitelist bypass for all tier gates
`,
  },
  {
    slug: "wiki-about-mantra-forge",
    title: "Architecture & Philosophy",
    category: "wiki",
    audience: "all",
    sortOrder: 8,
    content: `# Architecture & Philosophy

**Mantra Forge** is an enterprise-grade **BYOK Context Engine** built on Hono + React + Prisma + SQLite.

## Engineering Principles

- **Zero hallucination** — only packages listed in \`package.json\`
- **Multi-tenant isolation** — every DB query filters by \`workspaceId\`
- **Signed sessions** — HMAC-SHA256 cookies via \`BETTER_AUTH_SECRET\`
- **SQLite concurrency** — all writes in \`prisma.$transaction\`
- **Universal deployment** — Docker, Render, Cloudflare Pages, bare-metal VPS

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React (Vite) |
| Backend | Hono.js (Node.js) |
| Database | SQLite via Prisma |
| Auth | Better-Auth |
| Billing | Polar.sh |
| AI | BYOK (client-side keys) |

## Open Documentation

This wiki is editable by superadmins. Add runbooks, stack decisions, and team conventions — it grows with your organization.

Use **+ Article** in the docs header to publish new pages. Use **+ Release** for changelog entries.

See also: [VPS & Hermes Operations](wiki-vps-hermes-operations) when Mantra Forge shares a host with Hermes Agent.
`,
  },
  {
    slug: "wiki-vps-hermes-operations",
    title: "VPS & Hermes Operations",
    category: "wiki",
    audience: "all",
    sortOrder: 9,
    content: `# VPS & Hermes Operations

> Distilled from live deployment sessions on \`mantraroom.my.id\`. Canonical repo copy: \`docs/ops/VPS_HERMES_RUNBOOK.md\`

## Co-hosted architecture

One VPS can run **Mantra Forge** (SaaS context engine) and **Hermes Agent** (personal productivity agent) side by side:

\`\`\`
/opt/mantra-forge/          → PM2 (mantra-forge) — HTTPS public SaaS
/home/hermes/.hermes/       → systemd (hermes-gateway) — Telegram + tools
/home/hermes/projects/      → Hermes workspace (never /root)
\`\`\`

**Golden rule:** Mantra Forge and Hermes use different OS users, paths, and process managers. Do not mix configs or restart one stack when fixing the other unless you know the blast radius.

## Mantra Forge deploy

\`\`\`bash
cd /opt/mantra-forge
sudo bash scripts/deploy.sh --domain <domain> --email <admin_email>
curl -sf https://<domain>/api/health
pm2 status mantra-forge
\`\`\`

SQLite uses \`connection_limit=1\` — all writes via \`prisma.$transaction\`.

## Hermes gateway

| Item | Location |
|------|----------|
| Config | \`/home/hermes/.hermes/config.yaml\` |
| Secrets | \`/home/hermes/.hermes/.env\` (mode 600) |
| Persona | \`SOUL.md\`, \`memories/USER.md\`, \`memories/MEMORY.md\` |
| Logs | \`~/.hermes/logs/gateway.log\` |

\`\`\`bash
hermes-chat                    # from root — passwordless
systemctl restart hermes-gateway
\`\`\`

### Telegram gotcha

If logs show **"No messaging platforms enabled"**, the gateway started before \`TELEGRAM_BOT_TOKEN\` was in \`.env\`. Add \`EnvironmentFile=-/home/hermes/.hermes/.env\` to the systemd unit and restart.

## Uteke MCP — connection reset fix

Uteke exposes semantic memory over MCP HTTP. A common Docker pitfall:

> \`uteke-serve\` defaults to \`127.0.0.1\` **inside** the container. Host \`curl\` to mapped port resets; \`curl\` inside container works.

**Fix:** \`uteke-serve --host 0.0.0.0 --port 8767\` and publish \`127.0.0.1:8767:8767\` on the host. Add Bearer token to Hermes \`mcp_servers.uteke.headers.Authorization\`.

## Dual-layer memory

| Layer | Source of truth |
|-------|-----------------|
| Hermes MEMORY | Profile, preferences, boundaries |
| Uteke (\`yura\` namespace) | Research, decisions, durable facts |

Start substantive sessions with \`uteke_recall\`; persist outcomes with \`uteke_remember\`. Never store secrets in Uteke.

## Crawl4AI + cron

- **Search:** \`web.backend: ddgs\` in Hermes config
- **Deep extraction:** Crawl4AI in Hermes venv + \`skills/research/crawl4ai/\`
- **Daily digest:** \`hermes cron\` job → Telegram (e.g. GitHub trending at 07:00 local)

## Troubleshooting quick reference

| Symptom | Fix |
|---------|-----|
| \`/root/.git\` permission denied | \`WorkingDirectory=/home/hermes/projects\`; run as \`hermes\` |
| Telegram not connected | Restart gateway after \`.env\` update |
| Uteke MCP empty / reset | \`0.0.0.0\` bind + auth header |
| Mantra Forge 502 | \`pm2 restart mantra-forge\` |

## Operations deep dive

Superadmins: **Operations → Hermes Agent on VPS** (\`ops-hermes-agent-runbook\`) for the condensed admin runbook.

Wiki → **[Hermes Memory & Wiring](wiki-hermes-memory-wiring)** for dual-layer memory, curator, Obsidian fix, and verify script.  
Wiki → **[Hermes Website Clone Pipeline](wiki-hermes-clone-pipeline)** for Pipeline B, verify, and public publish URLs.  
Wiki → **[Hermes Security Arsenal](wiki-hermes-security-arsenal)** for Kali MCP + Nova-Arsenal red-team workflows.
`,
  },
  {
    slug: "wiki-hermes-clone-pipeline",
    title: "Hermes Website Clone Pipeline",
    category: "wiki",
    audience: "all",
    sortOrder: 10,
    content: `# Hermes Website Clone Pipeline

> Autonomous: clone URL → Vite/React build → pixel verify → public compare URL.  
> Repo: \`docs/ops/HERMES_CLONE_PIPELINE.md\` · Admin skill: \`.agents/skills/admin-hermes-clone-ops/SKILL.md\`

## What Hermes can do alone

1. **Pipeline B** — Playwright capture → Vite/React app → \`verify-clone.mjs\`
2. **Cross-check** — webcloner pixel diff (5% threshold)
3. **Publish** — HTTPS URL on Mantra Forge domain for side-by-side compare

**Open Design** builds a *similar* UI from tokens — it does **not** replace pixel-clone skills.

## Install (VPS, once)

\`\`\`bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh
systemctl restart hermes-gateway
\`\`\`

Hermes skills: \`clone-pipeline\`, \`clone-publish\`, \`site-clone\`, \`clone-verify\`, \`web-clone\`, \`pixel-perfect-web-replica\`.

## Run Pipeline B

\`\`\`bash
su - hermes
bash ~/.hermes/scripts/hermes-pipeline-b.sh https://linear.app linear-app
\`\`\`

Output: \`~/projects/site-clones/linear-app/vite-run/\`

## Publish public URLs

\`\`\`bash
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh \\
  linear-app mantraroom.my.id https://linear.app
\`\`\`

| Page | Example URL |
|------|-------------|
| **Clone** | https://mantraroom.my.id/clone/linear/ |
| **QA report** | https://mantraroom.my.id/clone/qa/linear-app/ |
| **Original** | https://linear.app |

## Verify — two strictness levels

| Tool | linear.app result | Meaning |
|------|-------------------|---------|
| \`verify-clone.mjs\` | FAIL | Strict: runtime (missing mp3, React warnings) |
| webcloner @ 5% | PASS | Visually ~0% different |

Report **both** to stakeholders.

## Skill stack

| Skill | Role |
|-------|------|
| clone-pipeline | Orchestrator + learnings |
| clone-publish | nginx public URL |
| web-clone | acentrist Vite build |
| clone-verify | webcloner + tapsite diff |

## VPS constraints

- Run as \`hermes\` user (not root)
- 3.6 GB RAM — one browser job at a time
- webcloner needs \`pixelmatch@5.3.0\`
- Vite public proxy needs \`allowedHosts\` + \`base\` path

See also: [VPS & Hermes Operations](wiki-vps-hermes-operations) · [Hermes Security Arsenal](wiki-hermes-security-arsenal)
`,
  },
  {
    slug: "wiki-whatsapp-gowa",
    title: "WhatsApp GoWA + SaaS Bridge",
    category: "wiki",
    audience: "admin",
    sortOrder: 10,
    content: `# WhatsApp GoWA — Member Chat & Payment Notifications

> Unofficial WhatsApp API bridged to Mantra Forge SaaS + Hermes Obsidian memory.  
> Repo: \`docs/ops/HERMES_WHATSAPP_RAG.md\`

## Architecture

\`\`\`
Member WA → GOWA (:3080) → POST /api/whatsapp/webhook/inbound
         → screening → Obsidian WhatsApp/Schedule/ → Hermes agent
Mayar/Polar payment → tier upgrade → WhatsApp payment confirmation
\`\`\`

## Dashboard

- **URL:** https://wa.mantraroom.my.id/ (basic auth)
- Pair QR with a **secondary** WhatsApp number (ban risk on unofficial API)

## Member opt-in (payment WA)

Authenticated users register phone:

\`POST /api/whatsapp/contacts\` with \`{ "phone": "628..." }\`

## Ops deploy

\`\`\`bash
sudo bash scripts/deploy-hermes-whatsapp-vps.sh --domain wa.mantraroom.my.id
\`\`\`

## Obsidian memory paths

| Path | Purpose |
|------|---------|
| \`WhatsApp/FAQ.md\` | CS answers |
| \`WhatsApp/GOWA-SETUP.md\` | Infra runbook |
| \`WhatsApp/PAYMENT-NOTIFY.md\` | Billing notify flow |
| \`WhatsApp/Schedule/*.md\` | Inbound chats queued for agent |

Hermes: \`uteke_recall\` namespace \`yura\` + search vault \`WhatsApp/\`.

## API (server-side)

| Endpoint | Auth | Role |
|----------|------|------|
| \`GET /api/whatsapp/status\` | public | Health |
| \`POST /api/whatsapp/webhook/inbound\` | HMAC | GOWA events |
| \`POST /api/whatsapp/contacts\` | session | Member phone register |
| \`POST /api/whatsapp/send\` | Hermes token | Outbound message |
`,
  },
  {
    slug: "wiki-hermes-security-arsenal",
    title: "Hermes Security Arsenal",
    category: "wiki",
    audience: "admin",
    sortOrder: 11,
    content: `# Hermes Security Arsenal — Red Team & Bug Hunting

> **Authorized targets only.** Clone apps locally, map APIs/routing, scan with Kali MCP + Nova-Arsenal.  
> Repo: \`docs/ops/HERMES_SECURITY_ARSENAL.md\` · Admin skill: \`.agents/skills/admin-hermes-security-ops/SKILL.md\`

## References

| Tool | URL | Role |
|------|-----|------|
| **MCP Kali Server** | https://gitlab.com/kalilinux/packages/mcp-kali-server | nmap, gobuster, sqlmap, metasploit via MCP |
| **Nova-Arsenal** | https://github.com/Informant254/Nova-arsenal | Burp, swarm scans, OSINT, CVE, CTF via MCP |

## Install (VPS, once)

\`\`\`bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-clone-skills.sh      # prerequisite: clone stack
sudo bash scripts/install-hermes-security-arsenal.sh
systemctl restart hermes-gateway
\`\`\`

Hermes skills: \`redteam-recon\`, \`kali-pentest\`, \`nova-arsenal\`.

## MCP configuration

Merge \`~/.hermes/config-mcp-security.yaml.example\` into \`config.yaml\` under \`mcp_servers:\`.

**Kali** — server on Kali VM (\`kali-server-mcp\` :5000), SSH tunnel from Hermes VPS:

\`\`\`bash
ssh -f -N -L 5000:localhost:5000 user@KALI_IP
hermes mcp test kali
\`\`\`

**Nova-Arsenal** — stdio MCP from \`~/.hermes/tools/Nova-arsenal\`:

\`\`\`bash
hermes mcp test nova-arsenal
\`\`\`

## End-to-end workflow

| Phase | Tools | Output |
|-------|-------|--------|
| 1. Replicate app | \`clone-pipeline\`, \`site-clone\` | \`routes.json\`, local Vite app |
| 2. Map APIs/routing | chronus, tapsite, routes.json | HAR, endpoint list |
| 3. Port/service scan | Kali MCP nmap | \`security-runs/<slug>/nmap/\` |
| 4. Web vuln hunt | Nova \`burp_scan\`, \`swarm_scan\` | findings JSON |
| 5. Report | Hermes synthesis | \`REPORT.md\` |

**Database replication:** Hermes clones UI and API surface — not live DB dumps. Infer schema from API/GraphQL; test SQLi only on authorized endpoints.

## Authorized use

- Written scope required before active scanning
- Prefer local clones over production traffic
- Never expose Kali API (:5000) on the public internet
- Reports in \`~/projects/security-runs/\` — no credentials in Uteke

See also: [Hermes Website Clone Pipeline](wiki-hermes-clone-pipeline) · [VPS & Hermes Operations](wiki-vps-hermes-operations) · [Hermes Memory & Wiring](wiki-hermes-memory-wiring)
`,
  },
  {
    slug: "wiki-hermes-memory-wiring",
    title: "Hermes Memory & Wiring",
    category: "wiki",
    audience: "admin",
    sortOrder: 12,
    content: `# Hermes Memory, Skills & Obsidian Wiring

> **Verified:** 2026-07-18 on \`mantraroom.my.id\` — 18/18 checks.  
> Repo: \`docs/ops/HERMES_MEMORY_WIRING.md\` · Obsidian vault: \`Hermes/Memory-Wiring.md\`

## Dual-layer memory + wiki

| Layer | Where | Role |
|-------|-------|------|
| Hermes MEMORY | \`~/.hermes/memories/MEMORY.md\` | Profile, preferences, boundaries — always injected |
| Uteke | MCP \`:8767\`, namespace \`yura\` | Research, decisions, semantic recall |
| Obsidian | MCP \`:3456\`, vault \`mantra-wiki\` | Durable markdown wiki (PRD, SOP, assessments) |

**Session ritual:** \`uteke_recall\` at session start → \`uteke_remember\` after substantive work → Obsidian \`write_note\` for human-readable docs. Never store secrets.

## Auto-generate skills (Curator)

- \`skills.creation_nudge_interval: 15\` in \`config.yaml\`
- Curator ENABLED — reviews agent-created skills (82 active on VPS)
- \`hermes curator status\` / \`hermes curator usage\`

## Verify wiring

\`\`\`bash
sudo bash /opt/mantra-forge/scripts/verify-hermes-wiring.sh
\`\`\`

Checks memory files, Uteke (15 tools), Obsidian (8 tools + write uid), curator, 13 MCP servers, dashboard token, Syncthing.

## Safe Hermes update

\`\`\`bash
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh --check
sudo bash /opt/mantra-forge/scripts/safe-hermes-update.sh
\`\`\`

Preserves \`config.yaml\`, \`.env\`, skills, cron, Uteke data, Obsidian vault. Does **not** touch Mantra Forge.

## Obsidian write fix

Docker \`obsidian-mcp\` must run as \`--user 999:994\` (hermes) or writes fail with \`EACCES\`.

## Dashboard MCP token

\`HERMES_INTERNAL_TOKEN\` in \`/home/hermes/projects/mantra-ai-dashboard/.env\` must match Mantra Forge. Restart \`mantra-ai-dashboard\` after change.

See also: [VPS & Hermes Operations](wiki-vps-hermes-operations) · [Hermes Security Arsenal](wiki-hermes-security-arsenal)
`,
  },
  {
    slug: "learning-center-overview",
    title: "Learning Center Overview",
    category: "learning-center",
    audience: "all",
    sortOrder: 0,
    content: `# Learning Center

The in-app **Learning Center** (🧠 button on the Configure Environment panel) helps you understand every stack parameter before generating a context pack.

## How it connects to this wiki

| In-app | Platform Docs |
|--------|----------------|
| Parameter pill + 🧠 Learning Center | Tech dictionary explanations (dock/float panel) |
| Golden path presets | **Operations** guides |
| Architecture evaluation score | **Wiki** articles you author |
| Stack parameters | **Learning Center** articles (long-form reference) |

## Modes

- **Docked** — sidebar beside parameter pills
- **Floating** — draggable window
- **Minimized** — header bar only

## Tips

1. Enable Learning Center before clicking parameter pills (**Team**).
2. On **Free**, read the empty-state hint — stack is inferred from directives until you upgrade.
3. After **Ayu Architect** applies a blueprint, re-run **AI Pick** to refresh recommendations.
4. Bookmark frequently used articles here for your whole team.
`,
  },
  {
    slug: "param-target-ide-cursor",
    title: "Parameter: Cursor IDE",
    category: "learning-center",
    audience: "all",
    sortOrder: 10,
    content: `# Cursor IDE

Generates \`.cursorrules\` and \`.cursor/rules/mantra-project.mdc\` context tuned for **Cursor Composer** and Agent mode.

**Best for:** inline refactors, multi-file edits, MCP-connected agents.

**Related files:** \`cursor_mdc\`, \`cursorrules\`, \`.cursor/mcp.json\` in ZIP export.
`,
  },
  {
    slug: "param-target-ide-claude",
    title: "Parameter: Claude Code",
    category: "learning-center",
    audience: "all",
    sortOrder: 11,
    content: `# Claude Code

Prioritizes \`CLAUDE.md\`, hook files, and agent handoff docs formatted for Anthropic's CLI coding agent.

**Best for:** terminal-first workflows, long-running agent loops with \`claude\` CLI.
`,
  },
  {
    slug: "param-database-postgresql",
    title: "Parameter: PostgreSQL",
    category: "learning-center",
    audience: "all",
    sortOrder: 20,
    content: `# PostgreSQL

Selects PostgreSQL as the primary database in schema specs and Prisma datasource blocks.

**Implications:**
- \`prisma/schema.prisma\` uses \`provider = "postgresql"\`
- API conventions include connection pooling notes
- Deploy targets should provision managed Postgres (Render, Supabase, Neon)

Pair with **Prisma** or **Drizzle ORM** parameter for ORM-specific patterns.
`,
  },
  {
    slug: "param-deployment-render",
    title: "Parameter: Render",
    category: "learning-center",
    audience: "all",
    sortOrder: 30,
    content: `# Render Deployment

Adds Render-specific env, health-check, and Dockerfile hints in infrastructure docs.

**Constraints:**
- Bind HTTP to \`0.0.0.0:$PORT\`
- Filesystem is ephemeral — use DB/object storage, not local SQLite in production
- Free tier spins down after 15 minutes inactivity

See **Operations → Pack Generation Pipeline** for CI workflow templates.
`,
  },
];

export const SEED_CHANGELOG: SeedChangelog[] = [
  {
    version: "1.4.4",
    title: "Hermes Memory & Wiring — VPS audit docs",
    category: "docs",
    body: `## Added
- Repo: \`docs/ops/HERMES_MEMORY_WIRING.md\` — dual-layer memory, curator, Obsidian fix, dashboard token
- Wiki vault: \`docs/wiki/Hermes/Memory-Wiring.md\` + \`docs/wiki/Hermes/README.md\`
- In-app wiki: **Hermes Memory & Wiring** (\`wiki-hermes-memory-wiring\`)
- Scripts: \`verify-hermes-wiring.sh\`, \`safe-hermes-update.sh\`

## Documented (VPS verified 2026-07-18)
- Uteke recall/remember working (15 MCP tools)
- Obsidian write fix: docker \`obsidian-mcp\` with \`--user 999:994\`
- Curator: 82 agent-created skills, creation_nudge_interval 15
- Mantra AI Dashboard \`HERMES_INTERNAL_TOKEN\` must match Forge`,
    publishedAt: "2026-07-18T00:00:00.000Z",
  },
  {
    version: "1.4.3",
    title: "Hermes Security Arsenal — Kali MCP + Nova-Arsenal",
    category: "docs",
    body: `## Added
- Repo guide: \`docs/ops/HERMES_CLONE_PIPELINE.md\` companion \`docs/ops/HERMES_SECURITY_ARSENAL.md\`
- Wiki: **Hermes Security Arsenal** (\`wiki-hermes-security-arsenal\`)
- Hermes skills: \`redteam-recon\`, \`kali-pentest\`, \`nova-arsenal\`
- Admin skill: \`.agents/skills/admin-hermes-security-ops/SKILL.md\`
- Script: \`scripts/install-hermes-security-arsenal.sh\`
- MCP template: \`templates/hermes/config-mcp-security.yaml.example\`
- SOUL.md template: \`templates/hermes/SOUL-security-workflows.md\`
- VPS runbook §4c — red-team install and workflow

## Integrations
- [MCP Kali Server](https://gitlab.com/kalilinux/packages/mcp-kali-server) — stdio client → Kali API :5000
- [Nova-Arsenal](https://github.com/Informant254/Nova-arsenal) — 240+ security tools via MCP

## Documented learnings
- Kali MCP is two-part: server on Kali VM, client on Hermes VPS via SSH tunnel
- Red-team recon builds on clone pipeline (routes.json → API map → scan → REPORT.md)
- Nova Docker optional; stdio MCP sufficient for Hermes gateway`,
    publishedAt: "2026-06-30T12:00:00.000Z",
  },
  {
    version: "1.4.2",
    title: "Hermes Website Clone Pipeline",
    category: "docs",
    body: `## Added
- Repo guide: \`docs/ops/HERMES_CLONE_PIPELINE.md\` — Pipeline B, verify, publish, learnings
- Wiki: **Hermes Website Clone Pipeline** (\`wiki-hermes-clone-pipeline\`)
- Hermes skills: \`clone-pipeline\` v2, \`clone-publish\`
- Admin skill: \`.agents/skills/admin-hermes-clone-ops/SKILL.md\`
- Scripts: \`hermes-pipeline-b.sh\`, \`publish-hermes-clone.sh\`
- SOUL.md template: \`templates/hermes/SOUL-clone-workflows.md\`

## Documented learnings
- verify-clone strict FAIL vs webcloner 5% PASS on linear.app — report both
- Vite public proxy requires \`allowedHosts\` + \`base\` path
- webcloner: pin \`pixelmatch@5.3.0\` for CJS compat
- Public compare URLs: \`/clone/<slug>/\` and \`/clone/qa/<slug>/\``,
    publishedAt: "2026-07-02T00:00:00.000Z",
  },
  {
    version: "1.4.1",
    title: "VPS & Hermes Operations Documentation",
    category: "docs",
    body: `## Added
- Repo runbook: \`docs/ops/VPS_HERMES_RUNBOOK.md\` — Mantra Forge + Hermes co-hosting, Telegram, Uteke MCP, Crawl4AI, dual-layer memory
- Wiki: **VPS & Hermes Operations** (\`wiki-vps-hermes-operations\`)
- Operations: **Hermes Agent on VPS** (\`ops-hermes-agent-runbook\`)
- Superadmin cockpit cross-link to co-hosted Hermes setup

## Documented learnings
- Telegram gateway must load \`.env\` via systemd \`EnvironmentFile\` and restart after token changes
- Hermes must not run from \`/root\` — use dedicated \`hermes\` user and \`WorkingDirectory=/home/hermes/projects\`
- Uteke Docker: bind \`0.0.0.0\` inside container to fix host connection reset on MCP HTTP
- Dual-layer memory: Hermes MEMORY for profile; Uteke for research and decisions`,
    publishedAt: "2026-07-01T00:00:00.000Z",
  },
  {
    version: "1.4.0",
    title: "Home UI, Settings Monitoring & Docs Sync",
    category: "docs",
    body: `## Added
- Settings modal sections: Account, Workspace, Integrations, Monitoring, Superadmin
- Monitoring tabs: System health (\`/api/health\`), Local pack audit (3-day IndexedDB index)
- Workspace → Forge capabilities tier matrix panel
- Project IR pipeline docs (\`projectIR.js\`) — deterministic schema + Prisma after Phase 1
- Free Learning Center empty state; \`canRunLlmTagPick\` gates LLM AI Pick on Team

## Fixed
- All wiki/seed copy aligned to **Free + Team** only (removed Pro marketing)
- AI Pick: Free = heuristic \`stackResolver\`; Team = LLM + tag pills
- Ayu Architect: single CTA in Configure Environment (no duplicate modal openers)
- Home tier copy centralized in \`src/data/forgeHomeCopy.js\``,
    publishedAt: "2026-06-30T00:00:00.000Z",
  },
  {
    version: "1.3.0",
    title: "Generation Engine Wiki & Quality Fixes",
    category: "docs",
    body: `## Added
- Wiki: Generation Engine — full pipeline (blueprint → scaffold → Phase 2/3 → validation)
- Wiki: Parameters & Scaffolding — AI Pick, Golden Paths, honest parameter matrix
- Wiki: Quality Gates — validator, P2.1 contract, boot check, self-correction

## Fixed
- \`forgeEngine.js\`: import \`FMAP\` for Phase 3 cross-file prompts (prevent ReferenceError)
- Golden Path presets: \`uiLibrary\` and \`formValid\` tag keys aligned with \`TAG_GROUPS\``,
    publishedAt: "2026-06-25T00:00:00.000Z",
  },
  {
    version: "1.2.2",
    title: "Documentation consistency pass",
    category: "docs",
    body: `## Fixed
- Tier tables aligned with \`tier-features.json\` and \`tierFileGate.js\` (file counts, MCP, harness, CI)
- Pack history retention corrected to **3-day** TTL (local + cloud)
- Learning Center copy: in-app dictionary vs Platform Docs articles clarified
- Internal wiki links (\`wiki-quick-start\`, etc.) now navigate in-app

## Improved
- Quick Start tier callouts for Ayu, MCP, Golden Paths, and Customize tags`,
    publishedAt: "2026-06-24T18:00:00.000Z",
  },
  {
    version: "1.2.1",
    title: "Polar-Inspired Wiki Redesign",
    category: "docs",
    body: `## Added
- Wiki landing page with hero banner, grouped sidebar navigation, and on-page TOC
- New articles: Quick Start, Problems We Solve, Core Features, IDE Integrations, Billing/MCP/API
- Card grid and problem/solution callout blocks in markdown renderer

## Improved
- Documentation seed syncs on startup (upsert by slug) so built-in articles stay current
- Wiki is now the default docs section with Introduction as landing page`,
    publishedAt: "2026-06-24T12:00:00.000Z",
  },
  {
    version: "1.2.0",
    title: "Platform Documentation & Wiki",
    category: "docs",
    body: `## Added
- Platform Docs page with Operations, Wiki, Learning Center, and Changelog sections
- Superadmin tab in Settings → Platform docs
- Persistent wiki articles and changelog entries in database
- ZIP export README and EXPORT_MANIFEST.json

## Improved
- MCP active-pack endpoint now requires authentication
- Server pack history merged in History view
- Team tier receives CI workflow and vitest smoke templates`,
    publishedAt: "2026-06-24T00:00:00.000Z",
  },
  {
    version: "1.1.0",
    title: "Trust & Boot Guarantee (Phase A/B)",
    category: "feature",
    body: `## Added
- P2.1 contract validator (schema ↔ API ↔ design entities)
- Enhanced boot check for package.json and Prisma syntax
- Ayu v2 structured JSON blueprint with tag injection
- IDE rule files: cursorrules, copilot-instructions, GEMINI.md

## Fixed
- Workspace crash from missing ChatbotPanel import
- FILES_CORE alignment with forgeEngine IDE filters`,
    publishedAt: "2026-06-20T00:00:00.000Z",
  },
  {
    version: "1.0.0",
    title: "Mantra Forge GA",
    category: "release",
    body: `## Initial release
- BYOK multi-provider generation (Anthropic, OpenAI, Gemini, OpenRouter)
- Better-Auth with HMAC-signed sessions
- Polar.sh billing webhooks
- MCP SSE server for Team tier
- Four-phase context pack generation engine`,
    publishedAt: "2026-06-01T00:00:00.000Z",
  },
];
