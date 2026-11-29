# Prompt Lovable — Discovery & Kolaborasi dengan Cursor VPS Agent

> **Tujuan:** Buka rasa ingin tahu Lovable agent, minta dia jelaskan capability-nya, dan sinkronkan pekerjaan Supabase/MantraSkill dengan infrastruktur VPS yang sudah jalan.
> Copy-paste ke chat Lovable di repo `push-love-link`.

---

## PROMPT UTAMA (copy semua)

```
Halo! Saya sedang membangun integrasi WhatsApp CS + aktivasi pembayaran MantraSkill.
Di sisi VPS, Cursor Cloud Agent sudah menyiapkan infrastruktur. Kamu (Lovable) bertanggung jawab di sisi Supabase + frontend.

Sebelum coding, tolong jawab dulu pertanyaan discovery ini — supaya kita sinkron:

## 1. Capability check (jawab jujur apa yang bisa / tidak bisa)

- Bisakah kamu deploy Supabase Edge Functions (`supabase functions deploy`)?
- Bisakah kamu set Supabase secrets via dashboard/CLI?
- Bisakah kamu edit schema `profiles` (tambah kolom `phone`, index)?
- Bisakah kamu akses Mayar.id webhook config (hanya URL, bukan secret)?
- Apakah repo ini sudah terhubung ke project Supabase `hgqjpfswpxdxobrfqroq`?
- Tabel apa saja yang SUDAH ada: `profiles`, `license_keys`, `whatsapp_inbound`?

## 2. Konteks infrastruktur (sudah jalan — jangan diulang dari nol)

```
WhatsApp user
  → GoWA Docker (device: mantraskill, logged in, nomor 6282125086328)
  → Webhook HARUS ke host.docker.internal:8092/hub (bukan 127.0.0.1 — bug Docker)
  → Hub multi-tenant → DUAL FORWARD:
      A) AI Dashboard: http://127.0.0.1:3002/api/webhook/gowa  (inbox + AI)
      B) Supabase: .../functions/v1/whatsapp-inbound  (keyword CS)

AI Dashboard production: https://ai.mantraroom.my.id
GoWA admin UI: https://wa.mantraroom.my.id/  (BUKAN /dashboard — route tidak ada)
  Login basic auth: admin + password dari owner VPS

MantraSkill site: https://mantraskill.web.id
Supabase: hgqjpfswpxdxobrfqroq
```

## 3. Masalah yang BARU SAJA diperbaiki (VPS side)

| Masalah | Penyebab | Status |
|---------|----------|--------|
| Inbox kosong | GoWA Docker tidak bisa reach hub 127.0.0.1:8092 | ✅ fix host.docker.internal |
| Hub hanya ke Supabase | tenants.json tidak include dashboard | ✅ dual forward |
| GoWA "cannot GET /dashboard" | GoWA tidak punya route /dashboard | ✅ redirect ke / |
| Kontak tidak terlihat | Belum ada halaman Kontak | ✅ /dashboard/contacts |

**Tolong konfirmasi:** setelah fix, kirim WA test ke nomor GoWA — apakah row baru muncul di Supabase `whatsapp_inbound`?

## 4. Yang HARUS kamu kerjakan (urutan prioritas)

### P0 — Supabase schema
```sql
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles (phone);
-- Normalisasi: simpan 628xxx tanpa +
```

Saat registrasi frontend: **wajib** simpan `profiles.phone`.

### P0 — Deploy edge functions
Copy dari repo mantra-forge `integrations/mantraskill/supabase/functions/`:
- `whatsapp-inbound` — keyword CS
- `mayar-webhook` — aktivasi otomatis Mayar
- `activate-by-proof` — match bukti bayar by phone/email/nama

```bash
supabase functions deploy whatsapp-inbound mayar-webhook activate-by-proof
```

### P0 — Secrets (minta owner jika belum ada)
| Secret | Untuk apa |
|--------|-----------|
| GOWA_WEBHOOK_SECRET | Verify HMAC webhook |
| HERMES_INTERNAL_TOKEN | Kirim WA via Mantra Forge proxy |
| MANTRA_FORGE_API_URL | https://mantraroom.my.id |
| MAYAR_MANTRASKILL_PRODUCT_ID | Filter produk Mayar |
| MANTRASKILL_SITE_URL | https://mantraskill.web.id |

### P1 — Flow aktivasi bukti pembayaran manual
User kirim WA: foto bukti + "sudah bayar email budi@gmail.com"
→ Dashboard deteksi → POST `activate-by-proof`
→ Match: phone → email → nama di `profiles`
→ Aktivasi `license_keys` + balas license key via WA

### P1 — Mayar webhook
URL: `https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/mayar-webhook`
Events: payment.received, transaction.paid

### P2 — Frontend
- Tampilkan "Kirim bukti ke WA" setelah checkout
- Admin tab: whatsapp_inbound + filter payment_proof

## 5. Info yang SAYA BUTUHKAN dari kamu (balas di chat)

Tolong kirim balik ke owner:

1. **Screenshot atau list** tabel Supabase yang relevan (schema `profiles`, `license_keys`)
2. **Status deploy** edge functions (deployed / belum / error log)
3. **Sample row** dari `whatsapp_inbound` setelah WA test
4. **Apakah** `profiles.phone` sudah terisi untuk user existing?
5. **Kendala** apa yang tidak bisa kamu lakukan tanpa akses owner?

## 6. Test bersama (lakukan setelah deploy)

```
1. Owner kirim WA "harga" ke 6282125086328
2. Cek Supabase whatsapp_inbound → row baru?
3. Cek https://ai.mantraroom.my.id/dashboard/inbox → chat muncul?
4. Simulasi mayar-webhook dengan payload sandbox
5. Kirim bukti bayar + email → activate-by-proof jalan?
```

## 7. Aturan keamanan
- JANGAN expose SERVICE_ROLE_KEY atau HERMES token ke frontend
- Hanya edge functions + server yang call API sensitif

---

Setelah jawab discovery di atas, mulai dari P0. Laporkan progress per step.
```

---

## Prompt singkat follow-up

```
WA test sudah dikirim. Tolong cek:
1. SELECT count(*) FROM whatsapp_inbound WHERE created_at > now() - interval '1 hour';
2. Apakah activate-by-proof sudah deployed?
3. Kirim balik schema profiles (kolom phone ada atau belum?)
```

---

## Untuk owner: credentials GoWA UI

| URL | Catatan |
|-----|---------|
| https://wa.mantraroom.my.id/ | GoWA UI (pairing QR, devices) — **bukan** `/dashboard` |
| Login | `admin` + password di `/etc/nginx/.htpasswd-gowa` VPS |
| https://ai.mantraroom.my.id/login | AI Dashboard inbox |

```bash
# Lihat password GoWA nginx di VPS:
ssh root@43.157.223.29 'cat /root/.hermes-whatsapp-credentials | grep GOWA_BASIC'
```
