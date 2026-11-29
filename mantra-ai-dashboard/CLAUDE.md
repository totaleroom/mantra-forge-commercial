# CLAUDE.md — Mantra AI Dashboard

**Instruksi build untuk AI agent (Cursor, Claude Code)**

## Prinsip Wajib

1. **Simplicity** — 4 layar MVP: Bot Config, KB, Inbox, Settings
2. **Performance** — webhook ack < 200ms; AI processing async
3. **Bot config first** — semua perilaku chatbot dari form, bukan hardcode
4. **Standalone** — jangan import dari Mantra Forge
5. **No Obsidian queue** — DB transactional only

## Yang Dibangun

Panel kontrol chatbot WA: owner atur persona + upload FAQ → AI balas otomatis via GOWA.

**Alur inti:**
```
WA → GOWA → POST /api/webhook/gowa → DB (pending)
Hermes poll GET /api/hermes/pending → POST /api/hermes/process/:id
→ RAG + LLM BYOK → GOWA send → status replied
```

## Stack

- Next.js 15 App Router, TypeScript, Tailwind, shadcn/ui
- Prisma + PostgreSQL (pgvector untuk RAG)
- GOWA REST (env: GOWA_BASE_URL, GOWA_DEVICE_ID, GOWA_BASIC_AUTH)
- Hermes: Bearer HERMES_INTERNAL_TOKEN

## Build Order

### Step 1 — BotConfig (PRIORITAS #1)

Tambah model `BotConfig` di `prisma/schema.prisma`.  
Buat halaman `/dashboard/bot` dengan form: persona, greeting, jam operasional, handoff keywords, fallback, rag toggle, model.

### Step 2 — Knowledge Base

`/dashboard/kb` — upload, list, delete, test search.

### Step 3 — Webhook

`src/app/api/webhook/gowa/route.ts` — HMAC verify dengan `crypto.timingSafeEqual`.

### Step 4 — Hermes API

```
GET  /api/hermes/health
GET  /api/hermes/bot-config
GET  /api/hermes/pending
POST /api/hermes/process/[id]
```

### Step 5 — Inbox UI

`/dashboard/inbox` — filter pending/replied/handoff.

## Jangan Build di MVP

- Zetta CRM Docker
- Obsidian schedule writer (`src/lib/obsidian.ts` — deprecate)
- Flow builder
- Follow-up sequences
- Multi-tenant kompleks

## Env (jangan hardcode credential)

```bash
GOWA_BASE_URL=http://127.0.0.1:3080
GOWA_DEVICE_ID=mantraskill
GOWA_BASIC_AUTH=admin:***  # dari VPS env
GOWA_WEBHOOK_SECRET=***
HERMES_INTERNAL_TOKEN=***
DATABASE_URL=postgresql://...
```

## Wiki Reference

Baca vault: `/home/hermes/vaults/mantra-wiki/Mantra-AI-Dashboard/PRD.md`
