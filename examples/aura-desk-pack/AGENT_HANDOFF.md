---
handoff_version: "2.0"
target_environment: "Agentic Development Environment (Cursor / Claude Code / Windsurf / OpenCode)"
architecture_status: "LOCKED_SPEC"
primary_entity: "Tenant"
entities: ["Tenant", "User", "Contact", "Conversation", "Message", "KnowledgeDocument", "BotConfig"]
execution_mode: "semi-autonomous"
verification_command: "npx vitest run --passWithNoTests"
---

# Agent Handoff — Aura Desk

> **For AI Agents & Senior Developers:** This folder contains the **complete agentic context pack** for Aura Desk.
> Treat `.agent/INDEX.md` as the Single Source of Truth (SSoT). Do not deviate from the locked architecture.

## 🎯 High-Level Product Intent
What are you building?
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
• Deployment: Docker Container / Render / Coolify VPS

---

## 🤖 Multi-Agent Execution Roles & Contracts

When working in an agentic coding environment (or multi-turn subagents), adhere to the following contracts:

| Agent Role | Scope & Responsibilities | Grounding Files | Non-Negotiable Rules |
|---|---|---|---|
| **Architect / Planner** | Break down features, update schemas, verify build order | `.agent/INDEX.md`, `.agent/data/schema.md` | Never write feature code before schema contracts are locked. |
| **Implementer / Coder** | Write handlers, UI components, and business logic | `.agent/build-order/00–03`, `.agent/api/internal-conventions.md` | Strict multi-tenancy: always enforce `workspaceId` filtering. |
| **Verifier / QA** | Execute smoke tests, linting, typechecks, verify criteria | `tests/`, `.agent/build-order/*` exit criteria | Never mark a phase done without machine-verifiable exit criteria passing. |

---

## 📋 Phased Execution Task DAG

```mermaid
graph TD
    A[00-bootstrap: Setup runtime & env] --> B[01-database: Schema & migrations]
    B --> C[02-backend: API routes & Auth guards]
    C --> D[03-frontend: UI components & API wiring]
    D --> E[Verification: Smoke tests & Handoff sign-off]
```

1. **Phase 00 (Bootstrap):** `npm install` && copy `.env.example` → `.env` && verify dev boot.
2. **Phase 01 (Database):** Apply entities (Tenant, User, Contact, Conversation, Message, KnowledgeDocument, BotConfig) via ORM migrations.
3. **Phase 02 (Backend):** Implement endpoints for Tenant, User, Contact, Conversation, Message, KnowledgeDocument, BotConfig with strict `workspaceId` checks.
4. **Phase 03 (Frontend):** Build views conforming to `.agent/design-system/tokens.md`.

---

## ⚡ Fast Start (Bootstrap in 60s)
```bash
unzip aura-desk-main.zip && cd aura-desk
cp .env.example .env
npm install
python scripts/sync-agent-context.py   # compiles CLAUDE.md / .cursor/rules from .agent/
npm run dev
```

---

## 🔄 Continuous Session Checkpointing (A2A Handoff Protocol)

When finishing an agentic session or approaching LLM token limits, the active agent **MUST** produce a session checkpoint at the end of its response or write to `.agent/SESSION_CHECKPOINT.md`:

```markdown
### Session Checkpoint
- **Completed Tasks:** [List files created or modified with commit hash if available]
- **Current Phase:** [00-bootstrap | 01-database | 02-backend | 03-frontend]
- **Active Blockers / Edge Cases:** [Any unsolved issue, dependency gap, or test failure]
- **Exact Next Step for Next Agent:** [Specific prompt / task command to resume seamlessly]
```

---

## 🛡️ Security & Invariant Checklist
- [ ] Copy `.env.example` → `.env` with strong `BETTER_AUTH_SECRET`
- [ ] Multi-tenant queries filter by `workspaceId` on all DB calls
- [ ] No hardcoded API keys or provider URLs in frontend code
- [ ] Machine-verifiable exit criteria pass before advancing phases

---
*Generated by Mantra Forge — Context Architect for Agentic Engineering.*
