# Notifikasi Pembayaran via WhatsApp

## Alur otomatis
1. Member bayar via Mayar.id atau Polar.sh
2. Webhook `/api/webhooks/mayar` atau `/api/webhooks/polar` memproses tier
3. `notifyPaymentConfirmation()` kirim WA ke kontak yang `optedIn`

## Pesan contoh (Team)
```
✅ Pembayaran dikonfirmasi! Akun Mantra Forge Anda sekarang tier *Team*. Terima kasih! 🙏

https://mantraroom.my.id
```

## Registrasi nomor member
`POST /api/whatsapp/contacts` (session auth)
```json
{ "phone": "628123456789", "displayName": "Yura" }
```

## Test manual (Hermes token)
```bash
curl -X POST http://127.0.0.1:3000/api/whatsapp/notify/payment \
  -H "x-hermes-token: $HERMES_INTERNAL_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"email":"member@example.com","tier":"team","status":"active"}'
```

## Screening
Konfigurasi: `/home/hermes/whatsapp/screening.json`
