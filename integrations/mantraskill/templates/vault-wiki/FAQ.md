# MantraSkill — FAQ WhatsApp CS

## Produk
- **MantraSkill** — Sprint Karier 7 Hari
- URL: https://mantraskill.web.id
- Harga: IDR 148.000 / 90 hari akses penuh
- Checkout: LYNK.id (migrasi ke Mayar.id)

## Fitur member
- 5 modul kursus + Interview Simulator
- CV Builder ATS + AI scoring
- LinkedIn Optimizer, Cover Letter Generator
- Prompt Library 55+

## Alur aktivasi
1. Bayar via checkout
2. Dapat license key (WA otomatis setelah Mayar webhook)
3. Daftar di mantraskill.web.id dengan email + license key
4. Verifikasi email → Dashboard

## Keyword CS (auto-reply edge function)
| Keyword | Topik |
|---------|-------|
| harga, biaya | Pricing IDR 148k |
| aktivasi, license | Cara redeem key |
| bantuan, help | Handoff ke tim |
| refund | Proses komplain |

## Integrasi teknis
- Inbound webhook: Supabase `whatsapp-inbound`
- Payment webhook: Supabase `mayar-webhook`
- Outbound WA: Mantra Forge `/api/whatsapp/send` tenant `mantraskill`
- GoWA hub slug: `mantraskill`

## Kontak
- Email: hello00mantra@gmail.com
- Instagram: @hiimantra
