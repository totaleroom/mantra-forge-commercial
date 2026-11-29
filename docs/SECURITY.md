# 🛡️ Kebijakan Keamanan Mantra Forge (Security Policy)

Keamanan data, privasi pengguna, dan integritas transaksi billing adalah prioritas mutlak di dalam pengembangan **Mantra Forge**. Dokumen ini menjabarkan komitmen kami terhadap perlindungan data sensitif serta panduan pelaporan jika Anda menemukan celah keamanan (*vulnerability*).

---

## 1. Kebijakan Kunci API (Bring Your Own Key - BYOK)

Mantra Forge beroperasi dengan model isolasi kunci API untuk meminimalkan paparan data kredensial pihak ketiga:

*   **Penyimpanan Klien Saja (Client-Side Storage)**: Seluruh Kunci API yang dimasukkan oleh pengguna (Anthropic, OpenAI, Gemini, OpenRouter) disimpan secara eksklusif di dalam memori penyimpanan lokal browser (*LocalStorage*) pengguna.
*   **Zero-Server Logging**: Server backend Hono dilarang keras merekam, menyimpan, atau mengirimkan kunci API LLM ke database backend. Kunci tersebut hanya diteruskan sebagai headers terenkripsi langsung ke penyedia kecerdasan buatan (LLM Providers).
*   **Enkripsi Sesi**: Koneksi antara client UI dan penyedia API dilindungi secara penuh menggunakan protokol HTTPS/TLS 1.3 untuk mencegah penyadapan data di tengah jalan (*man-in-the-middle attacks*).

---

## 2. Mitigasi Prompt Injection & Perlindungan PII

Mesin orkestrator Harness di Mantra Forge dilengkapi dengan perisai keamanan ganda di pintu gerbang masukan (*input*) dan keluaran (*output*):

1.  **Pendeteksi Heuristik (Regex Guard)**:
    Setiap ide atau arahan dari pengguna dievaluasi menggunakan filter regex heuristik untuk mendeteksi perintah manipulasi system prompt (seperti instruksi override, jailbreaks, atau pencurian rahasia sistem).
2.  **LLM Self-Guard**:
    Validator internal asinkron memvalidasi relevansi instruksi sebelum diteruskan ke model generator utama.
3.  **PII Scrubber**:
    Mendeteksi dan menyamarkan Informasi Identitas Pribadi (PII) seperti nomor kartu kredit, alamat email personal, atau data rahasia lainnya menggunakan pustaka sensor string asinkron guna melindungi privasi pengembang.

---

## 3. Otentikasi & Keamanan Transaksi Billing

*   **Timing-Safe Comparison**: Webhook transaksi dari Polar.sh billing diverifikasi secara ketat menggunakan fungsi aman `crypto.timingSafeEqual` untuk mencegah serangan siber berbasis durasi eksekusi kueri (*timing-attack leaks*).
*   **Strict Security Check**: Server akan mengabaikan kueri webhook dan mengembalikan status penolakan keras (HTTP 400/500) jika konfigurasi rahasia `POLAR_WEBHOOK_SECRET` di server kosong, atau jika header tanda tangan (*webhook-signature*) tidak disertakan.

---

## 4. Cara Melaporkan Celah Keamanan (Vulnerability Reporting)

Jika Anda menemukan celah keamanan di dalam Mantra Forge, harap **jangan** melaporkannya melalui GitHub Issues publik demi mencegah eksploitasi pihak ketiga.

Silakan ikuti prosedur pelaporan rahasia berikut:

1.  Kirimkan surel (email) laporan terperinci mengenai celah keamanan tersebut ke alamat: **security@totaleroom.com** (atau kontak pemilik proyek).
2.  Sertakan detail berikut:
    *   Deskripsi lengkap mengenai jenis kerentanan (misalnya, SQL injection, CORS bypass, XSS).
    *   Langkah-langkah reproduksi masalah secara terperinci (*proof of concept*).
    *   Saran perbaikan atau mitigasi taktis (jika ada).
3.  Tim kami akan memverifikasi laporan Anda dalam waktu **24–48 jam** dan merilis perbaikan patch keamanan secara senyap dalam waktu kurang dari 72 jam sebelum masalah dipublikasikan secara resmi di repositori.

---

## 5. Hardening Konkurensi, Rate Limiting & Session Cache

Selain keamanan kredensial, Mantra Forge memperketat permukaan serangan berbasis lalu lintas dan konkurensi:

*   **Rate Limiting Per-User & Per-IP**: Token bucket ganda (`server/lib/concurrency/rateLimiter.ts`). `aiProxyLimiter` (~90/menit, keyed per-user/per-workspace via signed cookie) membatasi proxy BYOK pada `/api/chatbot/query` & `/api/hermes/scaffold`; `abuseLimiter` (~600/menit, per-IP) menjaga seluruh `/api/*` dari banjir. Kedua limiter mengembalikan HTTP **429 + header `Retry-After`**. Karena bucket proxy di-key per-user, fan-out satu user tidak pernah mengantrekan atau men-throttle user lain di belakang IP/NAT yang sama.
*   **Signed-Cookie Session Cache**: `authMiddleware` mengonsultasikan LRU `SessionCache` (TTL ~30s, max 2000) yang di-key berdasarkan **signed session cookie** sebelum menyentuh Better-Auth/Prisma. Cache hanya menyimpan replay hasil sesi yang sudah divalidasi; **workspaceId tetap di-resolve ulang per-query** oleh route, sehingga isolasi multi-tenant tidak pernah dilewati oleh cache.
*   **Invalidasi Saat Logout**: `sessionLogoutInvalidator` (mounted di `POST /api/auth/sign-out`) menghapus entri cache ber-key-kan cookie setelah Better-Auth mencabut baris sesi. TTL ~30s menjadi safety net jika hook logout terlewat.
*   **Serialisasi Tulisan SQLite**: Seluruh tulisan DB melalui `WriteQueue` + `prisma.$transaction` (`packs.ts`, `telemetry.ts`, `presets.ts`) sehingga paling banyak satu tulisan in-flight per proses, dengan retry *exponential backoff* saat `SQLITE_BUSY`. Multi-tenant `workspaceId` filtering tetap berada di dalam body transaksi call site.
*   **Tuning SQLite**: `PRAGMA journal_mode=WAL` + `PRAGMA busy_timeout=5000` diterapkan saat boot via `prisma.$queryRawUnsafe`; `connection_limit=8` mengizinkan banyak pembaca konkuren. Tidak ada rahasia yang diekspos — hanya parameter koneksi dan mode journal.
*   **Observability Terbatas**: Statistik keempat modul konkurensi hanya tersedia via `GET /api/admin/concurrency` (superadmin `admin@mantra.com` saja).
