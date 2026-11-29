# Lovable Phase 1 — Review PR + Deploy Dasar (belum coding berat)

> **Untuk:** Agent Lovable di repo `push-love-link` / mantraskill.web.id  
> **Status VPS:** Cursor agent sudah perbaiki webhook Docker + AI Dashboard inbox.  
> **Tugas kamu:** Review PR mantra-forge dulu, konfirmasi schema, deploy minimal.

---

## PROMPT (copy ke Lovable)

```
Halo! Kita integrasikan MantraSkill WhatsApp dengan infrastruktur VPS yang sudah jalan.
Kamu belum perlu build fitur besar — mulai dengan REVIEW + DISCOVERY.

## Step 0 — Review PR mantra-forge (WAJIB baca dulu)

Buka dan review PR di repo mantra-forge (bukan push-love-link):
- PR #32: fix inbox + MantraSkill bridge
- Folder: `integrations/mantraskill/` di branch `cursor/inbox-mantraskill-bridge-730d`

Tolong jawab:
1. Apakah edge functions compatible dengan schema Supabase project hgqjpfswpxdxobrfqroq?
2. Apakah tabel `license_keys`, `profiles`, fungsi `has_role()` sudah ada?
3. Apakah kolom `profiles.phone` dan `profiles.license_key` ada?
4. Apa yang PERLU diubah sebelum copy ke push-love-link?

## Step 1 — Capability discovery (balas ke owner)

- Bisa deploy `supabase functions deploy`?
- Bisa run migration SQL?
- Bisa set secrets di Supabase dashboard?
- Repo push-love-link sudah link ke project Supabase mana?

## Konteks infrastruktur (JANGAN diulang dari nol)

```
User WA 6281311099023 (dan lainnya)
  → GoWA Docker device "mantraskill" (logged in 6282125086328)
  → Hub :8092 (baru diperbaiki: terima webhook internal)
  → AI Dashboard https://ai.mantraroom.my.id/dashboard/inbox
  → (nanti) Supabase edge functions

Outbound WA: SUDAH BISA — test kirim ke 6281311099023 sukses dari VPS.
Inbound: baru fixed — hub sempat reject 401 karena HMAC dari GoWA.
```

## Step 2 — Phase 1 deploy (hanya ini dulu)

### A. Migration (jika belum ada)
File: `integrations/mantraskill/supabase/migrations/20260705000000_whatsapp_inbound.sql`

**PERBAIKAN jika `has_role` tidak ada:** ganti policy jadi service-role only atau buat fungsi admin check yang sudah dipakai di project ini.

Tambahkan:
```sql
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles (phone);
```

### B. Deploy SATU function dulu: whatsapp-inbound
Jangan deploy mayar-webhook / activate-by-proof dulu sampai Phase 1 verified.

Secrets minimum:
- GOWA_WEBHOOK_SECRET (minta owner)
- MANTRA_FORGE_API_URL=https://mantraroom.my.id
- HERMES_INTERNAL_TOKEN (minta owner)

### C. Verifikasi
```sql
SELECT count(*) FROM whatsapp_inbound WHERE created_at > now() - interval '1 day';
SELECT column_name FROM information_schema.columns WHERE table_name='profiles';
```

## Step 3 — Balikan info ke owner

Kirim:
1. Screenshot/schema `profiles` + `license_keys`
2. Apakah `has_role` exists?
3. Hasil `supabase functions deploy whatsapp-inbound` (success/error log)
4. Kendala yang butuh akses owner

## JANGAN dulu (Phase 2+)
- mayar-webhook
- activate-by-proof  
- Ubah frontend checkout

Tunggu konfirmasi Phase 1 OK dari owner dulu.

## Test bersama setelah Phase 1
Owner kirim WA "harga" dari 6281311099023 → cek:
- Dashboard inbox: https://ai.mantraroom.my.id/dashboard/inbox
- Supabase whatsapp_inbound: row baru?
```

---

## Review PR integrations/mantraskill — temuan untuk Lovable

| File | Status | Catatan |
|------|--------|---------|
| `whatsapp-inbound/index.ts` | ⚠️ Perlu adapt | Kirim WA via Mantra Forge `/api/whatsapp/send` — pastikan HERMES token valid |
| `mayar-webhook/index.ts` | ⚠️ Phase 2 | Butuh `license_keys`, `profiles.license_key` di schema Lovable |
| `activate-by-proof/index.ts` | ⚠️ Phase 3 | Butuh `profiles.phone` — kolom mungkin belum ada |
| `migrations/...whatsapp_inbound.sql` | ⚠️ Cek `has_role()` | Gagal jika fungsi RLS tidak ada di push-love-link |
| `gowa-proxy.ts` | ✅ OK | HMAC verify + send pattern benar |
| `mayar-license.ts` | ⚠️ Cek schema | Asumsi `license_keys.used_by`, `profiles.license_expires_at` |

## Perbaikan yang disarankan sebelum Lovable copy

1. Ganti RLS policy jika `has_role` tidak ada
2. Tambah migration `profiles.phone` terpisah
3. Phase deploy: whatsapp-inbound → mayar → activate-by-proof
