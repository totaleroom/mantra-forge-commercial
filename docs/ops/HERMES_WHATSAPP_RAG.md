# WhatsApp Unofficial API + RAG + Screening — Panduan VPS Hermes

> **Audience:** Operator VPS `mantraroom.my.id` (Hermes + Uteke + Obsidian wiki).  
> **Bahasa:** Indonesia. **Last updated:** 2026-07-05.

Dokumen ini membandingkan library WhatsApp unofficial di GitHub/GitLab, merekomendasikan stack untuk VPS **3.6 GB RAM**, dan menjelaskan cara memasang **GOWA** dengan **RAG (knowledge base)**, **penanganan chat masuk**, dan **screening pesan**.

---

## ⚠️ Peringatan hukum & risiko

Semua API WhatsApp **unofficial** memakai reverse-engineering protokol WhatsApp Web. Ini **melanggar Terms of Service Meta** dan berisiko:

- Peringatan *"akun Anda mungkin berisiko"*
- Nomor diblokir permanen (terutama broadcast / volume tinggi)
- Protokol bisa rusak saat WhatsApp update

**Gunakan nomor sekunder** untuk bot/CS, bukan nomor pribadi utama. Untuk bisnis produksi volume tinggi, pertimbangkan [WhatsApp Cloud API resmi](https://developers.facebook.com/docs/whatsapp).

---

## 1. Perbandingan repo (GitHub / GitLab)

| Repo | Stars | Protokol | RAM | Webhook | Media gratis | Cocok VPS kecil? |
|------|-------|----------|-----|---------|--------------|------------------|
| **[GOWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice)** | ~4.2k | Go / whatsmeow | **Rendah** | ✅ HMAC | ✅ | **⭐ Terbaik** |
| **[WAHA](https://github.com/devlikeapro/waha)** engine **GOWS** | ~6.9k | Go / whatsmeow | Rendah | ✅ | ❌ Core (Plus $19) | ✅ Bagus |
| **[WAHA](https://github.com/devlikeapro/waha)** engine WEBJS | ~6.9k | Puppeteer/Chrome | **Tinggi** | ✅ | ❌ Core | ❌ Hindari |
| **[Evolution API](https://github.com/evolution-foundation/evolution-api)** | ~8.7k | Baileys (Node) | Sedang–tinggi | ✅ multi | ✅ | ⚠️ Berat untuk 3.6 GB |
| **[WuzAPI](https://github.com/asternic/wuzapi)** | ~800 | Go / whatsmeow | Rendah | ✅ HMAC | ✅ | ⚠️ Update jarang (2025) |
| **[Baileys](https://github.com/WhiskeySockets/Baileys)** | ~8.8k | Library TS | DIY | DIY | DIY | ❌ Harus bikin server sendiri |
| **[whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js)** | ~15k | Puppeteer | Tinggi | DIY | DIY | ❌ Sering putus sesi |
| **[WPPConnect](https://github.com/wppconnect-team/wppconnect-server)** | ~1k | Puppeteer | Tinggi | ✅ | ✅ | ❌ Sama masalah browser |

### Rekomendasi untuk VPS Anda

| Prioritas | Pilihan | Alasan |
|-----------|---------|--------|
| **#1** | **GOWA** | Go ringan, webhook + MCP built-in, media gratis, sudah ada jejak di VPS (`/tmp/go-whatsapp-web-multidevice`) |
| **#2** | **WAHA + GOWS** | Jika butuh ekosistem n8n / dashboard WAHA; jangan pakai engine WEBJS |
| **#3** | **Evolution API** | Hanya jika butuh integrasi Chatwoot/Typebot/Dify out-of-the-box |

**Jangan pakai:** yowsup (mati), whatsapp-web.js langsung, WPPConnect, atau engine WEBJS — semuanya browser-based dan boros RAM.

---

## 2. Arsitektur: WhatsApp → Screening → RAG → Balasan

```mermaid
flowchart LR
  WA[Pengguna WhatsApp] --> GOWA[GOWA REST :3080]
  GOWA -->|webhook HMAC| WH[Webhook Handler :8091]
  WH --> SCR{Screening}
  SCR -->|ditolak| IGN[Ignore / auto-reply]
  SCR -->|lolos| RAG[RAG Layer]
  RAG --> U[Uteke recall]
  RAG --> O[Obsidian vault grep]
  RAG --> LLM[Hermes / LLM BYOK]
  LLM --> GOWA
  GOWA --> WA
```

### Lapisan knowledge base (sudah ada di VPS)

| Sumber | Path / endpoint | Isi |
|--------|-----------------|-----|
| **Uteke** | `http://127.0.0.1:8767/mcp` | Memori semantik, keputusan, fakta proyek (`namespace: yura`) |
| **Obsidian vault** | `/home/hermes/vaults/mantra-wiki` | Wiki operasional, SOP, FAQ (Markdown) |
| **Hermes SOUL** | `~/.hermes/SOUL.md` | Persona + aturan balasan |

### Screening chat masuk (4 lapis)

1. **Allowlist** — hanya nomor/chat ID yang diizinkan (`WHATSAPP_ALLOWED_JIDS`)
2. **Blocklist kata** — spam, scam, kata kasar (`WHATSAPP_BLOCK_KEYWORDS`)
3. **Rate limit** — max N pesan per menit per pengirim
4. **Jam operasional** — di luar jam → balasan otomatis "kami buka jam …"

Opsional lapis 5: **AI triage** — LLM singkat klasifikasi `spam | sales | support | urgent` sebelum RAG penuh.

---

## 3. Instalasi GOWA di VPS

### Prasyarat

- Docker + docker compose
- Subdomain (contoh: `wa.mantraroom.my.id`) atau akses lokal `127.0.0.1:3080`
- Nomor WhatsApp sekunder untuk scan QR

### Otomatis (disarankan)

Dari repo Mantra Forge di VPS atau lokal, salin script lalu jalankan sebagai root:

```bash
sudo bash scripts/install-hermes-whatsapp-gowa.sh \
  --domain wa.mantraroom.my.id \
  --webhook-secret "$(openssl rand -hex 32)"
```

Script akan:

1. Membuat `/home/hermes/whatsapp/gowa/` (docker-compose + `.env`)
2. Menjalankan GOWA di port **3080** (localhost only)
3. Menginstal webhook handler Python di port **8091**
4. Menambahkan snippet Nginx + opsi Certbot
5. Menyalin template screening config

### Manual (ringkas)

```bash
# sebagai root
install -d -o hermes -g hermes /home/hermes/whatsapp/gowa
cd /home/hermes/whatsapp/gowa

# docker-compose.yml — lihat templates/hermes/gowa-docker-compose.yml
docker compose up -d

# Pairing: buka UI GOWA atau POST /devices untuk QR
curl -u admin:SECRET http://127.0.0.1:3080/
```

### Variabel lingkungan penting GOWA

| Variabel | Contoh | Fungsi |
|----------|--------|--------|
| `WHATSAPP_WEBHOOK` | `http://127.0.0.1:8091/webhook` | URL handler chat masuk |
| `WHATSAPP_WEBHOOK_SECRET` | random 64 hex | Verifikasi HMAC (wajib) |
| `WHATSAPP_WEBHOOK_EVENTS` | `message` | Hanya event pesan masuk |
| `WHATSAPP_WEBHOOK_IGNORE_JIDS` | `@g.us` | Abaikan grup (opsional) |
| `WHATSAPP_BASIC_AUTH` | `admin:password` | Lindungi REST API |

---

## 4. Webhook handler + RAG

Handler bawaan: `scripts/hermes-whatsapp-webhook-handler.py`

```bash
# Test lokal (sebagai user hermes)
cp templates/hermes/whatsapp-screening.env.example /home/hermes/whatsapp/.env
# Edit allowlist, UTEKE token, GOWA credentials
python3 /home/hermes/whatsapp/hermes-whatsapp-webhook-handler.py
```

Alur per pesan masuk:

1. Verifikasi header HMAC dari GOWA (`crypto.timingSafeEqual`)
2. Ekstrak `from`, `text`, `device_id`
3. Jalankan `screen_message()` — allowlist, keyword, rate, jam kerja
4. Jika lolos: `rag_context()` → Uteke HTTP + grep Obsidian vault
5. `generate_reply()` → panggil LLM (env `OPENROUTER_API_KEY` atau Hermes model)
6. `send_whatsapp()` → POST GOWA `/send/message`

### Isi knowledge base (RAG)

**Obsidian** — tambahkan folder di vault:

```
/home/hermes/vaults/mantra-wiki/WhatsApp/
├── FAQ.md           # pertanyaan umum pelanggan
├── PRODUK.md        # katalog / harga
├── SOP-ESKALASI.md  # kapan arahkan ke manusia
└── SCREENING.md     # aturan screening tambahan
```

**Uteke** — setelah sesi penting, ingat fakta:

```bash
# via Hermes MCP atau CLI
uteke_remember namespace=yura tags=whatsapp,faq "Jam operasional CS: 09-18 WIB"
```

---

## 5. Screening — konfigurasi contoh

File: `/home/hermes/whatsapp/screening.json`

```json
{
  "allowed_jids": ["628123456789@s.whatsapp.net"],
  "blocked_keywords": ["crypto", "pinjaman", "klik link"],
  "rate_limit_per_minute": 5,
  "business_hours": { "tz": "Asia/Jakarta", "start": "09:00", "end": "18:00" },
  "outside_hours_reply": "Terima kasih sudah menghubungi kami. Jam operasional 09:00–18:00 WIB.",
  "reject_reply": null,
  "human_handoff_keywords": ["bicara manusia", "cs", "komplain"]
}
```

Jika pesan mengandung `human_handoff_keywords` → handler mengirim notifikasi ke Telegram (`TELEGRAM_BOT_TOKEN`) dan membalas "Tim kami akan menghubungi Anda segera."

---

## 6. Integrasi Mantra Forge SaaS

GoWA terhubung langsung ke backend Hono di `/opt/mantra-forge`:

| Endpoint | Fungsi |
|----------|--------|
| `POST /api/whatsapp/webhook/inbound` | Terima pesan dari GOWA (HMAC) |
| `POST /api/whatsapp/contacts` | Member daftar nomor WA |
| `GET /api/whatsapp/inbound` | Antrian chat masuk |
| `POST /api/whatsapp/send` | Kirim pesan (Hermes token) |
| `POST /api/whatsapp/notify/payment` | Test notifikasi pembayaran |

**Payment flow:** Mayar/Polar webhook → `applySubscriptionToUser` → `notifyPaymentConfirmation` → GOWA kirim WA.

**Deploy penuh:**
```bash
sudo bash scripts/deploy-hermes-whatsapp-vps.sh --domain wa.mantraroom.my.id
```

## 7. Integrasi Hermes Agent

### Opsi A — Webhook handler standalone (disarankan awal)

Tidak mengubah `hermes-gateway`. Handler Python mandiri di systemd `hermes-whatsapp-webhook`.

### Opsi B — GOWA MCP langsung ke Hermes

GOWA v6+ mendukung mode MCP (`whatsapp mcp`). Tambahkan ke `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  gowa:
    url: http://127.0.0.1:3080/mcp
    headers:
      Authorization: "Basic <base64(admin:password)>"
```

Hermes bisa kirim/baca WA lewat tool MCP — cocok untuk agent proaktif, bukan inbox CS volume tinggi.

### Opsi C — Failover GOWA ↔ Evolution

Sesuai `ARCHITECTURE.md` Mantra Forge: untuk produksi SaaS multi-tenant nanti, bungkus keduanya di interface `WhatsAppProvider`. Di VPS personal Hermes, cukup GOWA tunggal.

---

## 8. Nginx + TLS (subdomain)

```nginx
# /etc/nginx/sites-available/wa.mantraroom.my.id
server {
    listen 443 ssl http2;
    server_name wa.mantraroom.my.id;

    # GOWA UI + API — restrict by IP or basic auth
    location / {
        proxy_pass http://127.0.0.1:3080;
        proxy_set_header Host $host;
        auth_basic "GOWA";
        auth_basic_user_file /etc/nginx/.htpasswd-gowa;
    }
}
```

Webhook handler **tidak** perlu publik — GOWA memanggil `127.0.0.1:8091` dari container/host yang sama.

```bash
sudo certbot --nginx -d wa.mantraroom.my.id
```

---

## 9. Checklist operasional

- [ ] Nomor sekunder dipakai (bukan nomor utama)
- [ ] `WHATSAPP_WEBHOOK_SECRET` random, tidak di git
- [ ] Allowlist diisi sebelum go-live
- [ ] Uteke + Obsidian vault berisi FAQ minimum
- [ ] Test: kirim pesan → webhook log → balasan RAG
- [ ] Monitor RAM: `docker stats gowa` (< 200 MB normal)
- [ ] Backup volume GOWA: `/home/hermes/whatsapp/gowa/storages`
- [ ] UFW: port 3080/8091 **tidak** dibuka publik (hanya 443 nginx jika perlu UI)

---

## 10. Troubleshooting

| Gejala | Penyebab | Perbaikan |
|--------|----------|-----------|
| QR tidak muncul | Port / auth salah | Cek `docker logs gowa`, basic auth |
| Webhook 401 | Secret tidak cocok | Samakan `WHATSAPP_WEBHOOK_SECRET` GOWA & handler |
| Balasan kosong | LLM key tidak set | Set `OPENROUTER_API_KEY` di `/home/hermes/whatsapp/.env` |
| Semua pesan diabaikan | Allowlist kosong/salah | Format JID: `628xx@s.whatsapp.net` |
| Sesi putus | WhatsApp update / ban | Scan QR ulang; cek apakah nomor kena warning |
| RAM penuh | WEBJS / Chromium | Pastikan pakai GOWA (Go), bukan WAHA WEBJS |

---

## 11. Referensi

- GOWA: https://github.com/aldinokemal/go-whatsapp-web-multidevice
- WAHA engines: https://waha.devlike.pro/docs/how-to/engines/
- Evolution API: https://github.com/evolution-foundation/evolution-api
- Perbandingan mendalam: https://github.com/Maheidem/waha-mcp-server/blob/main/knowledge-base/whatsapp-api-alternatives.md
- VPS Hermes runbook: [`VPS_HERMES_RUNBOOK.md`](./VPS_HERMES_RUNBOOK.md)
- Uteke memory: [`VPS_HERMES_RUNBOOK.md` §5](./VPS_HERMES_RUNBOOK.md)

---

## Skill & script terkait

| File | Fungsi |
|------|--------|
| `scripts/deploy-hermes-whatsapp-vps.sh` | Deploy penuh VPS (GOWA + SaaS + wiki + nginx) |
| `scripts/install-hermes-whatsapp-gowa.sh` | Instalasi GOWA saja |
| `scripts/hermes-whatsapp-webhook-handler.py` | Screening + RAG + balasan |
| `.agents/skills/hermes-whatsapp-rag/SKILL.md` | Instruksi agent |
| `templates/hermes/gowa-docker-compose.yml` | Compose GOWA |
| `templates/hermes/whatsapp-screening.env.example` | Env handler |
| `templates/hermes/hermes-whatsapp-webhook.service` | Systemd unit |

---

## 12. Tenant SaaS: MantraSkill (`mantraskill.web.id`)

Tenant kedua pada hub GoWA yang sama — **bukan** di-host di Mantra Forge DB, melainkan Supabase Edge Functions.

| Aspek | Mantra Forge (`mantraroom`) | MantraSkill (`mantraskill`) |
|-------|----------------------------|----------------------------|
| Inbound webhook | `/api/whatsapp/tenants/mantraroom/webhook/inbound` | Supabase `whatsapp-inbound` |
| Payment | Mayar → Mantra Forge webhook | Mayar → Supabase `mayar-webhook` |
| Outbound WA | Langsung GOWA | Via `/api/whatsapp/send` + `tenantSlug` |
| User DB | Prisma SQLite | Supabase PostgreSQL |

**Setup lengkap:** [`MANTRASKILL_INTEGRATION.md`](./MANTRASKILL_INTEGRATION.md)

**Source edge functions:** `integrations/mantraskill/supabase/functions/` — copy ke repo `push-love-link` saat live.
