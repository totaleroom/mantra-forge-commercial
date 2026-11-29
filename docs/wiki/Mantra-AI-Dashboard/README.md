---
title: Mantra AI Dashboard
tags: [wiki, product, mantra-ai-dashboard, hermes]
date: 2026-07-05
---

# Mantra AI Dashboard

**Standalone AI WhatsApp control panel** — terpisah dari Mantra Forge agar Hermes bisa memantau chatbot tanpa membebani context engine.

## Konsep Singkat

> Chatbot yang **belajar dari katalog Anda**, dikonfigurasi lewat **form sederhana**, di-host **sendiri** di VPS.

| Aspek | Keputusan |
|-------|-----------|
| Nama produk | **Mantra AI Dashboard** |
| Repo / path VPS | `/home/hermes/projects/mantra-ai-dashboard` |
| Subdomain target | `ai.mantraroom.my.id` (port terpisah dari Forge :3000) |
| Hub WA | GOWA tenant via hub :8092 (`mantraskill`, dll.) |
| Orchestrator | Hermes via `/api/hermes/*` |
| Database | PostgreSQL (Supabase atau Postgres lokal) + Prisma — **satu sumber skema** |

## Prinsip Produk (dari Yura)

1. **Simplicity** — MVP = config + inbox + auto-reply; bukan ERP
2. **Performance** — webhook cepat, RAG lazy, tanpa Obsidian sebagai antrian
3. **Kemudahan pengaturan** — owner edit persona/KB/jam tanpa developer
4. **Kustomisasi chatbot** — BYOK model, tone, fallback, handoff keywords

## Dokumen

| File | Isi |
|------|-----|
| [[PRD]] | Product requirements (versi disederhanakan) |
| [[ROADMAP-6-PHASES]] | 6 fase melampaui kompetitor |
| [[Architecture]] | Diagram & batas sistem |
| [[Hermes-Integration]] | Kontrak API untuk Hermes |

## Hubungan dengan Ekosistem Mantra

```
Mantra Forge (:3000)     → Context pack generator (TIDAK menjalankan chatbot)
Mantra AI Dashboard      → Monitor & konfigurasi WA chatbot (STANDALONE)
MantraSkill (Supabase)   → Produk alumni; edge functions → GoWA hub
Hermes                   → Agent yang poll Dashboard API + wiki Obsidian
GoWA (:3080)             → Engine WhatsApp shared multi-tenant
```

Forge dan Dashboard **boleh** share `HERMES_INTERNAL_TOKEN` dan GoWA hub, tetapi **tidak** share database atau process.

## Status Proyek

- [x] Scaffold Next.js 15 + Prisma di VPS
- [x] Analisis kompetitif & blueprint di wiki ini
- [x] PRD v2 + ROADMAP 6 fase
- [x] Bot Config UI + automation mode (auto/off/delay)
- [x] BYOK Providers (Forge parity) + auto-fetch models
- [x] Messaging Inbox UI + human takeover
- [x] Keyword triggers CRUD
- [ ] Deploy subdomain `ai.mantraroom.my.id` (DNS A record + SSL)
- [ ] E2E: pesan WA → auto-reply dari KB (butuh webhook GoWA → dashboard)
