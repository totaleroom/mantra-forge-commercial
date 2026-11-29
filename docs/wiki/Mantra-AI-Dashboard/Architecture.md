---
title: Mantra AI Dashboard — Architecture
tags: [wiki, architecture, mantra-ai-dashboard]
date: 2026-07-05
---

# Arsitektur — Mantra AI Dashboard

## Batas Sistem

```mermaid
flowchart TB
  subgraph Internet
    WAUser[Pengguna WhatsApp]
  end

  subgraph VPS["VPS 43.157.223.29"]
    subgraph WAStack[WhatsApp Stack]
      GOWA[GOWA :3080]
      Hub[gowa-tenant-hub :8092]
    end

    subgraph Apps[Applications]
      Forge[Mantra Forge :3000]
      Dashboard[Mantra AI Dashboard :3002]
      Hermes[Hermes Gateway]
    end

    subgraph Data[Data]
      PG[(PostgreSQL)]
      Wiki[(Obsidian Wiki)]
    end
  end

  WAUser <--> GOWA
  GOWA --> Hub
  Hub -->|webhook| Dashboard
  Dashboard --> PG
  Dashboard -->|send| GOWA
  Hermes -->|poll /api/hermes| Dashboard
  Hermes -->|read docs| Wiki
  Forge -.->|optional billing| Hub
```

| Komponen | Port | Peran |
|----------|------|-------|
| Mantra Forge | 3000 | Context engine — **tidak** handle chatbot |
| Mantra AI Dashboard | 3002 | Chatbot config + inbox + RAG |
| GoWA | 3080 | WhatsApp engine |
| Tenant Hub | 8092 | Multi-tenant routing |
| Hermes | — | Agent orchestrator |

## Subdomain

| Host | Target |
|------|--------|
| `mantraroom.my.id` | Mantra Forge |
| `ai.mantraroom.my.id` | Mantra AI Dashboard |
| `wa.mantraroom.my.id` | GoWA (admin UI) |

## Request Flow — Inbound

1. Pesan WA → GoWA menerima
2. GoWA POST webhook → `https://ai.mantraroom.my.id/api/webhook/gowa`
3. Dashboard verifikasi HMAC signature
4. `screening.ts` — keyword, rate, jam
5. Insert `whatsapp_inbound` (status: `pending`)
6. Return `200 OK` segera (< 200ms)

## Request Flow — AI Reply

**Opsi A (recommended):** Hermes cron poll

```
Hermes setiap 30s:
  GET /api/hermes/pending
  for each message:
    POST /api/hermes/process/:id
```

**Opsi B:** Background job internal Dashboard (node-cron / queue)

Keduanya valid; Hermes poll menjaga Dashboard stateless dan mudah dimonitor.

## RAG Pipeline

```
Upload file → extract text → chunk 500 chars
  → OpenAI embed (text-embedding-3-small)
  → store KnowledgeBaseChunk.embedding (pgvector)

Inbound message → embed query
  → similarity search (threshold dari BotConfig)
  → top 3 chunks → LLM context
  → generate reply → GOWA send
```

**Performance tips:**

- Cache embedding per dokumen (invalidate on re-upload)
- Skip RAG jika `bot_config.ragEnabled = false`
- Limit working memory ke 10 pesan terakhir

## Security

- Webhook: HMAC-SHA256, `timingSafeEqual`
- Hermes API: Bearer token, constant-time compare
- LLM keys: encrypt at rest (libsodium / env fallback)
- Jangan expose GoWA ke publik tanpa nginx auth + IP allowlist

## Deploy

```bash
cd /home/hermes/projects/mantra-ai-dashboard
npm install
npx prisma migrate deploy
npm run build
# systemd atau pm2, port 3002
# nginx reverse proxy → ai.mantraroom.my.id
```

## Yang Tidak Dilakukan

- Obsidian **bukan** message broker
- Mantra Forge DB **tidak** di-query untuk chatbot
- Zetta CRM **bukan** dependency runtime MVP
