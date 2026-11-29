# Mantra AI Dashboard

**Self-hosted AI WhatsApp control panel** — standalone dari Mantra Forge.

> Setup chatbot 10 menit. AI belajar dari katalog Anda, bukan bot generik.

## Prinsip

- **Simplicity** — Bot Config, KB, Inbox, Settings (bukan ERP)
- **Performance** — webhook cepat, AI async, tanpa Obsidian queue
- **Kustomisasi** — persona, jam, handoff, RAG dari form UI

## Stack

| Layer | Tech |
|-------|------|
| App | Next.js 15, TypeScript, Tailwind, shadcn/ui |
| DB | PostgreSQL + Prisma (satu skema) |
| RAG | pgvector + OpenAI embeddings (BYOK) |
| WA | GOWA REST via hub :8092 |
| Agent | Hermes poll `/api/hermes/*` |

## Quick Start

```bash
cd /home/hermes/projects/mantra-ai-dashboard
npm install
cp .env.example .env.local
npx prisma generate && npx prisma db push
npm run dev   # port 3002
```

## MVP Build Order

1. `BotConfig` model + UI form
2. Knowledge Base upload + embed
3. Webhook GOWA + screening
4. AI auto-reply
5. Inbox
6. Hermes API endpoints

## Docs

| File | Isi |
|------|-----|
| [PRD.md](./PRD.md) | Requirements v2 (simplified) |
| [CLAUDE.md](./CLAUDE.md) | Instruksi build untuk AI agent |
| Wiki | `/home/hermes/vaults/mantra-wiki/Mantra-AI-Dashboard/` |

## Bukan Scope v1

- Zetta CRM wajib
- Flow builder visual
- Obsidian sebagai antrian pesan
- Integrasi DB Mantra Forge

## License

Proprietary — Mantra ecosystem
