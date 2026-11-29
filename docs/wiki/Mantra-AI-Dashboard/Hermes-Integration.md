---
title: Hermes Integration — Mantra AI Dashboard
tags: [wiki, hermes, integration, mantra-ai-dashboard]
date: 2026-07-05
---

# Integrasi Hermes — Mantra AI Dashboard

Panduan agar Hermes agent memantau dan mengoperasikan chatbot **tanpa** membebani Mantra Forge.

## Filosofi

| Sebelum (salah) | Sesudah (benar) |
|-----------------|-----------------|
| Hermes baca file Obsidian schedule | Hermes poll REST API Dashboard |
| Logika chatbot di Forge | Logika di Dashboard standalone |
| Wiki = antrian pesan | Wiki = dokumentasi & analisis kompetitif |

Obsidian vault (`/home/hermes/vaults/mantra-wiki`) tetap dipakai Hermes untuk **membaca** PRD, analisis kompetitif, dan SOP — bukan untuk transactional chat.

## Autentikasi

```bash
# /opt/mantra-ai-dashboard/.env atau shared dengan Forge
HERMES_INTERNAL_TOKEN=<same token as Mantra Forge VPS>
```

Header setiap request:

```
Authorization: Bearer <HERMES_INTERNAL_TOKEN>
```

Server harus tolak dengan `500` jika token tidak dikonfigurasi; `401` jika invalid — gunakan `crypto.timingSafeEqual`.

## Endpoint

### Health check

```http
GET /api/hermes/health
```

Response:

```json
{
  "ok": true,
  "gowa": "reachable",
  "pendingCount": 3,
  "botConfigUpdatedAt": "2026-07-05T12:00:00Z"
}
```

### Baca bot config

```http
GET /api/hermes/bot-config
```

Hermes gunakan untuk menyusun system prompt sebelum memanggil LLM (jika proses di sisi Hermes).

### Poll pesan pending

```http
GET /api/hermes/pending?limit=20
```

### Proses & balas

```http
POST /api/hermes/process/:inboundId
```

Dashboard: RAG → LLM → GOWA send → update status.

## Cron Hermes (contoh)

Tambahkan di skill atau cron Hermes:

```yaml
# setiap 30 detik saat jam operasional
- name: mantra-ai-wa-reply
  schedule: "*/30 * * * * *"
  steps:
    - http_get: "http://127.0.0.1:3002/api/hermes/health"
    - http_get: "http://127.0.0.1:3002/api/hermes/pending"
    - for_each: process inbound via POST /api/hermes/process/:id
```

## Wiki yang Harus Dibaca Hermes

Saat membangun atau debug chatbot, baca vault:

1. `Mantra-AI-Dashboard/PRD.md` — scope produk
2. `Competitive-Analysis/Memory-RAG-Blueprint.md` — lapisan memori
3. `WhatsApp/GOWA-OPERATIONS.md` — pairing & credential (dari env, bukan hardcode)

Perintah Obsidian MCP:

```text
search vault for Mantra AI Dashboard
read Mantra-AI-Dashboard/PRD
wiki save hermes-check — processed N pending messages
```

## Monitoring Checklist

- [ ] `GET /api/hermes/health` → `ok: true`
- [ ] GoWA device `logged_in`
- [ ] `pendingCount` tidak menumpuk > 50
- [ ] Bot config `updatedAt` sesuai perubahan owner
- [ ] Log error webhook di journalctl / pm2

## Hubungan dengan Mantra Forge

Forge tetap menyediakan `/api/whatsapp/send` untuk produk lain (MantraSkill edge functions). Dashboard bisa:

- **Langsung** ke GoWA (same VPS, lebih cepat), atau
- **Via hub** `:8092` untuk multi-tenant

Jangan duplikasi tenant config — sumber kebenaran tenant: `/etc/gowa/tenants.json` + Prisma `WhatsAppTenant` di Forge **atau** env Dashboard per deploy.

Untuk MVP single-tenant (`mantraskill`), cukup env `GOWA_DEVICE_ID=mantraskill`.
