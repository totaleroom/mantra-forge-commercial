---
title: Blueprint Memori & RAG — Agent WhatsApp
tags: [wiki, blueprint, rag, memory, hermes, architecture]
date: 2026-07-05
status: canonical
---

# Blueprint Memori & RAG — Agent WhatsApp

> Kerangka 5 lapisan memori untuk chatbot penjualan/CS yang **tidak halusinasi** dan **mudah dikustomisasi**.

## Prinsip Desain

1. **Simplicity first** — jangan bangun ERP di dalam chatbot
2. **Performance** — RAG hanya saat perlu; cache embedding & jawaban FAQ
3. **Kustomisasi tanpa kode** — owner edit persona/KB dari dashboard
4. **Hermes sebagai orchestrator** — baca status via API, bukan file Obsidian sebagai antrian

---

## 5 Lapisan Memori

```mermaid
flowchart TB
  subgraph L1 [L1 Working Memory]
    WM[Sesi chat aktif — 10–20 pesan terakhir]
  end
  subgraph L2 [L2 Semantic / RAG]
    KB[Knowledge Base — FAQ, katalog, harga]
    VEC[pgvector embeddings]
  end
  subgraph L3 [L3 Episodic]
    EP[Riwayat percakapan per kontak]
  end
  subgraph L4 [L4 Procedural]
    PR[Aturan bisnis — jam, keyword, handoff]
  end
  subgraph L5 [L5 User Graph]
    UG[Profil kontak, stage pipeline, tags]
  end

  IN[Pesan masuk] --> SCR{Screening L4}
  SCR -->|lolos| WM
  WM --> KB
  KB --> VEC
  VEC --> LLM[LLM BYOK]
  EP --> LLM
  UG --> LLM
  PR --> LLM
  LLM --> OUT[Balasan WA]
  OUT --> EP
  OUT --> UG
```

| Lapisan | Isi | Storage | Update |
|---------|-----|---------|--------|
| **L1 Working** | Konteks percakapan saat ini | Redis / DB row `conversation_messages` | Setiap pesan |
| **L2 Semantic** | Dokumen produk, FAQ, SOP | `knowledge_base` + pgvector | Upload dari UI |
| **L3 Episodic** | Riwayat chat per nomor | `whatsapp_inbound` + thread summary | Setiap sesi |
| **L4 Procedural** | Jam operasional, blocklist, handoff | `bot_config` / `screening_config` | Form dashboard |
| **L5 User Graph** | Lead score, stage, preferensi | `contacts` + `leads` | Auto dari chat + manual |

---

## Alur Pesan (Happy Path)

```
WhatsApp → GOWA :3080 → Webhook Dashboard
  → Screening (L4): allowlist, keyword, rate, jam
  → Simpan inbound (L3)
  → Ambil working memory (L1) + profil (L5)
  → Query RAG (L2): top-3 chunk, threshold 0.75
  → Generate reply (LLM BYOK, system prompt dari bot_config)
  → Kirim via GOWA
  → Update lead stage jika sinyal beli terdeteksi (opsional fase 2)
```

**Jangan:** tulis setiap pesan ke Obsidian sebagai antrian — Obsidian untuk **dokumentasi & wiki**, bukan message broker.

---

## Screening (4 Lapis — Wajib)

1. **Allowlist JID** — hanya nomor/grup yang diizinkan (opsional)
2. **Blocklist kata** — spam, pinjaman, crypto
3. **Rate limit** — max N pesan/menit per pengirim
4. **Jam operasional** — di luar jam → balasan template dari `bot_config`

Opsional L5: **AI triage** singkat (`spam | sales | support | urgent`) sebelum RAG penuh — hemat token.

---

## Konfigurasi Chatbot (UI Prioritas #1)

Field yang **harus** bisa diedit owner tanpa developer:

| Field | Contoh | Efek |
|-------|--------|------|
| `displayName` | "CS MantraSkill" | Nama bot di balasan |
| `persona` | "Ramah, singkat, bahasa Indonesia santai" | System prompt |
| `greeting` | "Halo! Ada yang bisa dibantu?" | Pesan pertama / di luar konteks |
| `outsideHoursReply` | "Kami buka 09–21 WIB" | L4 procedural |
| `handoffKeywords` | human, cs, orang | Pause AI → flag manual |
| `fallbackReply` | "Saya cek dulu ke tim" | Jika RAG confidence < threshold |
| `maxReplyLength` | 500 | Performance + UX WA |
| `model` | gpt-4o-mini | BYOK — user pilih |
| `ragEnabled` | true/false | Matikan RAG → FAQ keyword saja |
| `similarityThreshold` | 0.75 | Kualitas vs recall |

Upload KB: PDF, MD, TXT → chunk 500 char → embed `text-embedding-3-small`.

---

## Agentic Actions (Fase 2 — Jangan di MVP)

| Aksi | Trigger | Tool Hermes |
|------|---------|-------------|
| Update pipeline stage | Kata "deal", "transfer", nominal | `PATCH /api/leads/:id` |
| Buat quotation | Permintaan harga eksplisit | Template + kirim WA |
| Follow-up | Tidak balas 24 jam | Cron + queue |
| Tag kontak | Intent terdeteksi | `POST /api/contacts/:id/tags` |

---

## Roadmap Prioritas

| Fase | Fitur | Alasan |
|------|-------|--------|
| **P0 MVP** | Bot config UI, KB upload, webhook, auto-reply, inbox | Core value + simplicity |
| **P1** | Pipeline 3-stage, lead capture, Hermes API | Monitoring tanpa kompleksitas |
| **P2** | Lead scoring, follow-up, quotation template | Paritas Jualin |
| **P3** | Multi-tenant, broadcast, Zetta sync opsional | Scale — bukan v1 |

---

## Anti-Patterns (Hindari)

- ❌ Obsidian sebagai message queue
- ❌ Zetta CRM wajib di MVP (tambah container + sync)
- ❌ Flow builder visual di v1 (kompleks seperti Cekat)
- ❌ Dual schema Prisma + raw Supabase SQL terpisah
- ❌ Menaruh logika bisnis di Mantra Forge (harus standalone)
- ❌ Hardcode credential GOWA di repo

---

## Integrasi Hermes

Hermes **memantau** via REST, bukan scrape Obsidian:

```
GET  /api/hermes/pending-inbound   — pesan belum dibalas (HMAC token)
POST /api/hermes/process/:id       — proses + balas
GET  /api/hermes/bot-config        — baca persona & rules
GET  /api/hermes/health            — status GOWA + DB
```

Token: `HERMES_INTERNAL_TOKEN` (sama pola Mantra Forge).

---

## Link Terkait

- [[Indonesian-WA-CRM-2026]] — analisis kompetitif
- [[../Mantra-AI-Dashboard/PRD]] — PRD produk
- [[../../WhatsApp/GOWA-OPERATIONS]] — operasi GOWA
