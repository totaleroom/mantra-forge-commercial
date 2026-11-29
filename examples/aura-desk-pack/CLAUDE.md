# Aura Desk — Claude Code context

Read `.agent/INDEX.md` first. Follow build-order phases in order.

## Grounding
- Schema: `.agent/data/schema.md`
- API: `.agent/api/internal-conventions.md`
- Style: `.agent/conventions/code-style.md`

---
---
type: MANIFEST
project: Aura Desk
mode: app
---

# Aura Desk — Agent Context Index

> Agentic engineering context pack

## Project goal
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

## Stack (locked)
| Layer | Choice |
|---|---|
| Frontend | React + Vite |
| Backend | Next.js App Router |
| Database | PostgreSQL + Prisma |
| Auth | Better Auth |

## Source-of-truth layout
| Path | Purpose |
|---|---|
| `.agent/product/` | PRD, personas, MVP scope |
| `.agent/architecture/` | Stack, folders, data flows |
| `.agent/conventions/` | Code style, anti-patterns |
| `.agent/design-system/` | Design tokens |
| `.agent/data/` | Schema spec + seeds |
| `.agent/api/` | API conventions + security |
| `.agent/infra/` | Env, deploy, CI/CD |
| `.agent/build-order/` | Phased build checklist |

## Build order (execute in sequence)
1. [00-bootstrap.md](.agent/build-order/00-bootstrap.md)
2. [01-database.md](.agent/build-order/01-database.md)
3. [02-backend.md](.agent/build-order/02-backend.md)
4. [03-frontend.md](.agent/build-order/03-frontend.md)

## Grounding protocol (mandatory for AI agents)
1. Read this file before any code change
2. Align schema changes with `.agent/data/schema.md`
3. Follow `.agent/conventions/code-style.md`
4. Re-run `python scripts/sync-agent-context.py` after editing knowledge files

