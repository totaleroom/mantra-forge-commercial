# 🏛️ Mantra Forge — Dokumen Arsitektur & Spesifikasi Rekayasa Sistem

Dokumen arsitektur ini memetakan detail internal dari **Mantra Forge Context Engine** untuk memberikan pemahaman tingkat lanjut mengenai keputusan desain sistem, alur orkestrasi asinkron, serta optimalisasi batas token dan perlindungan data.

---

## 1. Deployment Architecture (Universal)

Mantra Forge uses an isomorphic build (Vite React + Hono.js) that compiles into standard JS bundles. This allows for:
- **Cloud-Native Containerization**: A single `docker-compose.yml` spins up the entire stack seamlessly.
- **PaaS Deployment**: Ready to deploy on Vercel, Render.com, or Cloudflare Pages with zero config changes.
- **Agentic DevOps**: Built-in `.agents/skills/mantra-vps-deployment` for AI-automated bare-metal installations.

---

## 1. Alur Transmisi Data E2E (Sequence Diagram)

Diagram di bawah menggambarkan interaksi sinkron dan asinkron antara pengguna, UI React, Hono SaaS Backend, Prisma ORM, SQLite DB, dan AI Provider saat pembuatan paket konteks dilakukan:

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Pengembang (User)
    participant UI as Mantra Client UI (Vite)
    participant API as Hono Backend Server
    participant DB as SQLite (via Prisma)
    participant LLM as AI LLM Engine (BYOK)

    Dev->>UI: Input ide produk & pilih kombinasi tags
    activate UI
    UI->>API: POST /api/packs (Verifikasi Sesi & Kuota Tier)
    activate API
    API->>DB: Query User & Workspace subscription status
    activate DB
    DB-->>API: Mengembalikan detail membership & tier
    deactivate DB
    API-->>UI: Verifikasi sukses (Kunci token disetujui)
    deactivate API

    UI->>LLM: Kirim payload prompt (Prompt + User API Key)
    activate LLM
    Note over LLM: Evaluasi System Prompt (MANTRA_META_SYS)<br/>& dynamic context injection
    LLM-->>UI: Streaming respon dokumen berkas 3-Tier
    deactivate LLM

    UI->>API: POST /api/packs (Simpan riwayat packs ke DB — non-blocking)
    activate API
    API->>DB: Tulis data ContextPack & GeneratedFile via WriteQueue + prisma.$transaction
    activate DB
    DB-->>API: Berhasil tersimpan
    deactivate DB
    API-->>UI: Konfirmasi penyimpanan sukses (saveStatus: saved)
    deactivate API

    UI-->>Dev: Tampilkan dynamic island & tombol unduh file pack
    deactivate UI
```

---

## 2. Struktur Desain Konteks 3-Tier (Tiered Context Lifecycle)

Mantra Forge menerapkan sistem pemisahan atensi kueri yang ketat guna menekan konsumsi token masukan (*input context limits*) tanpa mendegradasi kepatuhan AI Agent terhadap aturan proyek.

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        TIER 1: ATTENTION ANCHORS                       │
│           (session.md, task.md - Diperbarui setiap siklus)            │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (Navigasi Kueri / Pointer)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        TIER 2: SYSTEM KNOWLEDGE                        │
│     (CLAUDE.md, PRD.md, schema.ts, DESIGN.md - Dokumen Arsitektur)     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ (Aturan Operasional / Sandbox)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         TIER 3: TOOLING & SKILLS                       │
│        (.cursorrules, SKILL.md - Whitelist Perintah & Linter)          │
└────────────────────────────────────────────────────────────────────────┘
```

### Integrasi Kontrak Visual (DESIGN.md)
Mantra Forge secara otomatis menghasilkan berkas `DESIGN.md` yang mematuhi standar spesifikasi token desain Google Labs. Kontrak ini menyimpan token warna, tipografi, spacing, dan border-radius dalam format YAML terstruktur di bagian front matter, diikuti oleh narasi desain rasional di bagian body. AI Agent menggunakan berkas ini sebagai pedoman visual mutlak untuk mencegah degradasi gaya atau ketidakselarasan antarmuka.

### Mekanisme Dynamic Token Budgeting
Fungsi `prioritizeContext` pada modul `.agent/harness.ts` bertugas menyaring payload data besar (hingga **156.000 token**) sebelum dikirim ke API:
1. **Kategori Penilaian**: Berkas dievaluasi berdasarkan prioritas tier. Berkas Tier 1 mendapat alokasi penuh, Tier 2 mendapat alokasi proporsional, dan Tier 3 dipangkas jika mendesak.
2. **Pemangkasan Heuristik**: Bagian dokumentasi yang redundan akan dihapus terlebih dahulu sebelum memotong bagian definisi tipe data (TypeScript schemas).
3. **Hard Cap Enforced**: Sistem menjamin batas maksimal **100.000 token** tidak terlampaui demi mencegah kegagalan kueri API akibat kelebihan kapasitas token (*context window exhaustion*).


---

## 3. Desain Mesin RAG Otonom (.agent/rag.ts)

Sistem RAG (Retrieval-Augmented Generation) yang dibangun di Mantra Forge memanfaatkan arsitektur pencarian hibrida yang tangguh terhadap kesalahan representasi kueri:

```mermaid
graph TD
    A[Kueri Natural User] --> B{Penyaring Kueri / Guard}
    B -->|Lulus Keamanan| C[Keyword BM25 Mockup Search]
    B -->|Lulus Keamanan| D[Vector Cosine Similarity Search]
    C --> E[Hybrid Rank Fusion]
    D --> E
    E --> F[Self-Correcting Evaluation Loop]
    F -->|Relevansi < 85%| G[Query Rewriter Engine]
    G --> B
    F -->|Relevansi >= 85%| H[Sajikan Konteks ke Prompt Generator]
```

### Self-Correcting Loop
Jika dokumen yang diambil oleh mesin pencari memiliki skor relevansi semantik di bawah ambang batas **85%**, Query Rewriter Engine akan diaktifkan secara otomatis untuk memformulasi ulang istilah kueri, melakukan perluasan sinonim, dan mencari ulang dokumen tanpa menginterupsi pengguna.

---

## 4. Keamanan Database SQLite di Bawah Konkurensi Ekstrim

SQLite memakai *file locking* dengan satu penulis aktif pada satu waktu (*single-writer*). Mantra Forge sekarang menggabungkan tuning Prisma + empat modul konkurensi pluggable (`server/lib/concurrency/`) untuk menghilangkan serialisasi per-panggilan dan mencegah galat `SQLITE_BUSY`:

*   **WAL Mode + `busy_timeout` at Boot**: `server/auth.ts` menjalankan `PRAGMA journal_mode=WAL` dan `PRAGMA busy_timeout=5000` sekali saat boot via `prisma.$queryRawUnsafe`. WAL memberikan *one writer + many concurrent readers* (baca tidak diblokir tulis). **Penting**: `PRAGMA journal_mode=WAL` mengembalikan sebuah baris, jadi wajib memakai `$queryRawUnsafe` — `$executeRawUnsafe` menolak pernyataan yang mengembalikan hasil pada SQLite.
*   **Connection Pool `connection_limit=8`** (sebelumnya 1, di `.env.example` & `docker-compose.yml`): session reads dan GET tidak lagi mengantri pada satu koneksi. Tulisan tetap berurutan via WriteQueue + `$transaction`.
*   **Socket Timeout**: `socket_timeout=10000` (10 detik) memberi ruang bagi transaksi di bawah beban puncak.
*   **WriteQueue** (`server/lib/concurrency/writeQueue.ts`): serializer FIFO in-process — paling banyak satu tulisan in-flight per proses. Setiap task dibungkus `prisma.$transaction` di call site (`packs.ts`, `telemetry.ts`, `presets.ts`) dan di-retry dengan *exponential backoff* saat `SQLITE_BUSY` / Prisma `P2034` / `P2024`.
*   **SessionCache** (`server/lib/concurrency/sessionCache.ts`): LRU (TTL ~30s, max 2000) di-check oleh `authMiddleware` *sebelum* Better-Auth/Prisma, sehingga lookup sesi per-panggilan proxy BYOK tidak lagi menserialisasi fan-out. `sessionLogoutInvalidator` menghapus entri cache saat `POST /api/auth/sign-out`.
*   **Rate Limiters** (`server/lib/concurrency/rateLimiter.ts`): token bucket `aiProxyLimiter` per-user/per-workspace (~90/min) diterapkan ke `/api/chatbot/query` & `/api/hermes/scaffold`; `abuseLimiter` per-IP (~600/min) ke seluruh `/api/*`. Keduanya mengembalikan HTTP 429 + header `Retry-After`.
*   **MCP Semaphore** (`server/lib/concurrency/semaphore.ts`): `generate_mantra_pack` dibungkus `withSlot(userId, 1, …)` sehingga satu user tidak memonopoli event loop.
*   **Observability**: `GET /api/admin/concurrency` (superadmin only) mengagregasi `getStats()` dari keempat modul.

Detail arsitektur konkurensi & checklist eksternalisasi (Redis/Postgres) lihat **§10**. Konfigurasi env lihat `.env.example`.

---

## 5. Matriks Telemetri Observabilitas (Langfuse Dashboard)

Observabilitas terintegrasi secara asinkron menggunakan modul Langfuse SDK pada Harness untuk memonitor kesehatan dan metrik performa AI secara real-time:

| Nama Metrik | Ambang Batas Kritis (Alarm) | Strategi Mitigasi |
| :--- | :--- | :--- |
| **P50 Latency** | > 12 detik | Aktifkan dynamic caching dan model fallback routing ke Claude 3 Haiku / GPT-4o-mini. |
| **WhatsApp Delivery** | Failure > 5% | Failover otomatis antara Gowa dan Evolution provider. |
| **Token Cost Per Query** | > $0.05 | Paksa optimasi prompt caching (`cache_control`) untuk menekan biaya input token hingga 90%. |
| **Hallucination Rate** | > 10% | Jalankan Judge Model LLM-based secara asinkron pada output RAG untuk verifikasi keselarasan fakta. |
| **Skill Conflict Rate** | > 5% | Evaluasi algoritme resolusi konflik `resolveSkillConflicts` untuk prioritas tugas. |

---

## 7. Integrasi Native Hermes Agent Bridge

Mantra Forge menyediakan pintu belakang aman (`/api/hermes`) untuk integrasi otonom dengan agen Hermes. Agen dapat melakukan kueri statistik, memicu scaffolding, atau melakukan pengecekan kesehatan mesin tanpa melalui antarmuka grafis (GUI).

**Endpoint Utama:**
- `GET /api/hermes/health`: Heartbeat mesin.
- `GET /api/hermes/stats`: Statistik penggunaan context packs (global).
- `POST /api/hermes/scaffold`: Memicu pembuatan boilerplate project berbasis template Mantra.

---

## 8. Konsol Superadmin & Detektor Diagnostik Hosting

Untuk mempermudah pemecahan masalah oleh pengembang junior atau tim operasional non-teknis, arsitektur diagnostik mandiri (*Self-Diagnostic Suite*) memetakan status platform secara real-time:

### Alur Deteksi Host (Hosting Auto-Detection)
Detektor host memanfaatkan `window.location.hostname` dan konfigurasi environment untuk memetakan node container:
*   **Localhost**: Terdeteksi jika host bernilai `localhost` or `127.0.0.1`.
*   **Vercel Edge Network**: Terdeteksi melalui domain suffix `.vercel.app`.
*   **Cloudflare Workers**: Terdeteksi melalui domain suffix `.pages.dev` atau `.workers.dev`.
*   **Hermes VPS / Coolify**: Dipicu oleh ketersediaan parameter `mantra-vps-host` atau `mantra-coolify-url` pada database konfigurasi lokal.

### Jalur Integrasi Deployment Webhook
Layanan deployment asinkron memanfaatkan database lokal / berkas persisten JSON di `/config/deployments.json` untuk merekam riwayat deployment:
1.  **Trigger Webhook**: Saat proses deploy selesai dijalankan pada remote VPS (baik melalui trigger pipeline GitHub atau agen Hermes), sistem mengirimkan muatan `POST /api/admin/deployments`.
2.  **State Broadcasting**: Perubahan status deployment (queued, building, success, failed) akan dipancarkan ke konsol Superadmin secara real-time dan memperbarui log history secara dinamis.

---

## 9. Model Mental & Spesifikasi Tambahan

### 9.1 Model Mental (Mental Model)
Aplikasi ini adalah mesin coding vibe yang mengutamakan konteks, bernama **MANTRA**.
- Alur inti: Pengguna memasukkan ide mentah → sistem menganalisis schema & opsi → klien mengambil LLM untuk membuat 12-15 file konteks developer tertentu → pengguna menyalin/mengunduh paket konteks untuk mengunci konsistensi AI.

### 9.2 Skema Data (TypeScript Types Reference)
Berikut adalah referensi tipe TypeScript untuk data schema yang digunakan oleh ORM Prisma:

```typescript
type ID = string;
type ISO8601 = string;

type User = {
  id: ID;
  email: string;
  name?: string;
  role: 'admin' | 'member';
  createdAt: ISO8601;
  updatedAt: ISO8601;
};

type Session = {
  id: ID;
  expiresAt: ISO8601;
  token: string;
  ipAddress?: string;
  userAgent?: string;
  userId: ID;
  createdAt: ISO8601;
  updatedAt: ISO8601;
};

type Account = {
  id: ID;
  accountId: string;
  providerId: string;
  userId: ID;
  accessToken?: string;
  refreshToken?: string;
  idToken?: string;
  accessTokenExpiresAt?: ISO8601;
  refreshTokenExpiresAt?: ISO8601;
  scope?: string;
  password?: string;
  createdAt: ISO8601;
  updatedAt: ISO8601;
};

type Verification = {
  id: ID;
  identifier: string;
  value: string;
  expiresAt: ISO8601;
  createdAt: ISO8601;
  updatedAt: ISO8601;
};

type Workspace = {
  id: ID;
  name: string;
  ownerId: ID;
  subscriptionTier: 'free' | 'pro' | 'team';
  subscriptionStatus: 'active' | 'canceled' | 'past_due';
  polarCustomerId?: string;
  createdAt: ISO8601;
  updatedAt: ISO8601;
};

type Member = {
  id: ID;
  userId: ID;
  workspaceId: ID;
  role: 'owner' | 'admin' | 'member';
  joinedAt: ISO8601;
  updatedAt: ISO8601;
};

type ContextPack = {
  id: ID;
  workspaceId: ID;
  projectName: string;
  oneLiner: string;
  mode: 'app' | 'agent';
  idea: string;
  preferences?: string;
  createdAt: ISO8601;
  updatedAt: ISO8601;
  expiresAt?: ISO8601;
};

type GeneratedFile = {
  id: ID;
  packId: ID;
  branch: string;
  key: string;      // e.g. 'ai_context', '.cursorrules'
  filename: string; // e.g. 'AI_CONTEXT.md'
  content: string;
  createdAt: ISO8601;
  updatedAt: ISO8601;
};
```

### 9.3 Matriks Izin (Permission Matrix)

> **Canonical tier gates (code-aligned):** [`docs/agent/TIERS.md`](docs/agent/TIERS.md). **Product:** Free + Team only.

| Aksi / Fitur | Superadmin | Team member | Free member | Tamu (Guest) |
|---|---|---|---|---|
| View Landing Page | ✅ | ✅ | ✅ | ✅ |
| Create Account / Workspace | ✅ | ✅ | ✅ | ✅ |
| Generate Pack (Free — 5 preview files) | ✅ | ✅ | ✅ | ❌ |
| Generate Full Pack (Team) | ✅ | ✅ | ❌ | ❌ |
| View History | ✅ | ✅ | ❌ | ❌ |
| Customize tag / stack selection | ✅ | ✅ | ❌ | ❌ |
| Access MCP Server console | ✅ | ✅ | ❌ | ❌ |
| Manage Billing (Owner Only) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Emergency Override Bypass (`Ctrl+Shift+A`) | ✅ | ❌ | ❌ | ❌ | ❌ |

### 9.4 Rincian Teknologi Stack (Tech Stack Details)

| Lapisan (Layer) | Teknologi | Rasionalisasi |
|---|---|---|
| Frontend | React + Vite | Siklus umpan balik developer yang cepat, bundel komponen sederhana |
| Styling | Tailwind CSS + custom tokens | Utility-first styling with design-system tokens in `src/data/` |
| Server | Hono | Ringan, routing super cepat, TypeScript native |
| Database | SQLite + Prisma | SQL berbasis file, WAL mode + `busy_timeout=5000` saat boot, pool `connection_limit=8`, tulisan terserialisasi via WriteQueue + `$transaction` |
| Auth | Better-Auth | Keamanan cookie modern dengan bypass cookie khusus yang ditandatangani HMAC-SHA256 |
| Payments | Polar.sh | Platform langganan SaaS yang berfokus pada developer |

### 9.5 Log Keputusan (Decision Log)
- **Polar.sh dibandingkan Stripe**: Polar.sh dibuat secara native untuk developer, bersumber terbuka (open source), mendukung produk digital secara langsung, dan memiliki setup developer yang jauh lebih sederhana untuk langganan kustom.
- **SQLite dibandingkan PostgreSQL**: Penyimpanan berbasis file tunggal memungkinkan pencadangan seluruh database hanya dengan menyalin file, yang sangat cocok untuk batas VPS SaaS skala kecil hingga menengah.
- **`$queryRawUnsafe` untuk PRAGMA WAL**: `PRAGMA journal_mode=WAL` mengembalikan baris hasil; `$executeRawUnsafe` menolaknya di SQLite. Penyesuaian ini wajib dipertahankan — jangan "koreksi" kembali ke `$executeRawUnsafe`.

---

## 10. Arsitektur Konkurensi & Skala (Pluggable, Single-Instance Now)

Mantra Forge berjalan sebagai **satu proses Node.js** dengan file SQLite di disk/Docker volume. Proxy BYOK adalah I/O asinkron (bukan CPU-bound), sehingga satu instance yang dituning menampung banyak user konkuren yang masing-masing melakukan fan-out ~20-40 `callAI` paralel per generasi. Horizontal scale-out (multi-instance di belakang load balancer) sengaja ditunda sampai beban melampaui satu instance.

### 10.1 Empat Modul Pluggable (`server/lib/concurrency/`)
Setiap concern lintas-instance berada di belakang interface kecil dengan implementasi in-process default. Semua modul mengekspos `getStats()` untuk endpoint observability.

| Modul | Interface | Implementasi Default | Diterapkan ke |
|---|---|---|---|
| `rateLimiter.ts` | `consume(key, cost) -> { ok, retryAfterMs }` | Token bucket in-memory; swap point `RATE_LIMIT_BACKEND=redis` | `aiProxyLimiter` (~90/min, per-user/per-workspace) → `/api/chatbot/query`, `/api/hermes/scaffold`; `abuseLimiter` (~600/min, per-IP) → seluruh `/api/*` |
| `sessionCache.ts` | `get/set/invalidate(token)` | LRU (TTL ~30s, max 2000) | `authMiddleware` sebelum Better-Auth/Prisma; `sessionLogoutInvalidator` di `/api/auth/sign-out` |
| `writeQueue.ts` | `enqueue(task) -> Promise<T>` | Serializer FIFO in-process; retry `SQLITE_BUSY`/`P2034`/`P2024` dengan backoff | `packs.ts` (create/update/bootstrap/delete), `telemetry.ts` (feedback/report), `presets.ts` (create/delete) — masing-masing dibungkus `prisma.$transaction` |
| `semaphore.ts` | `withSlot(key, max, fn)` | In-process dengan *direct slot handoff* | `mcp.ts` membungkus `generate_mantra_pack` dengan `withSlot(userId, 1, …)` |

### 10.2 Request Flow (BYOK Proxy)
```mermaid
sequenceDiagram
    autonumber
    participant Client
    participant MW as Hono Middleware
    participant SC as SessionCache
    participant RL as RateLimiters
    participant Route
    participant WQ as WriteQueue
    participant DB as SQLite (WAL)
    Client->>MW: Request + signed cookie
    MW->>RL: abuseLimiter (per-IP) + aiProxyLimiter (per-user, hot paths)
    RL-->>MW: ok / 429 + Retry-After
    MW->>SC: getSession(token)
    alt cache hit
        SC-->>MW: { user, session } (skip Prisma)
    else miss
        MW->>DB: Better-Auth getSession
        DB-->>MW: session
        MW->>SC: setSession(token, …)
    end
    MW->>Route: c.set(user, session)
    Route->>WQ: enqueueWrite(() => $transaction(...))
    WQ->>DB: serialized write (retry on SQLITE_BUSY)
    DB-->>WQ: ok
    WQ-->>Route: result
    Route-->>Client: response
```

### 10.3 Observability
`GET /api/admin/concurrency` (superadmin only) mengembalikan agregasi `getStats()`:
```json
{
  "ratelimit": { "ratelimit_429_total": 0, "ratelimit_allowed_total": 0, "ratelimit_active_buckets": 0 },
  "session":   { "session_cache_hits": 0, "session_cache_misses": 0, "session_cache_size": 0 },
  "mcp":       { "mcp_active_generations": 0, "mcp_queued": 0, "mcp_rejected": 0 },
  "writequeue":{ "writequeue_depth": 0, "writequeue_completed": 0, "sqlite_busy_retries": 0 }
}
```

### 10.4 Checklist Eksternalisasi (Scale-Out Mendatang)
Tukar tiap default in-process dengan backend shared yang mengimplementasi interface yang sama:
- Redis-backed `RateLimiter` (shared per-user buckets).
- Shared `SessionCache` (Redis) dengan propagasi invalidasi logout lintas-instance.
- Shared `WriteQueue` (Redis / Postgres advisory lock) — atau migrasi tulisan ke Postgres.
- Shared MCP `Semaphore` (Redis).
- SSE session affinity (sticky / hash-based load balancing).
- Webhook dedup store (Redis SET + TTL) menggantikan Map in-process.
- Migrasi SQLite → Postgres (menghapus batas single-writer) + N instance di belakang load balancer.

---

## 11. Scaffolding Stack-Aware & Verifikasi Kualitas (Engine Phase 0-3)

Mesin generasi memisahkan persona prompt, menambahkan verifikasi pasca-generasi, menghasilkan MCP tools yang agent-executable, dan melakukan scaffolding yang sadar-stack (Prisma/Drizzle, Better-Auth/Clerk/No-Auth).

### 11.1 Phase 0 — Kualitas Prompt (`src/lib/forgeEngine.js`)
`FORGE_PERSONA` dipecah menjadi `FORGE_ENGINEER_BASE` (direktif engineering umum) + `FORGE_AESTHETIC` (aturan UI). Role non-UI (`ARCHITECT_SYS`, `SCHEMA_EXPERT_SYS`, `API_EXPERT_SYS`, `SECURITY_EXPERT_SYS`, `DEVOPS_EXPERT_SYS`, `DOCS_EXPERT_SYS`, `CODE_EXPERT_SYS`, `RULES_EXPERT_SYS`) hanya memakai `FORGE_ENGINEER_BASE`; hanya `UI_EXPERT_SYS` dan `FORGE_PERSONA` (legacy) menyertakan `FORGE_AESTHETIC`. Mencegah bias estetika bocor ke prompt non-UI.

### 11.2 Phase 1 — Verifiabilitas (`src/lib/validator.js`)
Pemeriksaan baru: `checkBuildOrderConsistency`, `checkPrismaParses` (memakai `parseSchema` dari `src/lib/schema-reflector.js`), `checkPackageJsonParses`. `getValidationSummary` menghitung `score`/100 berbobot (pass=1, warn=0.5, fail=0) + `gradeLabel` (`Excellent` ≥90, `Good` ≥75, `Fair` ≥60, `Needs work` <60). `src/views/ResultView.jsx` menampilkan badge `◆ score/100 · Grade` di header toolbar.

### 11.3 Phase 2 — Agent-Executable (`src/data/mcpServerTemplate.js`)
Template MCP server yang dihasilkan ke proyek user menambahkan empat agent-grounding tools: `get_build_order`, `get_conventions`, `validate_against_schema`, `next_phase`. Build order (`src/lib/scaffoldEngine.js` `buildBuildOrder`) memakai exit criteria yang machine-checkable berupa `- [ ] Run: … → expect …`; tool `next_phase` mencari `"- [ ]` untuk menemukan fase berikutnya yang belum terverifikasi.

### 11.4 Phase 3 — Scaffolding Sadah-Stack (`src/lib/scaffoldEngine.js`)
`pickStack` kini juga mengembalikan `orm` (`prisma`|`drizzle`) dan `authVariant` (`better`|`clerk`|`none`):
- `buildPackageJson` menyertakan `drizzle-orm` + `better-sqlite3`/`postgres-js` + `drizzle-kit`, atau `@clerk/backend` + `@clerk/clerk-react`, dan **selalu** `@modelcontextprotocol/sdk`.
- `buildEnvExample` memancarkan env Drizzle/Clerk spesifik.
- `buildPrismaSchema` bercabang ke `buildDrizzleFromEntities` (`src/lib/prismaCodegen.js`).
- `buildServerLibPrisma` memancarkan singleton Prisma **atau** client Drizzle (`drizzle-orm/better-sqlite3` / `drizzle-orm/postgres-js`).
- `buildAuthFiles` mengembalikan template Clerk (`src/data/authTemplates.js`) atau `noAuthHandlerTemplate` (null untuk `auth_ts`/`auth_client_ts` pada No-Auth/API-Key-Only).
- `getScaffoldFilePath` bercabang ke `server/lib/schema.ts` / `server/lib/db.ts` untuk Drizzle.
- `src/lib/verticalSliceCodegen.js` bercabang sintaks route Prisma vs Drizzle; `src/components/Workspace/FileTree.jsx` memancarkan file auth sesuai varian; `ResultView.jsx` & `SandboxPreview.jsx` meneruskan `pack.meta?.tags || {}` ke `getScaffoldFilePath`.

### 11.5 Client Behavior (`src/context/GenerationContext.jsx` & `src/lib/forgeEngine.js`)
`callAI` me-retry HTTP 429 dengan *bounded exponential backoff* + jitter (maks 3 upaya), memparsing `Retry-After`, menghormati `AbortController`. `GenerationContext` menyimpan pack ke server sebagai *non-blocking promise chain* setelah hasil ditampilkan, dengan state `saveStatus` terpisah (`idle`|`saving`|`saved`|`failed`) agar save yang lambat/gagal tidak memblokir UI.

