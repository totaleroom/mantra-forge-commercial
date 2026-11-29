---
title: Mantra AI Dashboard — PRD
tags: [wiki, prd, mantra-ai-dashboard]
version: 2.0
date: 2026-07-05
status: approved-for-build
owner: Yura
---

# Mantra AI Dashboard — Product Requirements Document

**Versi:** 2.0 (disederhanakan dari draft Hermes v1.0)  
**Perubahan utama:** Fokus simplicity, hapus Obsidian queue & Zetta wajib MVP, bot config sebagai fitur inti.

---

## 1. Visi & Konsep

**Mantra AI Dashboard** adalah panel kontrol **standalone** untuk chatbot WhatsApp berbasis AI — dipisahkan dari Mantra Forge agar:

- Hermes bisa memantau & mengorkestrasi tanpa membebani context engine
- Owner bisa mengatur persona, knowledge base, dan aturan balasan dari UI sederhana
- Performa webhook tidak terganggu beban Forge

> *"AI ini belajar dari katalog Anda — bukan bot generik. Setup 10 menit, tanpa flow builder rumit."*

### Bukan Ini

- Bukan pengganti Mantra Forge (context pack generator)
- Bukan ERP seperti Kolabo (payroll, akuntansi)
- Bukan omnichannel enterprise seperti HaloAI di v1

---

## 2. Prinsip Produk (Non-Negotiable)

| Prinsip | Implementasi |
|---------|--------------|
| **Simplicity** | MVP = 7 layar: Bot Config, Inbox (messaging UI), BYOK Providers, Triggers, Knowledge Base, Settings |
| **Performance** | Webhook < 200ms ack; proses AI async; cache embedding |
| **Mudah dikustomisasi** | Semua aturan chatbot = form JSON, bukan kode |
| **Standalone** | Repo, DB, port, deploy terpisah dari Forge |
| **BYOK** | API key LLM milik user — tidak disimpan di server production tanpa enkripsi |

---

## 3. Target User

| Segment | Kebutuhan |
|---------|-----------|
| Alumni MantraSkill | CS otomatis untuk kursus/produk digital |
| UMKM WA-first | Balas chat 24/7, FAQ produk |
| Operator VPS (Yura/Hermes) | Monitor satu dashboard, multi-tenant ringan |

**Pain:** Chat membludak, jawaban repetitif, tidak ada KB terpusat, SaaS mahal & vendor lock-in.

---

## 4. Arsitektur (Simplified)

```
┌─────────────────────────────────────────────────────────────┐
│  Mantra AI Dashboard (Next.js 15, port 3002)                │
│  ┌─────────────┐ ┌──────────────┐ ┌─────────────────────┐  │
│  │ Bot Config  │ │ Knowledge    │ │ Inbox / Conversations│  │
│  │ (form UI)   │ │ Base upload  │ │ pending / replied   │  │
│  └─────────────┘ └──────────────┘ └─────────────────────┘  │
│         │                │                    ▲             │
│         └────────────────┴────────────────────┘             │
│                          │                                  │
│              PostgreSQL + Prisma (satu skema)               │
│              pgvector untuk RAG (opsional enable)           │
└──────────────────────────┬──────────────────────────────────┘
                           │
         ┌─────────────────┼─────────────────┐
         ▼                 ▼                 ▼
   GOWA REST :3080   Hermes Agent      Obsidian Wiki
   (via hub :8092)   /api/hermes/*     (dokumentasi saja)
```

**Dihapus dari MVP:** Obsidian sebagai antrian pesan, Zetta CRM Docker wajib, dual Supabase SQL + Prisma.

---

## 5. Fitur MVP (P0) — Urutan Build

### 5.1 Bot Configuration (Prioritas #1)

Layar tunggal untuk mengatur seluruh perilaku chatbot:

- Nama tampilan, persona (tone), bahasa
- Pesan sambutan & di luar jam operasional
- Jam operasional + timezone
- Keyword handoff ke manusia (`human`, `cs`, …)
- Balasan fallback jika RAG tidak yakin
- Pilih model LLM (BYOK key di Settings)
- Toggle RAG on/off
- Similarity threshold RAG

**Acceptance:** Owner ubah persona → balasan berikutnya reflect perubahan tanpa redeploy.

### 5.2 Knowledge Base

- Upload TXT, MD, PDF
- Auto-chunk + embed (`text-embedding-3-small`)
- Daftar dokumen + hapus
- Test search dari UI ("coba tanya: berapa harga?")

### 5.3 Webhook Inbound

- `POST /api/webhook/gowa` dengan verifikasi HMAC (`crypto.timingSafeEqual`)
- Screening: blocklist, rate limit, jam operasional
- Simpan ke `whatsapp_inbound` + upsert `contacts`
- Ack cepat; proses AI via background job / Hermes poll

### 5.4 AI Auto-Reply

- Ambil bot_config + top-k RAG chunks + 10 pesan terakhir
- Generate via LLM BYOK
- Kirim via GOWA REST (`/send-message`)
- Update status `replied` + simpan `reply` text

### 5.5 Inbox (Messaging Command Center)

- Split-pane UI seperti aplikasi chat (thread list + bubble)
- Human takeover per percakapan (pause AI, balas manual)
- Automation per chat: **inherit** | **auto** | **off** | **delay**
- Polling real-time 5 detik; unread badge
- API: `/api/conversations`, takeover, human reply

### 5.6 BYOK Providers (Mantra Forge parity)

- Registry provider: OpenAI, Anthropic, Gemini, OpenRouter, Groq, DeepSeek, **custom**
- Auto-fetch models dari endpoint provider
- Test connection + simpan API key terenkripsi (`SETTINGS_ENCRYPTION_KEY`)
- Proxy LLM server-side — key tidak diekspos ke browser

### 5.7 Keyword Triggers

- CRUD trigger: keyword → auto_reply | handoff | tag | set_mode_off | set_mode_delay
- Match mode: any | all | exact
- Priority ordering; evaluasi sebelum LLM

### 5.8 Settings

- GOWA: base URL, device ID, webhook secret (env)
- LLM: provider + API key (encrypted at rest)
- Hermes token untuk `/api/hermes/*`

---

## 6. Roadmap 6 Fase

Lihat [[ROADMAP-6-PHASES]] untuk detail kompetitif.

| Fase | Fokus | Status |
|------|-------|--------|
| 1 | BYOK + Inbox + Triggers + Automation | ✅ Shipped |
| 2 | Pipeline Lite + Lead scoring | Planned |
| 3 | RAG Pro + Quotation | Planned |
| 4 | Omnichannel + Broadcast | Planned |
| 5 | Agentic + MCP | Planned |
| 6 | Enterprise white-label | Planned |

---

## 7. Fase P1 (Setelah MVP Stabil)

| Fitur | Deskripsi |
|-------|-----------|
| Pipeline sederhana | 3 stage: `new` → `hot` → `closed` (built-in, bukan Zetta) |
| Lead capture otomatis | Kontak baru → lead stage `new` |
| Hermes API lengkap | Poll pending, process, health |
| Lead scoring basic | Keyword + frekuensi chat |

---

## 8. Fase P2+ (Opsional — Jangan Blocking MVP)

- Follow-up sequence terjadwal
- Quotation template
- Broadcast terbatas (rate-aware)
- Sync Zetta CRM (opsional, bukan core)
- Multi-tenant penuh (slug per produk)
- Analytics dashboard

---

## 9. Skema Database (Prisma — Single Source)

Gunakan **hanya** `prisma/schema.prisma`. Model inti:

- `Conversation`, `Message` — thread messaging + human takeover
- `KeywordTrigger` — automation rules
- `BotConfig` — persona, BYOK provider, automation mode/delay
- `Contact`, `WhatsAppInbound`
- `KnowledgeBase`, `KnowledgeBaseChunk` (+ pgvector via migration)
- `Lead` (P1) — stage sederhana
- `ScreeningConfig` — bisa merge ke `BotConfig` untuk simplicity

**Hapus dari MVP:** `FollowUpSequence`, `Deal`, `Tenant` kompleks — tambah saat P2.

### Model BotConfig (baru)

```prisma
model BotConfig {
  id                  String   @id @default(cuid())
  displayName         String   @default("Asisten")
  persona             String   @db.Text
  greeting            String?  @db.Text
  outsideHoursReply   String?  @db.Text
  fallbackReply       String?  @db.Text
  handoffKeywords     String[] @default(["human", "cs"])
  timezone            String   @default("Asia/Jakarta")
  businessHoursStart  String   @default("09:00")
  businessHoursEnd    String   @default("21:00")
  maxReplyLength      Int      @default(500)
  ragEnabled          Boolean  @default(true)
  similarityThreshold Float    @default(0.75)
  model               String   @default("gpt-4o-mini")
  updatedAt           DateTime @updatedAt
}
```

---

## 10. API Hermes (Kontrak)

| Endpoint | Method | Fungsi |
|----------|--------|--------|
| `/api/hermes/health` | GET | Status app + GOWA reachability |
| `/api/hermes/bot-config` | GET | Baca config aktif |
| `/api/hermes/pending` | GET | Inbound status=pending (limit 20) |
| `/api/hermes/process/:id` | POST | Generate + kirim balasan |
| `/api/hermes/inbox` | GET | Daftar percakapan terbaru |

Auth: header `Authorization: Bearer $HERMES_INTERNAL_TOKEN`  
Verifikasi: `crypto.timingSafeEqual` — sama pola Mantra Forge.

---

## 11. Environment

```bash
DATABASE_URL=postgresql://...
GOWA_BASE_URL=http://127.0.0.1:3080
GOWA_DEVICE_ID=mantraskill
GOWA_WEBHOOK_SECRET=<from VPS, jangan commit>
HERMES_INTERNAL_TOKEN=<shared dengan Hermes>
SETTINGS_ENCRYPTION_KEY=<32-byte hex for BYOK at rest>
OPENAI_API_KEY=<BYOK fallback, optional jika user-set via Providers UI>
NEXTAUTH_URL=https://ai.mantraroom.my.id
NEXTAUTH_SECRET=<random>
```

**Jangan hardcode** `admin:hermes123` — gunakan env `GOWA_BASIC_AUTH`.

---

## 12. Out of Scope v1

- Flow builder visual (ala Cekat)
- Payment gateway / invoice otomatis
- Instagram / omnichannel
- Mobile app native
- White-label agency
- Voice / video WA
- Integrasi wajib ke Mantra Forge DB

---

## 13. Metrik Sukses v1

| Metrik | Target |
|--------|--------|
| Waktu setup bot pertama | < 10 menit |
| Webhook ack latency | < 200ms p95 |
| Akurasi balasan (sampling manual) | > 80% |
| Uptime dashboard | > 99% (VPS) |
| Owner bisa ubah persona tanpa dev | 100% |

---

## 14. Koreksi dari Draft Hermes v1.0

| Draft lama | Masalah | Perbaikan v2 |
|------------|---------|--------------|
| Obsidian schedule queue | Lambat, tidak transactional | DB only; Obsidian untuk wiki |
| Zetta CRM wajib MVP | +1 container, sync kompleks | Pipeline built-in; Zetta opsional P2 |
| 11 fitur di Phase 1 | Scope creep | 6 fitur MVP jelas |
| Prisma + Supabase SQL terpisah | Duplikasi skema | Prisma only |
| Credential di CLAUDE.md | Security risk | Env only |
| Hermes baca file Obsidian | Fragile | REST API poll |

---

## 15. Link

- [[README]] — index produk
- [[Architecture]] — diagram detail
- [[Hermes-Integration]] — panduan Hermes
- [[ROADMAP-6-PHASES]] — 6 fase melampaui kompetitor
- [[../Competitive-Analysis/Indonesian-WA-CRM-2026]] — kompetitor
- [[../Competitive-Analysis/Memory-RAG-Blueprint]] — blueprint memori
