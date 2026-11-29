# GitHub Copilot Instructions — MindGraph

Read `.agent/INDEX.md` before editing. Entities: [object Object], [object Object], [object Object], [object Object], [object Object], [object Object]

---
type: MANIFEST
project: MindGraph
mode: app
---

# MindGraph — Agent Context Index

> ADHD-friendly note-taking app for users with fragmented thinking — captures quick notes and uses semantic + conceptual graph search to recall memories and surface forgotten connections.

## Project goal
What are you building?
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
• Deployment: Render (web service + managed Postgres)

## Stack (locked)
| Layer | Choice |
|---|---|
| Frontend | React + Vite |
| Backend | Hono |
| Database | PostgreSQL + Prisma + pgvector |
| Auth | Better Auth (email/password + passkeys) |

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
