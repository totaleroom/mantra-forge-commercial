# Prompt Lovable — MantraSkill + AI Dashboard + Aktivasi Bukti Pembayaran

> Copy-paste ke **Lovable Agent** di repo `push-love-link` (mantraskill.web.id).
> Infrastruktur VPS sudah menjalankan GoWA + AI Dashboard di `https://ai.mantraroom.my.id`.

---

## PROMPT UTAMA (copy semua)

```
Kamu developer MantraSkill (Lovable). Integrasikan dengan stack WhatsApp berikut:

## Arsitektur (sudah jalan di VPS)

WhatsApp user
  → GoWA device `mantraskill` (logged in)
  → Hub :8092 (/etc/gowa/tenants.json)
  → DUAL FORWARD:
      1. AI Dashboard: http://127.0.0.1:3002/api/webhook/gowa  (inbox + AI + bukti bayar)
      2. Supabase edge: whatsapp-inbound (keyword CS cepat)

Mayar webhook
  → Supabase: mayar-webhook (aktivasi otomatis by email/mobile)

Bukti pembayaran via WA (screenshot / teks)
  → Dashboard deteksi keyword/gambar
  → POST Supabase: activate-by-proof
  → Match user by phone / email / nama → aktivasi license → balas WA

## Tugas wajib di Supabase

### 1. Migration — pastikan profiles punya phone (indexed)

```sql
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS phone text;

CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles (phone);

-- Normalisasi: simpan format 628xxx (tanpa +)
COMMENT ON COLUMN public.profiles.phone IS 'WhatsApp number E.164 digits only, e.g. 628123456789';
```

Saat user registrasi di frontend, WAJIB simpan `profiles.phone` dari form (field phone sudah ada — sync ke DB).

### 2. Edge function: activate-by-proof

Copy dari repo mantra-forge:
`integrations/mantraskill/supabase/functions/activate-by-proof/index.ts`

Deploy:
```bash
supabase functions deploy activate-by-proof
```

Logic:
- Auth: Bearer SUPABASE_SERVICE_ROLE_KEY
- Input JSON: `{ phone, jid, body, hasImage, emailHint, nameHint }`
- Match urutan: profiles.phone → auth.users email → profiles.full_name ILIKE
- Jika match: activateLicenseForUser (reuse _shared/mayar-license.ts)
- Jika tidak match tapi ada phone: reserveLicenseKey + instruksi daftar
- Insert log ke whatsapp_inbound metadata type=payment_proof
- Kirim balasan WA via sendWhatsApp (Mantra Forge proxy)

### 3. Edge functions existing (deploy jika belum)

- whatsapp-inbound — keyword CS (harga, aktivasi, bantuan)
- mayar-webhook — payment.received dari Mayar.id

```bash
supabase functions deploy whatsapp-inbound mayar-webhook activate-by-proof
```

### 4. Supabase Secrets

| Secret | Nilai |
|--------|-------|
| GOWA_WEBHOOK_SECRET | *(sama VPS — minta owner)* |
| MANTRA_FORGE_API_URL | `https://mantraroom.my.id` |
| HERMES_INTERNAL_TOKEN | *(minta owner)* |
| MAYAR_MANTRASKILL_PRODUCT_ID | UUID produk Mayar |
| MANTRASKILL_SITE_URL | `https://mantraskill.web.id` |

### 5. Dashboard env (owner set di VPS .env.local)

```
MANTRASKILL_SUPABASE_URL=https://hgqjpfswpxdxobrfqroq.supabase.co
MANTRASKILL_SUPABASE_SERVICE_KEY=<service_role_key>
```

### 6. Frontend MantraSkill

- Form registrasi: `phone` wajib, simpan ke `profiles.phone` (format 628...)
- Dashboard user: tampilkan "Hubungi CS WhatsApp" → nomor GoWA
- Setelah checkout Mayar: tampilkan "Kirim bukti transfer ke WA ini jika belum auto-aktif"
- Admin `/admin`: tab whatsapp_inbound + filter payment_proof

### 7. Mayar

- Webhook URL: `https://hgqjpfswpxdxobrfqroq.supabase.co/functions/v1/mayar-webhook`
- Produk: MantraSkill Sprint 7 Hari — IDR 148.000
- extraData: `{ "source": "mantraskill" }`
- Isi customerMobile dari form checkout

## Flow aktivasi bukti pembayaran

1. User transfer manual / Mayar pending
2. User kirim WA: foto bukti + "sudah bayar email saya budi@mail.com"
3. Dashboard hub terima → activate-by-proof
4. Match email → license aktif → balas license key
5. User login mantraskill.web.id

## Aturan keamanan

- JANGAN expose SERVICE_ROLE_KEY atau HERMES token ke frontend
- Hanya edge functions + dashboard server yang call activate-by-proof
- Verify HMAC pada whatsapp-inbound

## Test

1. Kirim WA "harga" → dapat auto-reply
2. Kirim WA gambar + "bukti transfer email test@mail.com" → cek activate-by-proof log
3. Simulasi mayar-webhook payment.received
4. Cek https://ai.mantraroom.my.id/dashboard/inbox ada chat masuk

Laporkan ke owner secret yang masih kosong.
```

---

## Kenapa inbox kosong? (sudah diperbaiki di VPS)

| Masalah | Penyebab | Fix |
|---------|----------|-----|
| Inbox kosong | Hub hanya forward ke Supabase, bukan Dashboard | `webhook_urls` dual forward |
| Chat malam hari hilang | Outside hours tidak buat Conversation | Webhook sekarang tetap simpan ke inbox |
| Bukti bayar tidak auto-aktif | Belum ada activate-by-proof | Edge function + bridge di dashboard |

---

## Prompt singkat follow-up

```
Secrets Supabase sudah di-set. Deploy activate-by-proof, pastikan profiles.phone terisi saat registrasi, lalu test kirim bukti bayar ke nomor GoWA. Konfirmasi chat muncul di ai.mantraroom.my.id/dashboard/inbox.
```
