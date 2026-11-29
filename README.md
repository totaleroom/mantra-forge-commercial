<div align="center">
  <!-- You can replace the src with an actual banner image link if you have one -->
  <h1>🌌 Mantra Forge</h1>
  <b>The Ultimate Context Architect for AI & Vibecoding</b><br><br>

  [![Proprietary License](https://img.shields.io/badge/License-Proprietary-ab2f00.svg?style=for-the-badge)](LICENSE)
  [![Node.js](https://img.shields.io/badge/Node.js-20+-green.svg?style=for-the-badge)]()
  [![React Vite](https://img.shields.io/badge/React-Vite-61DAFB.svg?style=for-the-badge)]()
  [![Prisma](https://img.shields.io/badge/Prisma-SQLite-blueviolet.svg?style=for-the-badge)]()
  [![Better Auth](https://img.shields.io/badge/Auth-Better--Auth-orange.svg?style=for-the-badge)]()
  [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=for-the-badge)](CONTRIBUTING.md)

  <p align="center">
    <i>Mantra Forge solves the "blank canvas" problem in AI-assisted coding by instantly translating natural language ideas into highly structured, 3-Tier AI Context Architectures.</i>
  </p>

  [Key Features](#-key-features) •
  [Quick Start](#-quick-start) •
  [For AI Agents](#-for-ai-agents) •
  [Deployment](#-universal-deployment) •
  [Releases](#-releases--changelog) •
  [Contributing](#-contributing)

</div>

---

## 🎯 What is Mantra Forge?

**Mantra Forge** is an advanced, multi-tenant SaaS *Context Engine* built for the modern AI developer. It translates natural language into comprehensive, ready-to-use project instructions (`CLAUDE.md`, `.cursorrules`, `schema.ts`, etc.). 

By using Mantra Forge, you ensure your AI Agents (**Cursor, Windsurf, Claude Code, OpenCode**) never lose project context, break architecture rules, or hallucinate dependencies.

### 🚀 Key Features

- **🧭 Guided Multi-Step Journey (NgodingPakeAI Aligned)**: 4-stage systematic pipeline (`Ide` → `PRD & Socratic Grill` → `InstaBox Staging Gate` → `Agent Tasks & Handoff`) alongside an instant toggle to Expert IDE Workbench.
- **🧠 10-Question Dynamic Socratic Engine**: Intent-aware domain questioning with Multi-Agent Swarm deliberation (Expander, Strategist, Challenger) compiling verified PRDs.
- **🛡️ InstaBox-First Human Checkpoint**: Ephemeral sandbox staging gate (50%–70% functional mockup) before touching production databases or backend logic.
- **🎻 Universal Agent Orchestra Handoff**: One-click integration manifests and CLI commands (`npx mantra link`) for Hermes, Dirac, Orca ADE, OpenCode 2, Claude Code, Cursor, AG CLI, and Oh-My-Pi.
- **🔐 Bring Your Own Key (BYOK)**: API keys stay client-side or use connected live inference engines without vendor lock-in.
- **⚡ Hybrid Scaffold Engine**: Tested templates for boilerplate + LLM for product docs.
- **🧩 Stack-aware scaffolding**: Prisma **or** Drizzle ORM, Better-Auth **or** Clerk **or** No-Auth/API-Key-Only.
- **✅ Quality scoring**: Post-generation validator checks build-order consistency, Prisma & `package.json` parseability.
- **🔌 MCP Server**: Connect Cursor / Claude Code to live context via SSE and stdio endpoints.
- **🔒 Concurrency hardening**: WAL + `busy_timeout`, `connection_limit=8`, in-process write queue, LRU session cache.
- **📋 Admin Control Plane (`/admin`)**: Interactive DAG runtime, user directory, bug trap logs, config approval diff gate, and internal version changelog (`v1.7.0`+).

---

## ⚡ Quick Start (Local Vibecoding)

Get the Context Engine running on your local machine in seconds. Zero configuration required for the default SQLite database!

```bash
# 1. Clone the repository
git clone https://github.com/totaleroom/mantra-forge2K.git
cd mantra-forge2K

# 2. Install dependencies & initialize the database
npm install
npx prisma db push

# 3. Start the application (Frontend + Backend)
npm run dev
```

> [!TIP]
> The UI will be available at `http://localhost:5173` and the Hono.js API at `http://localhost:3000`.

---

## 🗂️ Key Files (Architecture at a Glance)

| Path | Role |
| :--- | :--- |
| `server/index.ts` | Hono app entry — mounts routers, rate-limit middleware, session-cache logout hook, and admin routes (port `3000`) |
| `server/routes/admin.ts` | Superadmin control plane — user directory, runtime DAG nodes/edges, error traps, config diff gate, v1.7.0 changelog |
| `server/routes/agentic.ts` | Autonomous agent builder backend — planning, scaffolding, verification, and workspace persistence |
| `server/lib/agentic/` | Core engines: `blueprintEngine`, `intentBrainstormEngine`, `scaffoldEngine`, `executionSandbox`, `patchEngine` |
| `src/components/studio/StudioJourneySteps.jsx` | 4-stage guided journey stepper (`(1) Ide` → `(2) PRD` → `(3) Mockup` → `(4) Tasks`) |
| `src/components/studio/Step1IdeView.jsx` | Step 1 Ide & Intent canvas with Web Speech API and archetype pills |
| `src/components/studio/Step2SocraticView.jsx` | Step 2 10-Question Socratic inquiry and PRD document synthesizer |
| `src/components/studio/Step3InstaBoxView.jsx` | Step 3 InstaBox staging gate (65% mockup) with split-screen runtime DAG |
| `src/components/studio/Step4TasksHandoffView.jsx` | Step 4 Phased tasks Kanban and 8-agent orchestra connection hub (`npx mantra link`) |
| `server/auth.ts` | Better-Auth + Prisma; applies WAL/`busy_timeout` Pragmas at boot |
| `server/lib/concurrency/` | Pluggable `rateLimiter`, `sessionCache`, `writeQueue`, `semaphore` (each exposes `getStats()`) |
| `server/mcp.ts` + `server/routes/mcp-sse.ts` | MCP server (stdio) + SSE endpoint at `/api/mcp` (per-user generation semaphore) |
| `server/routes/{packs,telemetry,presets}.ts` | DB writes serialized via `enqueueWrite(() => prisma.$transaction(...))` |
| `src/lib/forgeEngine.js` | Persona prompts (`FORGE_ENGINEER_BASE`/`FORGE_AESTHETIC`) + `callAI` with 429 backoff |
| `src/lib/scaffoldEngine.js` | Stack-aware scaffold (`pickStack` → `orm`/`authVariant`), build-order exit criteria |
| `src/lib/validator.js` | Post-generation checks + weighted `score/100` + `gradeLabel` |
| `src/lib/projectIR.js` | Deterministic schema.md + Prisma after Phase 1 blueprint |
| `src/data/forgeHomeCopy.js` | Home panel tier copy (Free vs Team, Ayu, Learning Center) |
| `src/data/settingsConstants.js` | `SETTINGS_SECTIONS`, tier feature matrix |
| `server/data/documentationSeed.ts` | In-app wiki / Learning Center seed content |
| `prisma/schema.prisma` | Single source of truth for data models |
| `src/App.jsx` | Main React app |

Full system design: [`ARCHITECTURE.md`](./ARCHITECTURE.md). AI agent rules: [`AGENT.md`](./AGENT.md).

---

## 🤖 For AI Agents

If you are an **AI coding agent** (Cursor, Claude Code, Windsurf, Cline, OpenCode) continuing development on this repo, start here:

| Document | Purpose |
|----------|---------|
| **[`docs/agent/README.md`](./docs/agent/README.md)** | Hub — mandatory reading order |
| [`docs/agent/QUICKSTART.md`](./docs/agent/QUICKSTART.md) | Ports, env, commands, local takeover |
| [`docs/agent/TIERS.md`](./docs/agent/TIERS.md) | Subscription gates (aligned to code) |
| [`docs/agent/FLOWS.md`](./docs/agent/FLOWS.md) | Generation, auth, MCP, CI, DB flows |
| [`docs/agent/LEARNING.md`](./docs/agent/LEARNING.md) | Self-learning / feedback loop |
| [`docs/ops/CI.md`](./docs/ops/CI.md) | GitHub Actions & deploy pipeline |
| [`docs/ops/DATABASE.md`](./docs/ops/DATABASE.md) | SQLite today → Postgres migration path |
| [`docs/ops/VPS_HERMES_RUNBOOK.md`](./docs/ops/VPS_HERMES_RUNBOOK.md) | VPS ops — Mantra Forge + Hermes Agent, Telegram, Uteke, Crawl4AI |

**Example generated pack:** [`examples/mindgraph-pack/`](./examples/mindgraph-pack/) (55 files — what Mantra Forge outputs for end users).

**Canonical rules:** [`AGENT.md`](./AGENT.md) (mirrored by `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`).

### Subscription tiers (summary)

| Tier | Pack output | Highlights |
|------|-------------|------------|
| **Free** | 5 preview files | Heuristic AI Pick; handoff + INDEX + AGENTS + PRD + schema |
| **Team** | Full pack (~25–35 files) | LLM AI Pick, scaffold, Project IR, MCP, harness, telemetry CI |

**Superadmin** (`admin@mantra.com`) bypasses gates — not a customer plan.

Details: [`docs/agent/TIERS.md`](./docs/agent/TIERS.md). **Docs follow the app** — when in doubt, read `landingCopy.js` and `tierFileGate.js`.

---

## ☁️ Universal Deployment (Cloud & VPS)

Mantra Forge is built to run anywhere, from free cloud tiers to bare-metal servers.

### 🤖 Agentic VPS Deployment (The DevOps AI Skill)
Want to deploy on an Ubuntu/Debian VPS for 1000+ users? Mantra Forge comes with an automated deployment script!

1. SSH into your VPS.
2. Pull the repository.
3. Run the automated script:
   ```bash
   sudo bash scripts/deploy.sh --domain your-domain.com --email admin@your-domain.com
   ```
This script handles Nginx, PM2, Node, SQLite, and Certbot SSL automatically. Your app will be live and secure in under 2 minutes.

**Co-hosting Hermes Agent on the same VPS?** See [`docs/ops/VPS_HERMES_RUNBOOK.md`](./docs/ops/VPS_HERMES_RUNBOOK.md) for Telegram gateway, Uteke MCP memory, Crawl4AI web extraction, and separation from Mantra Forge at `/opt/mantra-forge`.

### 🟣 Cloud PaaS (Render / Vercel / Netlify)
- **Render.com**: Use the included `render.yaml` for a 1-click persistent deployment.
- **Vercel/Netlify**: Run `npm run build`. Serve the `dist` folder on the Edge and deploy the Hono backend as Serverless functions.

---

## 🎛️ Environment Parameters

Copy `.env.example` to `.env` and customize these values to mold the engine to your infrastructure.

| Parameter | Default | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | `file:./dev.db?...` | SQLite connection string. **Use `connection_limit=8`** (raised from 1) plus `socket_timeout=10000`. WAL mode + `busy_timeout=5000` are applied at boot in `server/auth.ts` via `prisma.$queryRawUnsafe`. |
| `PORT` | `3000` | Hono backend port (frontend dev runs on `5173`). |
| `BETTER_AUTH_SECRET` | *Required* | A 32+ char random string for HMAC-SHA256 session signing. |
| `BETTER_AUTH_URL` | `http://localhost:3000` | The public base URL of your backend application. |
| `SMTP_HOST` | *Optional* | Standard SMTP host for zero-budget email delivery via Nodemailer. |

> [!WARNING]
> **API Key Privacy**: There are NO environment variables for `OPENAI_API_KEY`. Mantra Forge is BYOK. Users provide keys in the browser.

---

## 📦 Releases & Changelog

We follow Semantic Versioning (`MAJOR.MINOR.PATCH`). 

- **v1.0.0 (Latest)**: Official Release. Included Agentic VPS Deployment script, Nodemailer SMTP support, and complete Better-Auth integration.
- *Check the [Releases Tab](../../releases) on GitHub for detailed changelogs, binaries, and future updates.*

---

## 🤝 Contributing

Mantra Forge operates under a **Proprietary License**, but we **love open contributions!** 
Whether you are fixing a bug, adding a new framework preset, or improving documentation, your PRs are highly appreciated and help make vibecoding better for everyone.

Please read our [Contributing Guidelines](CONTRIBUTING.md) before submitting a Pull Request. By submitting a PR, you agree to grant the project the rights to integrate your code.

---

## 📜 License

**Proprietary / All Rights Reserved.**  
You may view, fork, and submit Pull Requests to this repository for educational purposes or to improve the software. Commercial usage, unauthorized hosting as a SaaS, or redistribution is strictly prohibited without explicit written permission. See the [LICENSE](LICENSE) file for complete details.

<br>
<p align="center">
  <i>Built with ❤️ for the AI Vibecoding Generation.</i>
</p>
