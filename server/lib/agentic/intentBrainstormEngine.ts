/**
 * Intent Brainstorm Engine — Multi-Sub-Agent Swarm
 * 
 * Inspired by:
 * - Manus AI (Observe -> Plan -> Reflect, Tri-File scratchpad & attention recitation)
 * - ByteDance DeerFlow (Lead Agent Router & parallel sub-agent task decomposition)
 * - Dirac CLI (Dual mode plan/act & continuous non-destructive steering)
 * - Termul (Workspace sidecars & proactive composer)
 * - OpenBot (System agent vs State agent separation & actor inboxes)
 * - ACP (Agent Client Protocol standardized lifecycle events)
 */

export interface GrillOption {
  label: string;
  value: string;
  hint?: string;
}

export interface GrillQuestion {
  id: string;
  category: "architecture" | "storage" | "auth" | "scale" | "ai";
  question: string;
  reasoning: string;
  options: GrillOption[];
}

export interface RecommendedStack {
  scale?: string;
  appType?: string;
  frontend?: string;
  api?: string;
  database?: string;
  orm?: string;
  auth?: string;
  ai?: string;
  styling?: string;
}

export interface BrainstormResult {
  success: boolean;
  refinedIntent: string;
  summary: string;
  proactiveInsights: string[];
  recommendedStack: RecommendedStack;
  grillQuestions: GrillQuestion[];
  detectedArchetype: string;
  enhancedSpec?: string;
  socraticDeliberationApplied?: boolean;
  processingTimeMs: number;
}

export interface DomainRule {
  keywords: string[];
  archetype: string;
  refinedTemplate: (raw: string) => string;
  stack: RecommendedStack;
  insights: string[];
  questions: GrillQuestion[];
}

export const DOMAIN_RULES: DomainRule[] = [
  {
    keywords: ["cpm", "gantt", "wbs", "predecessor", "velocity", "critical path", "pert", "project", "kanban", "timeline", "tracker"],
    archetype: "Enterprise Project Tracker & CPM Timeline",
    refinedTemplate: (raw) =>
      `Build an enterprise project management & critical path timeline platform. Raw intent: "${raw}". Architecture requires hierarchical WBS (Work Breakdown Structure) data models, dependency link graph supporting Finish-to-Start (FS), Start-to-Start (SS), Finish-to-Finish (FF), and Start-to-Finish (SF) predecessors with lead/lag days, forward/backward pass CPM engine calculating Early Start (ES), Early Finish (EF), Late Start (LS), Late Finish (LF) and total float, real-time developer velocity tracking (P50/P85 delivery times), automated email alerts via Resend when critical path tasks erode float or become blocked, and an interactive Gantt chart visualization with critical path highlight bars.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "CPM Scheduling Engine: Compute DAG topological sort with forward/backward passes to determine Early/Late bounds, float erosion, and critical path activities.",
      "Predecessor Dependency Integrity: Support FS, SS, FF, and SF dependencies with cycle detection (Tarjan/DFS) to prevent deadlocks.",
      "Velocity & Capacity Telemetry: Measure developer throughput, sprint velocity (P50/P85), and correlate with WBS task weights.",
      "Proactive Alert Engine: Automatically dispatch notifications when critical path tasks face schedule slippage or float depletion.",
    ],
    questions: [
      {
        id: "cpm_calculation_mode",
        category: "architecture",
        question: "1. Bagaimana strategi kalkulasi Critical Path Method (CPM)?",
        reasoning: "Menentukan apakah CPM dikalkulasi secara reaktif di browser untuk drag-and-drop instan atau di background server.",
        options: [
          { label: "Client-Side Reactive CPM", value: "Kalkulasi forward/backward pass secara instan di UI React untuk zero-latency drag-and-drop." },
          { label: "Server-Side Async Worker", value: "Kalkulasi CPM di background worker Hono untuk mendukung ribuan task WBS." },
        ],
      },
      {
        id: "predecessor_mode",
        category: "architecture",
        question: "2. Bagaimana penanganan relasi predecessor antar task?",
        reasoning: "Menentukan validasi dependensi dan pencegahan circular loop.",
        options: [
          { label: "Full FS / SS / FF / SF Links", value: "Dukungan 4 tipe relasi dependensi lengkap dengan lag/lead days dan cycle detection." },
          { label: "Finish-to-Start (FS) Sederhana", value: "Hanya relasi sequential klasik Finish-to-Start tanpa lag." },
        ],
      },
      {
        id: "alert_channel",
        category: "ai",
        question: "3. Kanal notifikasi apa yang digunakan saat terjadi schedule delay?",
        reasoning: "Menentukan integrasi alerting untuk task di jalur kritis yang mengalami float erosion.",
        options: [
          { label: "Resend Email & Webhook Dispatch", value: "Kirim email otomatis via Resend API dan trigger webhook saat critical path terancam." },
          { label: "In-App Realtime Toast", value: "Notifikasi banner realtime di dalam aplikasi tanpa email eksternal." },
        ],
      },
      {
        id: "wbs_depth",
        category: "storage",
        question: "4. Berapa level hierarki Work Breakdown Structure (WBS) yang didukung?",
        reasoning: "Menentukan struktur self-referencing tree di database (adjacency list vs closure table).",
        options: [
          { label: "Deep Nested Tree (Unbounded)", value: "Hierarki tak terbatas dengan closure table atau materialized path untuk sub-task dalam." },
          { label: "Standard 3-Tier (Milestone > Task > Subtask)", value: "3 level fixed hierarki optimal untuk query cepat tanpa rekursi dalam." },
        ],
      },
      {
        id: "concurrency_sync",
        category: "scale",
        question: "5. Bagaimana kolaborasi multi-user saat mengedit timeline bersamaan?",
        reasoning: "Mencegah race condition ketika dua project manager mengubah durasi task yang saling terikat.",
        options: [
          { label: "Optimistic Locking & Version Check", value: "Validasi versi row saat save dengan warning konflik ke pengguna." },
          { label: "Realtime WebSocket CRDT / Row Lock", value: "Kunci editing task per user secara realtime via WebSocket." },
        ],
      },
      {
        id: "calendar_engine",
        category: "architecture",
        question: "6. Bagaimana perhitungan hari kerja dan kalender libur operasional?",
        reasoning: "Kalkulasi CPM membutuhkan aturan skip akhir pekan dan hari libur nasional.",
        options: [
          { label: "Custom Working Calendar (5/6/7 Days + Holidays)", value: "Konfigurasi kalender fleksibel per workspace dengan skip libur nasional." },
          { label: "Standard 5-Day Mon-Fri", value: "Kalender default 5 hari kerja tanpa kustomisasi libur." },
        ],
      },
      {
        id: "baseline_versioning",
        category: "storage",
        question: "7. Apakah perlu menyimpan snapshot Baseline vs Actual schedule?",
        reasoning: "Penting untuk audit deviasi jadwal dan variance report (SV & SPI metrics).",
        options: [
          { label: "Full Baseline Snapshots with Variance Delta", value: "Simpan snapshot immutable baseline target untuk visual overlay di Gantt." },
          { label: "Single Live Schedule", value: "Hanya satu state jadwal aktif tanpa riwayat baseline historis." },
        ],
      },
      {
        id: "velocity_telemetry",
        category: "scale",
        question: "8. Bagaimana pengukuran developer velocity dan kapasitas tim?",
        reasoning: "Menghitung P50/P85 delivery time dan memprediksi tanggal completion secara probabilistik.",
        options: [
          { label: "Monte Carlo & P50/P85 Percentiles", value: "Analisis statistik probabilistik P50/P85 durasi task untuk estimasi akurat." },
          { label: "Simple Story Points & Average Velocity", value: "Rata-rata kecepatan linear berdasarkan story point sprint." },
        ],
      },
      {
        id: "auth_and_rbac",
        category: "auth",
        question: "9. Bagaimana struktur Role-Based Access Control (RBAC)?",
        reasoning: "Pemisahan hak akses Project Owner, Team Member, dan Read-Only Client Stakeholder.",
        options: [
          { label: "Granular Multi-Role (Owner, PM, Dev, Client Viewer)", value: "Hak akses detail per proyek dan per milestone." },
          { label: "Simple Admin vs Member", value: "Hanya dua level akses: editor penuh atau viewer." },
        ],
      },
      {
        id: "export_capabilities",
        category: "ai",
        question: "10. Format ekspor dan integrasi eksternal apa yang dibutuhkan?",
        reasoning: "Menentukan pustaka parser dan generator file di backend.",
        options: [
          { label: "MS Project XML / PDF / CSV Gantt Export", value: "Dukungan interoperabilitas MS Project, PDF visual report, dan CSV data raw." },
          { label: "Interactive Web-Only & JSON API", value: "Hanya visualisasi browser dan REST JSON API." },
        ],
      },
    ],
  },
  {
    keywords: ["webhook", "hook", "payload", "ingest", "monitoring", "telemetry", "metric", "event", "stream", "kafka", "rabbitmq"],
    archetype: "Event-Driven Telemetry & Ingestion Pipeline",
    refinedTemplate: (raw) =>
      `Build a high-throughput event & webhook orchestration platform. Raw intent: "${raw}". Architecture requires HMAC-SHA256 signature verification, idempotent ingestion with deduplication keys, background queue processing for heavy payloads, dead-letter queue (DLQ) retry logic, structured audit logging, and a real-time reactive monitoring dashboard with status filtering and export capabilities.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "High write volume detected: PostgreSQL with JSONB indexing and connection pooling is recommended over SQLite.",
      "Idempotency engine required: Inbound payloads need deduplication headers (X-Idempotency-Key) to prevent duplicate processing.",
      "Asynchronous Worker decoupling: Heavy processing should be isolated from HTTP response loop (200 OK immediately, process in queue).",
    ],
    questions: [
      {
        id: "payload_storage",
        category: "storage",
        question: "1. Bagaimana strategi penyimpanan payload webhook?",
        reasoning: "Payload webhook bisa sangat besar dan membebani storage primer database jika tidak dipisahkan.",
        options: [
          { label: "PostgreSQL JSONB Direct", value: "Simpan payload lengkap dalam kolom JSONB PostgreSQL untuk kemudahan query langsung." },
          { label: "S3 / Cloudflare R2 Raw Archive", value: "Simpan raw payload di S3/R2 object storage dan hanya simpan metadata event di PostgreSQL." },
          { label: "Ephemeral TTL (7 Hari)", value: "Simpan raw data di PostgreSQL dengan retention policy auto-prune setelah 7 hari." },
        ],
      },
      {
        id: "tenancy_model",
        category: "architecture",
        question: "2. Apakah sistem ini melayani multi-tenant atau single organization?",
        reasoning: "Menentukan isolasi row-level security dan billing per organisasi.",
        options: [
          { label: "Multi-Tenant SaaS (Organisasi)", value: "Arsitektur multi-tenant dengan organization_id dan pemisahan webhook per klien." },
          { label: "Single Internal Team", value: "Aplikasi internal tunggal tanpa batasan organisasi antar pengguna." },
        ],
      },
      {
        id: "signature_security",
        category: "auth",
        question: "3. Bagaimana skema verifikasi integritas data payload inbound?",
        reasoning: "Mencegah unauthorized payload injection dan replay attacks.",
        options: [
          { label: "HMAC-SHA256 Signature Verification", value: "Verifikasi signature rahasia per webhook endpoint dengan timestamp replay guard." },
          { label: "Static Bearer API Token", value: "Validasi token sederhana pada authorization header." },
        ],
      },
      {
        id: "dlq_retry_policy",
        category: "scale",
        question: "4. Bagaimana strategi penanganan kegagalan pengiriman (Retry & DLQ)?",
        reasoning: "Menentukan reliabilitas sistem saat endpoint tujuan downstream mengalami downtime.",
        options: [
          { label: "Exponential Backoff (5x Retry) + Dead Letter Queue", value: "Retry otomatis dengan exponential backoff dan pindah ke DLQ untuk manual replay." },
          { label: "Simple Linear 3x Retry", value: "Retry 3 kali dengan jeda tetap lalu tandai failed." },
        ],
      },
      {
        id: "deduplication_engine",
        category: "storage",
        question: "5. Bagaimana mekanisme de-duplikasi event agar tidak diproses ganda?",
        reasoning: "Penyedia webhook seperti Stripe/Shopify sering mengirim retry payload identik.",
        options: [
          { label: "Idempotency Key Cache (Redis/DB Unique)", value: "Cek unique key idempotency dengan window TTL 24 jam sebelum eksekusi." },
          { label: "Best-effort At-Least-Once", value: "Terima semua pesan tanpa dedup ketat di ingestion layer." },
        ],
      },
      {
        id: "throughput_tier",
        category: "scale",
        question: "6. Berapa estimasi volume event per detik (EPS)?",
        reasoning: "Menentukan kebutuhan buffer in-memory vs direct DB write.",
        options: [
          { label: "High Volume (>500 EPS, Redis Queue Buffer)", value: "Gunakan buffer Redis BullMQ sebelum persistensi database." },
          { label: "Standard Business (<100 EPS, Direct Transactional)", value: "Direct write ke database dalam transaksi ACID." },
        ],
      },
      {
        id: "telemetry_ui",
        category: "architecture",
        question: "7. Bagaimana visualisasi event stream di dashboard?",
        reasoning: "Menentukan apakah UI membutuhkan SSE (Server-Sent Events) live log tailing.",
        options: [
          { label: "Realtime Live Tailing (SSE / WebSocket)", value: "Streaming update event masuk secara instan tanpa perlu refresh manual." },
          { label: "Paginated Table with Auto-Refresh", value: "Tabel terpaginasi standar dengan polling interval teratur." },
        ],
      },
      {
        id: "schema_validation",
        category: "architecture",
        question: "8. Bagaimana validasi skema payload per event type?",
        reasoning: "Mencegah malformed data merusak pipeline internal.",
        options: [
          { label: "Strict JSON Schema / Zod per Topic", value: "Validasi ketat skema field sebelum event disalurkan ke pipeline downstream." },
          { label: "Schemaless Dynamic Ingest", value: "Terima sembarang JSON payload dan parse secara defensif di konsumer." },
        ],
      },
      {
        id: "alerting_triggers",
        category: "ai",
        question: "9. Kapan sistem harus memicu alarm darurat ke admin?",
        reasoning: "Pencegahan silent failure pada pipeline kritis.",
        options: [
          { label: "Spike in 5xx / Consecutive Failures > 5%", value: "Kirim alert otomatis via Discord/Slack/Email saat error rate melonjak." },
          { label: "Log Only (No Active Alarm)", value: "Catat kegagalan ke audit log tanpa notifikasi aktif." },
        ],
      },
      {
        id: "retention_policy",
        category: "storage",
        question: "10. Berapa lama data log audit webhook disimpan?",
        reasoning: "Mencegah database disk exhaust akibat penumpukan data tak terpakai.",
        options: [
          { label: "Auto-Prune 30 Days (Rolling Window)", value: "Hapus otomatis log lebih tua dari 30 hari via scheduled cron job." },
          { label: "Archive Cold Storage (S3 Glacier)", value: "Pindahkan log tua ke compressed cold storage untuk kepatuhan audit." },
        ],
      },
    ],
  },
  {
    keywords: ["ai", "agent", "llm", "rag", "chatbot", "chat", "assistant", "bot", "vector", "prompt", "openai", "anthropic"],
    archetype: "Autonomous Agentic & RAG Workspace",
    refinedTemplate: (raw) =>
      `Build an enterprise autonomous AI agent platform. Raw intent: "${raw}". Requires multi-provider inference routing with graceful fallback, vector-backed contextual memory (pgvector), streaming SSE token generation, tool calling sandbox execution, rate-limit budgeting, and an interactive chat interface supporting markdown diffs and artifact inspection.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      ai: "openai",
      styling: "tailwind_v4",
    },
    insights: [
      "Agentic loop detected: Requires SSE (Server-Sent Events) streaming endpoint and strict token budget guards.",
      "Vector embeddings needed: PostgreSQL with pgvector extension enables hybrid keyword and semantic search in a single DB.",
      "Dual-layer memory abstraction: Separate fast working memory from long-term searchable knowledge base.",
    ],
    questions: [
      {
        id: "rag_strategy",
        category: "ai",
        question: "1. Bagaimana model memory dan knowledge retrieval untuk agent?",
        reasoning: "Menentukan apakah agent butuh RAG dokumen statis atau dynamic vector memory.",
        options: [
          { label: "Hybrid RAG + pgvector", value: "Gunakan PostgreSQL pgvector untuk semantic embedding dan keyword full-text search." },
          { label: "External Vector DB (Pinecone/Qdrant)", value: "Gunakan vector database terpisah khusus untuk knowledge base berskala jutaan dokumen." },
          { label: "Local Markdown / SQLite", value: "Memory lokal berbasis file Markdown & SQLite untuk operasi ringan non-cloud." },
        ],
      },
      {
        id: "tool_execution_safety",
        category: "architecture",
        question: "2. Apakah AI diizinkan mengeksekusi code / tool otomatis?",
        reasoning: "Menentukan kebutuhan sandboxing eksternal vs sandboxing internal.",
        options: [
          { label: "Gated Human-in-the-Loop", value: "Eksekusi tool berbahaya (bash/delete) wajib meminta konfirmasi pengguna." },
          { label: "Isolated Docker Sandbox", value: "Eksekusi kode dijalankan di container Docker terisolasi tanpa akses host." },
        ],
      },
      {
        id: "multi_provider_routing",
        category: "ai",
        question: "3. Bagaimana strategi routing model LLM (Multi-Provider vs BYOK)?",
        reasoning: "Mencegah vendor lock-in dan menyediakan fallback otomatis saat provider mengalami outage.",
        options: [
          { label: "Smart Routing with Auto-Fallback", value: "Gunakan OpenAI, Anthropic, Gemini, dan OpenRouter dengan fallback otomatis jika rate-limited." },
          { label: "Single Fixed Provider", value: "Hanya terhubung ke satu provider LLM utama pilihan user." },
        ],
      },
      {
        id: "streaming_protocol",
        category: "architecture",
        question: "4. Protokol apa yang digunakan untuk streaming output respon AI?",
        reasoning: "Menentukan latensi awal respon (Time-To-First-Token).",
        options: [
          { label: "Server-Sent Events (SSE)", value: "Standard SSE streaming satu arah yang ringan, handal, dan kompatibel dengan HTTP/2." },
          { label: "Bidirectional WebSockets", value: "Full-duplex WebSocket untuk interaksi audio/chat dua arah yang sangat responsif." },
        ],
      },
      {
        id: "token_budget_control",
        category: "scale",
        question: "5. Bagaimana pencegahan token runaway cost dan proteksi kuota?",
        reasoning: "Agentic loop berulang tanpa pembatasan bisa menghabiskan biaya API dalam sekejap.",
        options: [
          { label: "Hard Budget Cap & Loop Counter (Max 10 Turns)", value: "Batasi token per session dan maksimum turn loop sebelum berhenti meminta konfirmasi." },
          { label: "Uncapped Autonomous Operation", value: "Jalankan agent sampai tugas selesai tanpa batas turn." },
        ],
      },
      {
        id: "context_compression",
        category: "ai",
        question: "6. Bagaimana strategi pengelolaan jendela konteks (Context Window Management)?",
        reasoning: "Riwayat percakapan panjang akan melampaui limit konteks model jika tidak dikelola.",
        options: [
          { label: "Recursive Semantic Summarization", value: "Rangkum percakapan lama secara semantik dan simpan intisari dalam sliding window." },
          { label: "Truncate Oldest Messages", value: "Hapus pesan terlama secara sederhana begitu batas token tercapai." },
        ],
      },
      {
        id: "eval_and_reflection",
        category: "ai",
        question: "7. Apakah agent membutuhkan self-reflection / critic pass sebelum menghasilkan final output?",
        reasoning: "Meningkatkan akurasi kode dan analisis dengan meminta agent memeriksa pekerjaannya sendiri.",
        options: [
          { label: "Dual-Pass (Generator + Critic Evaluator)", value: "Sub-agent critic mengevaluasi kelayakan output sebelum dikirim ke pengguna." },
          { label: "Single-Pass Fast Generation", value: "Hasilkan output langsung dalam satu tarikan inferensi untuk respon tercepat." },
        ],
      },
      {
        id: "session_persistence",
        category: "storage",
        question: "8. Bagaimana persistensi riwayat thread percakapan dan artifact?",
        reasoning: "Menentukan skema relasi database antara user, thread, message, dan artifact.",
        options: [
          { label: "Relational DB (Threads & Artifacts) + Search", value: "Simpan semua pesan, reasoning step, dan generated code dalam database terstruktur." },
          { label: "Ephemeral In-Memory Only", value: "Sesi percakapan hilang setelah tab browser ditutup." },
        ],
      },
      {
        id: "auth_and_byok",
        category: "auth",
        question: "9. Bagaimana model kepemilikan API Key (Platform Managed vs BYOK)?",
        reasoning: "Menentukan apakah user membawa kunci API sendiri (Bring-Your-Own-Key) atau berlangganan platform.",
        options: [
          { label: "Hybrid BYOK (Local Storage) + Platform Key", value: "User dapat menggunakan API key pribadi tanpa menyimpannya di database server." },
          { label: "Platform-Managed Subscription", value: "Semua inferensi memakai key internal platform dengan sistem kuota credit." },
        ],
      },
      {
        id: "artifact_preview",
        category: "architecture",
        question: "10. Bagaimana kode atau dokumen yang dihasilkan AI ditampilkan ke pengguna?",
        reasoning: "Menentukan integrasi interactive code editor dan live sandbox preview.",
        options: [
          { label: "Interactive Code Editor + Live Sandbox Frame", value: "Tampilkan split view dengan Monaco/CodeMirror editor dan iframe sandbox hidup." },
          { label: "Standard Markdown Text View", value: "Tampilkan balasan dalam format teks markdown sederhana." },
        ],
      },
    ],
  },
  {
    keywords: ["trading", "crypto", "perp", "hyperliquid", "bot", "market", "order", "exchange", "alpha", "stock", "broker"],
    archetype: "High-Frequency / Quant Trading Workstation",
    refinedTemplate: (raw) =>
      `Build a quant trading workstation and signal execution terminal. Raw intent: "${raw}". Architecture requires low-latency WebSocket market feeds, stateful order book reconciliation, deterministic risk engine (max drawdown & leverage bounds), trade execution retry loop with slippage protection, and real-time PnL/equity curve telemetry.`,
    stack: {
      scale: "scale_ha",
      appType: "realtime_stream",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "Ultra-low latency priority: Use fast WebSocket stream ingestion with in-memory state before asynchronous DB persistence.",
      "Risk Gate mandatory: Orders must pass client-side and server-side hard limits before reaching the exchange API.",
      "High Availability deployment: Multi-region failover and heartbeat watchdog to prevent rogue execution during network partitions.",
    ],
    questions: [
      {
        id: "trade_mode",
        category: "scale",
        question: "1. Apa lingkungan eksekusi utama bot ini?",
        reasoning: "Menentukan apakah sistem butuh credential vault dengan hardware security.",
        options: [
          { label: "Paper Trading / Simulation", value: "Simulasi order fill dan backtesting kline tanpa menyentuh dana nyata." },
          { label: "Live API Production", value: "Eksekusi live order langsung ke exchange dengan encrypted credential vault." },
        ],
      },
      {
        id: "risk_circuit_breaker",
        category: "architecture",
        question: "2. Bagaimana mekanisme pengamanan risiko (Max Drawdown & Circuit Breaker)?",
        reasoning: "Mencegah liquidasi modal saat market crash mendadak.",
        options: [
          { label: "Hard Circuit Breaker (Auto Kill Switch at -5% Daily Loss)", value: "Hentikan semua order otomatis dan tutup posisi terbuka saat drawdown melewati batas." },
          { label: "Advisory Alerts Only", value: "Kirim notifikasi peringatan tanpa mematikan eksekusi bot secara sepihak." },
        ],
      },
      {
        id: "feed_ingestion",
        category: "scale",
        question: "3. Bagaimana strategi konsumsi orderbook dan ticker data?",
        reasoning: "Menentukan latensi pembacaan harga dan konsumsi bandwidth.",
        options: [
          { label: "Direct Native WebSocket Feed", value: "Koneksi WebSocket real-time dengan auto-reconnect dan heartbeat ping/pong." },
          { label: "REST Polling Interval (1 detik)", value: "Request periodik via REST API untuk arsitektur yang lebih sederhana." },
        ],
      },
      {
        id: "credential_security",
        category: "auth",
        question: "4. Bagaimana API Secret dan Private Key exchange disimpan?",
        reasoning: "Kebocoran API key exchange berisiko tinggi menyebabkan pencurian aset.",
        options: [
          { label: "AES-256-GCM Encrypted at Rest with Master Password", value: "Enkripsi kuat di database dengan kunci derivasi PBKDF2/Argon2." },
          { label: "Environment Variable / Hardware KMS", value: "Simpan di KMS cloud atau file environment server yang terisolasi." },
        ],
      },
      {
        id: "slippage_guard",
        category: "architecture",
        question: "5. Bagaimana proteksi terhadap slippage harga saat order dieksekusi?",
        reasoning: "Order pasar besar di book tipis bisa tereksekusi pada harga yang sangat buruk.",
        options: [
          { label: "IOC / FOK Limit Orders with Max Slippage Bounds", value: "Gunakan limit order Immediate-or-Cancel dengan toleransi slippage maksimal 0.1%." },
          { label: "Market Orders Direct", value: "Eksekusi market order langsung untuk prioritas kepastian fill." },
        ],
      },
      {
        id: "historical_kline_storage",
        category: "storage",
        question: "6. Bagaimana penyimpanan riwayat candlestick (kline) untuk charting?",
        reasoning: "Time-series data dalam volume besar membutuhkan kompresi atau database spesifik.",
        options: [
          { label: "TimescaleDB / Postgres Partitioned Tables", value: "Tabel terpartisi berbasis waktu untuk query backtest cepat." },
          { label: "On-Demand Exchange Fetching", value: "Ambil langsung dari API exchange saat user membuka chart tanpa simpan lokal." },
        ],
      },
      {
        id: "strategy_engine",
        category: "ai",
        question: "7. Bagaimana logika strategi trading dioperasikan?",
        reasoning: "Menentukan arsitektur evaluator sinyal trading.",
        options: [
          { label: "Rule-Based Technical Indicators (EMA, RSI, MACD)", value: "Kalkulasi indikator matematis deterministik dengan threshold pasti." },
          { label: "AI Sentiment & Momentum Scoring", value: "Integrasi analisis sentimen berita dan sinyal momentum berbasis LLM/ML." },
        ],
      },
      {
        id: "multi_exchange",
        category: "architecture",
        question: "8. Apakah bot mendukung arbitrase antar exchange atau single platform?",
        reasoning: "Multi-exchange membutuhkan normalisasi format order book antar vendor.",
        options: [
          { label: "Unified Multi-Exchange Driver (Binance, Bybit, Hyperliquid)", value: "Lapisan abstraksi CCXT untuk eksekusi fleksibel ke banyak exchange." },
          { label: "Single Exchange Focused", value: "Fokus pada satu exchange dengan memanfaatkan fitur spesifik native exchange tersebut." },
        ],
      },
      {
        id: "telemetry_reporting",
        category: "storage",
        question: "9. Bagaimana pelaporan performa PnL dan visualisasi equity curve?",
        reasoning: "Penting untuk memantau Sharpe ratio, Win Rate, dan Profit Factor.",
        options: [
          { label: "Realtime Equity Curve with Sharpe & Win-Rate Stats", value: "Kalkulasi metrik performa berkala dan visualisasi kurva modal realtime." },
          { label: "Simple Trade History Table", value: "Daftar riwayat transaksi beli/jual sederhana tanpa analisis statistik." },
        ],
      },
      {
        id: "alerting_channels",
        category: "ai",
        question: "10. Kanal apa yang digunakan untuk notifikasi fill order dan darurat?",
        reasoning: "Trader memerlukan kabar seketika saat order terisi atau ada error koneksi.",
        options: [
          { label: "Telegram Bot & Discord Webhook Immediate Alert", value: "Kirim pesan instan ke Telegram/Discord saat order tereksekusi atau terancam SL." },
          { label: "Dashboard In-App Audio Ping", value: "Suara audio alert di browser saat dashboard dibuka." },
        ],
      },
    ],
  },
  {
    keywords: ["ecommerce", "shop", "store", "product", "checkout", "cart", "order", "payment", "stripe", "inventory"],
    archetype: "Modern Fullstack E-Commerce & Checkout Engine",
    refinedTemplate: (raw) =>
      `Build a modern e-commerce storefront and inventory management engine. Raw intent: "${raw}". Architecture incorporates optimistic cart mutations, inventory stock locking with atomic transactions, webhook-verified payment gateway integration (Stripe/Midtrans), transactional order email notifications, and an admin sales analytics dashboard.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "Concurrency & Inventory Safety: Use database row-level locking or optimistic concurrency during checkout to prevent stock overselling.",
      "Payment Webhook Idempotency: Payment callbacks must verify cryptographic signatures and record transaction state atomically.",
    ],
    questions: [
      {
        id: "payment_provider",
        category: "architecture",
        question: "1. Payment gateway apa yang akan diintegrasikan?",
        reasoning: "Menentukan skema webhook dan handling mata uang serta regulasi checkout.",
        options: [
          { label: "Midtrans / Xendit (IDR & QRIS)", value: "Integrasi payment gateway lokal Indonesia (QRIS, VA, E-Wallet)." },
          { label: "Stripe Global (Credit Card & Multi-currency)", value: "Integrasi Stripe Checkout untuk audiens internasional." },
        ],
      },
      {
        id: "inventory_locking",
        category: "storage",
        question: "2. Bagaimana strategi penguncian stok barang saat checkout berlangsung?",
        reasoning: "Mencegah overselling ketika banyak pembeli checkout barang yang sama bersamaan.",
        options: [
          { label: "Optimistic Reservation with 15-Min TTL", value: "Kunci stok sementara selama 15 menit dan kembalikan jika pembayaran batal." },
          { label: "Hard Decrement upon Successful Payment", value: "Stok baru dipotong setelah webhook status pembayaran 'paid' diterima." },
        ],
      },
      {
        id: "cart_architecture",
        category: "architecture",
        question: "3. Bagaimana penyimpanan keranjang belanja (Cart State)?",
        reasoning: "Menentukan apakah user guest bisa menyimpan cart dan sync saat login.",
        options: [
          { label: "Hybrid LocalStorage + Server DB Sync", value: "Cart tersimpan di browser untuk guest dan otomatis dimerge ke server saat login." },
          { label: "Server-Side Session Only", value: "Cart hanya tersimpan di database dengan syarat user telah login." },
        ],
      },
      {
        id: "shipping_engine",
        category: "scale",
        question: "4. Bagaimana kalkulasi ongkos kirim dan integrasi kurir logistik?",
        reasoning: "Menentukan integrasi API pihak ketiga (misal RajaOngkir / EasyPost).",
        options: [
          { label: "Automated Carrier API (RajaOngkir / JNE / SiCepat)", value: "Hitung ongkir otomatis berdasarkan berat produk dan kota tujuan." },
          { label: "Flat Rate / Free Shipping Rule", value: "Tarif ongkos kirim flat atau gratis dengan minimum belanja." },
        ],
      },
      {
        id: "product_variants",
        category: "storage",
        question: "5. Bagaimana struktur varian produk (Warna, Ukuran, SKU)?",
        reasoning: "Menentukan skema normalisasi tabel Product, ProductVariant, dan InventoryStock.",
        options: [
          { label: "Multi-Attribute Variant Matrix (Color x Size x SKU)", value: "Tabel varian terpisah dengan stok dan harga independen per SKU." },
          { label: "Simple Single-SKU Products", value: "Produk standar tanpa pilihan variasi atribut." },
        ],
      },
      {
        id: "discount_engine",
        category: "architecture",
        question: "6. Fitur promosi dan voucher diskon apa yang diperlukan?",
        reasoning: "Menentukan validasi kupon, limit penggunaan, dan minimum order total.",
        options: [
          { label: "Dynamic Coupon Codes & Flash Sale Countdown", value: "Dukungan kupon persentase/potongan tetap, kuota pemakaian, dan flash sale." },
          { label: "Fixed Catalog Pricing Only", value: "Harga katalog reguler tanpa sistem kupon promo." },
        ],
      },
      {
        id: "guest_checkout",
        category: "auth",
        question: "7. Apakah pembeli diizinkan checkout tanpa mendaftar akun (Guest Checkout)?",
        reasoning: "Meningkatkan konversi pembelian dengan mengurangi friksi formulir pendaftaran.",
        options: [
          { label: "Guest Checkout Enabled (Email Receipt Only)", value: "Pembeli cukup mengisi email dan alamat tanpa wajib membuat password." },
          { label: "Mandatory Account Registration", value: "Wajib login/registrasi sebelum masuk ke tahapan pembayaran." },
        ],
      },
      {
        id: "order_email_automation",
        category: "ai",
        question: "8. Bagaimana pengiriman invoice dan update status pesanan?",
        reasoning: "Penting untuk kepuasan pelanggan dan transparansi nomor resi pengiriman.",
        options: [
          { label: "Transactional Email via Resend / SendGrid", value: "Kirim email invoice PDF otomatis dan tracking nomor resi saat pesanan dikirim." },
          { label: "In-App Order History Only", value: "Riwayat pesanan hanya dapat dipantau melalui portal web aplikasi." },
        ],
      },
      {
        id: "admin_dashboard_metrics",
        category: "storage",
        question: "9. Analisis penjualan apa yang dibutuhkan di dashboard admin?",
        reasoning: "Menentukan agregasi query GMV, AOV (Average Order Value), dan produk terlaris.",
        options: [
          { label: "Sales Analytics (GMV, AOV, Conversion, Stock Alert)", value: "Laporan grafis omzet, order harian, dan peringatan stok menipis." },
          { label: "Simple Order & Inventory Listing", value: "Tabel daftar pesanan dan stok tanpa grafik agregasi." },
        ],
      },
      {
        id: "seo_and_performance",
        category: "scale",
        question: "10. Bagaimana optimasi performa halaman katalog dan SEO produk?",
        reasoning: "Katalog e-commerce memerlukan indexing Google dan fast loading visual gambar.",
        options: [
          { label: "SSR / SSG with Cloudflare Image Optimization", value: "Rendering teroptimasi SEO dengan meta tag OpenGraph dan CDN gambar terkompresi." },
          { label: "Standard Client-Side SPA", value: "Single Page Application standar dengan lazy-loading gambar." },
        ],
      },
    ],
  },
  {
    keywords: ["social", "forum", "feed", "post", "follow", "community", "messaging", "direct message", "channel"],
    archetype: "Real-Time Collaboration & Social Community",
    refinedTemplate: (raw) =>
      `Build a modern social community and real-time collaboration network. Raw intent: "${raw}". Architecture requires user profiles with follow topology, activity feed generation, real-time instant messaging via WebSockets, media asset uploading with CDN delivery, content moderation hooks, and interactive comments/reactions.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "Fan-out on write vs fan-out on read: Timeline feed generation requires strategic caching to avoid heavy join queries.",
      "Real-time WebSocket connection state: Group messaging needs lightweight room multiplexing.",
    ],
    questions: [
      {
        id: "feed_architecture",
        category: "architecture",
        question: "1. Bagaimana model pembuatan timeline feed (Fan-out strategy)?",
        reasoning: "Menentukan efisiensi komputasi feed saat user memiliki banyak koneksi/follower.",
        options: [
          { label: "Fan-out on Read (Dynamic Query with Index)", value: "Query timeline secara dinamis dengan indexing waktu dan follower ID." },
          { label: "Fan-out on Write (Redis Timeline Cache)", value: "Push ID post baru ke inbox Redis follower secara instan saat post dibuat." },
        ],
      },
      {
        id: "messaging_realtime",
        category: "scale",
        question: "2. Bagaimana teknologi pengiriman pesan langsung (Direct Message / Chat)?",
        reasoning: "Menentukan skalabilitas koneksi simultan pengguna aktif.",
        options: [
          { label: "WebSocket Rooms with Pub/Sub", value: "Koneksi WebSocket real-time dengan redis pub/sub untuk chat instan zero-lag." },
          { label: "Polling Interval with Push Notifications", value: "Polling ringan berkala yang lebih hemat resource server." },
        ],
      },
      {
        id: "media_storage",
        category: "storage",
        question: "3. Di mana file media (gambar / video feed) disimpan?",
        reasoning: "File media berukuran besar tidak boleh disimpan langsung di server aplikasi.",
        options: [
          { label: "S3 Compatible Object Storage (Cloudflare R2 / AWS S3)", value: "Direct client upload ke object storage dengan presigned URL." },
          { label: "Local Disk Storage (Dev / VPS)", value: "Simpan file media di direktori lokal server VPS." },
        ],
      },
      {
        id: "content_moderation",
        category: "ai",
        question: "4. Bagaimana penanganan konten terlarang dan spam moderation?",
        reasoning: "Mencegah penyebaran spam teks atau konten eksplisit dalam komunitas.",
        options: [
          { label: "Automated AI Content Moderation Filter", value: "Scan otomatis teks dan gambar sebelum publikasi menggunakan AI safety API." },
          { label: "Community Flagging & Manual Admin Review", value: "Sistem pelaporan pengguna (Report Post) yang ditinjau manual oleh admin." },
        ],
      },
      {
        id: "notifications_delivery",
        category: "architecture",
        question: "5. Kanal apa saja yang digunakan untuk mengirim notifikasi aktivitas?",
        reasoning: "Menjaga engagement pengguna saat ada like, comment, atau follow baru.",
        options: [
          { label: "In-App Notification Center + Web Push Notification", value: "Lonceng notifikasi in-app ditambah push notification browser." },
          { label: "In-App Bell Only", value: "Notifikasi hanya terlihat saat pengguna aktif membuka aplikasi." },
        ],
      },
      {
        id: "user_privacy",
        category: "auth",
        question: "6. Bagaimana aturan privasi profil dan postingan pengguna?",
        reasoning: "Menentukan filter query SQL berdasarkan relasi pertemanan.",
        options: [
          { label: "Public vs Private Accounts (Follow Request Gate)", value: "Akun privat memerlukan persetujuan follow sebelum konten bisa dilihat." },
          { label: "Open Public Community", value: "Semua postingan dapat dibaca oleh seluruh anggota komunitas secara terbuka." },
        ],
      },
      {
        id: "rich_content_editor",
        category: "architecture",
        question: "7. Format apa yang didukung untuk pembuatan postingan?",
        reasoning: "Menentukan integrasi WYSIWYG editor (TipTap / Lexical).",
        options: [
          { label: "Rich Text with Mentions (@), Tags (#) & Link Previews", value: "Editor interaktif lengkap dengan autocomplete user mention dan OG card." },
          { label: "Plain Text with Media Attachment", value: "Input teks sederhana dengan lampiran gambar tanpa formatting rumit." },
        ],
      },
      {
        id: "reaction_system",
        category: "storage",
        question: "8. Bagaimana sistem interaksi reaksi (Like, Upvote, Bookmark)?",
        reasoning: "Tabel interaksi memiliki frekuensi write yang sangat tinggi.",
        options: [
          { label: "Multi-Emoji Reactions + Counter Caching", value: "Dukungan berbagai emoji reaksi dengan counter teragregasi di tabel post." },
          { label: "Simple Like Toggle", value: "Tombol suka sederhana satu jenis." },
        ],
      },
      {
        id: "search_discovery",
        category: "scale",
        question: "9. Bagaimana fitur pencarian pengguna dan konten?",
        reasoning: "Menentukan apakah butuh engine full-text search.",
        options: [
          { label: "Full-Text Search with Trigram / Fuzzy Matching", value: "Pencarian fleksibel terhadap typo nama dan kata kunci postingan." },
          { label: "Basic SQL LIKE Search", value: "Pencarian substring standar berbasis database SQL." },
        ],
      },
      {
        id: "community_governance",
        category: "auth",
        question: "10. Apakah platform memiliki struktur Channel / Grup / Sub-komunitas?",
        reasoning: "Menentukan hirarki Community -> Channel -> Post.",
        options: [
          { label: "Hierarchical Sub-Communities (Subreddit / Discord Style)", value: "Grup terpisah dengan moderator, aturan, dan role masing-masing." },
          { label: "Single Unified Global Stream (Twitter / Threads Style)", value: "Satu timeline utama tanpa pemisahan grup komunitas." },
        ],
      },
    ],
  },
  {
    keywords: ["health", "medical", "patient", "doctor", "clinic", "emr", "hipaa", "hospital", "appointment", "telehealth"],
    archetype: "Healthcare, HIPAA & Telemedicine Portal",
    refinedTemplate: (raw) =>
      `Build a secure healthcare management and telemedicine consultation platform. Raw intent: "${raw}". Architecture requires HIPAA-compliant audit logging, field-level encryption for Electronic Health Records (EHR/PHR), role-based access for Doctors, Patients, and Clinic Staff, automated appointment booking with reminder alerts, and secure video consultation channels.`,
    stack: {
      scale: "scale_prod",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "Strict data protection compliance: Patient health information (PHI) must be encrypted at rest and logged on every read access.",
      "Appointment conflict detection: Calendar booking requires atomic reservation to prevent double-booking doctors.",
    ],
    questions: [
      {
        id: "hipaa_audit_logging",
        category: "auth",
        question: "1. Bagaimana audit logging akses data medis pasien (PHI Access Logs)?",
        reasoning: "Kepatuhan medis mewajibkan pencatatan setiap kali rekam medis dibuka oleh staf atau dokter.",
        options: [
          { label: "Immutable Tamper-Evident Audit Trail", value: "Catat setiap pembacaan data rekam medis dengan timestamp, user ID, dan IP address ke tabel audit terisolasi." },
          { label: "Standard Application Logging", value: "Pencatatan log standar tanpa audit trail terisolasi khusus medis." },
        ],
      },
      {
        id: "ehr_encryption",
        category: "storage",
        question: "2. Bagaimana enkripsi data diagnosa dan catatan rekam medis (EHR)?",
        reasoning: "Data sensitif pasien membutuhkan enkripsi level kolom selain enkripsi disk storage.",
        options: [
          { label: "Field-Level AES-256 Encryption", value: "Enkripsi kolom catatan dokter dan resep obat secara kriptografis sebelum disimpan di database." },
          { label: "Database Transparent Data Encryption (TDE)", value: "Mengandalkan enkripsi bawaan storage database cloud." },
        ],
      },
      {
        id: "appointment_booking",
        category: "architecture",
        question: "3. Bagaimana mekanisme penjadwalan janji temu (Appointment Scheduling)?",
        reasoning: "Mencegah jadwal dokter tumpang tindih dan mengatur slot waktu istirahat.",
        options: [
          { label: "Time-Slot Matrix with Atomic Double-Booking Lock", value: "Slot waktu terbagi per 30 menit dengan validasi atomic agar tidak bisa dibooking dua orang." },
          { label: "Open Calendar Request (Doctor Confirmation Needed)", value: "Pasien mengajukan permohonan tanggal, dan klinik mengonfirmasi secara manual." },
        ],
      },
      {
        id: "telehealth_video",
        category: "scale",
        question: "4. Bagaimana infrastruktur konsultasi video telemedicine?",
        reasoning: "Menentukan apakah butuh integrasi WebRTC (Daily.co, Agora, Twilio Video).",
        options: [
          { label: "Embedded WebRTC Video Rooms (Daily / Agora)", value: "Ruang video call terenkripsi langsung di browser tanpa instalasi aplikasi luar." },
          { label: "External Meeting Link (Zoom / Google Meet)", value: "Sistem otomatis membuat dan membagikan tautan meeting eksternal." },
        ],
      },
      {
        id: "prescription_workflow",
        category: "architecture",
        question: "5. Bagaimana alur pembuatan dan penyaluran e-Prescription (Resep Digital)?",
        reasoning: "Menghubungkan catatan medis dokter dengan apotek atau pengiriman obat.",
        options: [
          { label: "Structured e-Prescription with Pharmacy Fulfillment", value: "Dokter mengisi formulir obat terstruktur dengan instruksi dosis dan integrasi apotek." },
          { label: "Downloadable PDF Prescription Note", value: "Dokter mengunduh surat resep dalam bentuk file PDF bertanda tangan digital." },
        ],
      },
      {
        id: "patient_intake_forms",
        category: "storage",
        question: "6. Bagaimana pengisian formulir riwayat medis sebelum konsultasi?",
        reasoning: "Mengumpulkan riwayat alergi, penyakit bawaan, dan keluhan awal pasien.",
        options: [
          { label: "Digital Multi-Step Intake Form with Digital Signature", value: "Formulir interaktif sebelum jadwal temu dilengkapi tanda tangan persetujuan pasien." },
          { label: "Manual Verbal Intake by Doctor", value: "Dokter mencatat riwayat secara langsung saat sesi konsultasi berlangsung." },
        ],
      },
      {
        id: "reminders_notification",
        category: "ai",
        question: "7. Bagaimana pengingat jadwal konsultasi dan minum obat?",
        reasoning: "Mengurangi angka ketidakhadiran pasien (no-show rate) pada janji temu.",
        options: [
          { label: "Automated WhatsApp & Email Reminders (H-1 & H-1 Jam)", value: "Kirim pesan pengingat otomatis via WhatsApp dan Email sebelum waktu janji temu." },
          { label: "Email Confirmation Only", value: "Hanya satu kali email konfirmasi saat jadwal berhasil dibuat." },
        ],
      },
      {
        id: "role_segregation",
        category: "auth",
        question: "8. Bagaimana pemisahan portal dokter, pasien, dan staf administrasi?",
        reasoning: "Mencegah pasien mengakses data pasien lain atau staf mengubah diagnosa medis.",
        options: [
          { label: "Strict Multi-Portal Dashboard (Doctor, Patient, Clinic Admin)", value: "Antarmuka dan izin akses yang terpisah total untuk masing-masing peran." },
          { label: "Single Dashboard with Permission Flags", value: "Satu aplikasi bersama dengan menu yang disembunyikan berdasarkan peran." },
        ],
      },
      {
        id: "payment_and_insurance",
        category: "scale",
        question: "9. Bagaimana proses pembayaran dan klaim asuransi?",
        reasoning: "Menentukan apakah sistem memproses pembayaran mandiri atau klaim polis asuransi.",
        options: [
          { label: "Self-Pay Gateway (Cards/QRIS) + Insurance Number Capture", value: "Pembayaran langsung via payment gateway dengan input data polis asuransi pasien." },
          { label: "Post-Consultation Invoice", value: "Invoice diterbitkan setelah konsultasi selesai untuk pelunasan di kasir klinik." },
        ],
      },
      {
        id: "multi_clinic_tenancy",
        category: "architecture",
        question: "10. Apakah sistem melayani satu klinik independen atau jaringan multi-cabang?",
        reasoning: "Menentukan isolasi data antar cabang klinik rumah sakit.",
        options: [
          { label: "Multi-Clinic Branch Network with Centralized Medical Records", value: "Dukungan banyak cabang klinik dengan riwayat pasien yang bisa diakses dokter antar cabang." },
          { label: "Single Clinic Deployment", value: "Sistem mandiri khusus satu lokasi operasional klinik." },
        ],
      },
    ],
  },
  {
    keywords: ["fintech", "ledger", "bank", "wallet", "transfer", "transaction", "balance", "loan", "kyc", "audit"],
    archetype: "Multi-Tenant Fintech, Ledger & Compliance Engine",
    refinedTemplate: (raw) =>
      `Build an enterprise financial ledger and compliance transaction platform. Raw intent: "${raw}". Architecture enforces immutable double-entry bookkeeping (debit/credit balancing), serializable transaction isolation to prevent balance anomalies, KYC (Know Your Customer) identity verification workflows, regulatory audit exports, and real-time fraud monitoring rules.`,
    stack: {
      scale: "scale_ha",
      appType: "saas",
      frontend: "react_tailwind",
      api: "hono_fastify",
      database: "postgresql",
      orm: "prisma",
      auth: "better_auth",
      styling: "tailwind_v4",
    },
    insights: [
      "Financial precision: Floating point numbers are forbidden. Use BigInt or exact fixed-point Decimal types for all balances.",
      "Double-entry bookkeeping: Every financial transaction must have at least two entries where sum(debits) === sum(credits).",
    ],
    questions: [
      {
        id: "ledger_model",
        category: "storage",
        question: "1. Bagaimana model pencatatan saldo dan mutasi akun (Ledger Design)?",
        reasoning: "Pencatatan keuangan wajib menjamin konsistensi matematis yang tidak bisa dimanipulasi.",
        options: [
          { label: "Immutable Double-Entry Ledger (Debit/Credit Balancing)", value: "Pencatatan berpasangan immutable di mana total debet selalu sama dengan total kredit." },
          { label: "Single Balance Column with Mutation Log", value: "Kolom saldo mutlak dengan tabel riwayat mutasi masuk/keluar." },
        ],
      },
      {
        id: "concurrency_isolation",
        category: "scale",
        question: "2. Bagaimana level isolasi transaksi database saat transfer saldo?",
        reasoning: "Mencegah race condition double-spending saat dua penarikan dana terjadi di milidetik yang sama.",
        options: [
          { label: "Serializable Isolation with Row-Level Locking (SELECT FOR UPDATE)", value: "Kunci row saldo akun selama transaksi transfer untuk mencegah saldo negatif." },
          { label: "Optimistic Concurrency Control (Version Checking)", value: "Validasi versi baris saat commit, retry jika versi berubah." },
        ],
      },
      {
        id: "number_precision",
        category: "storage",
        question: "3. Bagaimana representasi nilai mata uang dalam kode dan database?",
        reasoning: "Floating point JavaScript (0.1 + 0.2 = 0.30000000000000004) menyebabkan selisih sen fatal pada transaksi keuangan.",
        options: [
          { label: "Exact Decimal / Integer in Minor Units (Cents/Satoshis)", value: "Simpan angka dalam satuan minor terkecil (misal sen/rupiah bulat) menggunakan BigInt/Decimal." },
          { label: "Standard Float (Not Recommended)", value: "Tipe numerik standar dengan pembulatan dua desimal." },
        ],
      },
      {
        id: "kyc_verification",
        category: "auth",
        question: "4. Bagaimana alur verifikasi identitas pengguna (KYC / Identity Proofing)?",
        reasoning: "Kepatuhan anti pencucian uang (AML) mewajibkan verifikasi identitas sebelum penarikan dana.",
        options: [
          { label: "Tiered KYC (Tier 1: Phone/Email, Tier 2: KTP/Passport OCR)", value: "Verifikasi bertingkat dengan batas limit transfer yang meningkat sesuai kelengkapan dokumen." },
          { label: "Basic Verification (Email & Phone Only)", value: "Hanya verifikasi OTP nomor telepon dan konfirmasi email." },
        ],
      },
      {
        id: "dual_approval_workflows",
        category: "architecture",
        question: "5. Apakah transaksi bernilai besar memerlukan persetujuan ganda (Maker-Checker)?",
        reasoning: "Tata kelola keuangan perusahaan memerlukan approval manajer untuk mencegah transfer tidak sah.",
        options: [
          { label: "Maker-Checker Approval Policy (Four-Eyes Principle)", value: "Staf membuat permohonan transfer, manajer/otorisator yang menyetujui eksekusi." },
          { label: "Direct Instant Execution", value: "Transfer langsung dieksekusi seketika tanpa approval berjenjang." },
        ],
      },
      {
        id: "fraud_detection_rules",
        category: "ai",
        question: "6. Bagaimana sistem deteksi anomali dan pencegahan penipuan (Fraud Prevention)?",
        reasoning: "Mendeteksi lonjakan transaksi mencurigakan atau perpindahan dana dalam kecepatan tidak wajar.",
        options: [
          { label: "Rule-Based Velocity Limits + Geolocation Anomaly Flagging", value: "Blokir sementara jika ada >5 transaksi per menit atau perpindahan lokasi IP ekstrim." },
          { label: "Post-Transaction Audit Only", value: "Hanya audit pemeriksaan setelah laporan keluhan dari pengguna." },
        ],
      },
      {
        id: "multi_currency_exchange",
        category: "architecture",
        question: "7. Apakah platform mendukung multi-currency dan konversi kurs mata uang asing?",
        reasoning: "Menentukan kebutuhan tabel exchange rate historis dan spread fee konversi.",
        options: [
          { label: "Multi-Currency Wallets with Real-Time FX Rate Engine", value: "Dompet terpisah per valuta asing dengan lock kurs saat konversi." },
          { label: "Single Domestic Currency Only", value: "Hanya beroperasi pada satu mata uang lokal tunggal." },
        ],
      },
      {
        id: "bank_disbursement_integration",
        category: "scale",
        question: "8. Bagaimana integrasi transfer ke rekening bank / disbursement partner?",
        reasoning: "Menentukan webhook handling status transfer antar bank (Pending, Success, Reversed).",
        options: [
          { label: "Disbursement Gateway API (Midtrans Iris / Xendit / Oy!)", value: "Integrasi API payout otomatis dengan webhook callback status transaksi bank." },
          { label: "Manual Bank Transfer Batch Processing", value: "Admin memproses transfer massal secara manual melalui internet banking." },
        ],
      },
      {
        id: "statement_generation",
        category: "storage",
        question: "9. Bagaimana fitur unduh rekening koran (Account Statement)?",
        reasoning: "Pengguna membutuhkan riwayat rekening koran bulanan dalam format resmi.",
        options: [
          { label: "PDF / CSV Export with Cryptographic Hash Seal", value: "Cetak rekening koran resmi ber-watermark dengan hash verifikasi keaslian dokumen." },
          { label: "Web Screen History View Only", value: "Daftar mutasi hanya ditampilkan di layar dashboard web." },
        ],
      },
      {
        id: "tenancy_isolation",
        category: "auth",
        question: "10. Apakah sistem dibangun untuk satu institusi atau multi-tenant B2B SaaS?",
        reasoning: "Menentukan pemisahan skema database per institusi finansial.",
        options: [
          { label: "Multi-Tenant Enterprise with Strict Workspace Isolation", value: "Isolasi data antar tenant bisnis dengan encryption key terpisah." },
          { label: "Dedicated Single Entity Deployment", value: "Satu instans server khusus untuk satu perusahaan finansial tunggal." },
        ],
      },
    ],
  },
];

export const DEFAULT_RULE: DomainRule = {
  keywords: [],
  archetype: "Modern Fullstack SaaS Web Application",
  refinedTemplate: (raw) =>
    `Build a production-grade fullstack web application. Raw intent: "${raw}". System includes secure role-based authentication, structured relational data models, responsive UI with state caching, REST/JSON API endpoints with input validation schemas (Zod), and automated health telemetry.`,
  stack: {
    scale: "scale_prod",
    appType: "saas",
    frontend: "react_tailwind",
    api: "hono_fastify",
    database: "postgresql",
    orm: "prisma",
    auth: "better_auth",
    styling: "tailwind_v4",
  },
  insights: [
    "Clean architecture separation: Keep API business logic decoupled from presentation layer.",
    "Type-safe schema validation: Use Zod schemas across client and server boundaries to eliminate malformed payloads.",
  ],
  questions: [
    {
      id: "auth_requirement",
      category: "auth",
      question: "1. Bagaimana kebutuhan autentikasi dan manajemen sesi pengguna?",
      reasoning: "Menentukan skema tabel user, session, dan middleware proteksi rute.",
      options: [
        { label: "Better-Auth (Email, OAuth, Session Cookie)", value: "Gunakan Better-Auth lengkap dengan sesi database dan OAuth provider." },
        { label: "Stateless JWT Auth", value: "Autentikasi stateless menggunakan signed JWT tokens." },
        { label: "Public / No Auth", value: "Aplikasi publik tanpa login pengguna." },
      ],
    },
    {
      id: "database_orm",
      category: "storage",
      question: "2. Database engine dan ORM apa yang akan menjadi fondasi penyimpanan?",
      reasoning: "Menentukan struktur migrasi skema dan efisiensi query.",
      options: [
        { label: "PostgreSQL + Prisma ORM", value: "Relational database standar industri dengan schema migration type-safe." },
        { label: "SQLite + Prisma ORM (Embedded / Local)", value: "Database embedded zero-configuration untuk operasi ringan dan portabilitas cepat." },
      ],
    },
    {
      id: "api_protocol",
      category: "architecture",
      question: "3. Gaya arsitektur API apa yang digunakan antara frontend dan backend?",
      reasoning: "Menentukan protokol pertukaran data dan penanganan tipe.",
      options: [
        { label: "RESTful JSON with Zod Schema Validation", value: "Endpoint REST standar dengan validasi payload skema Zod otomatis." },
        { label: "RPC / tRPC Type-Safe Contract", value: "Komunikasi RPC tipe end-to-end tanpa deklarasi endpoint manual." },
      ],
    },
    {
      id: "state_management",
      category: "architecture",
      question: "4. Bagaimana pengelolaan state di antarmuka frontend?",
      reasoning: "Mencegah prop drilling dan re-render berlebih pada aplikasi yang kompleks.",
      options: [
        { label: "React Context + Lightweight Hooks", value: "State management built-in React tanpa dependensi eksternal berlebih." },
        { label: "Zustand / TanStack Query", value: "Global store minimalis dengan server-state caching yang handal." },
      ],
    },
    {
      id: "tenancy_isolation",
      category: "auth",
      question: "5. Apakah arsitektur mendukung Multi-Tenant Workspaces?",
      reasoning: "Menentukan pemisahan workspace_id pada setiap query data bisnis.",
      options: [
        { label: "Multi-Tenant Workspaces with Member Roles", value: "Setiap pengguna memiliki organisasi/workspace dengan isolasi data terjamin." },
        { label: "Single-Tenant User Centric", value: "Setiap user memiliki datanya sendiri tanpa pembagian workspace." },
      ],
    },
    {
      id: "background_tasks",
      category: "scale",
      question: "6. Bagaimana pemrosesan tugas berat / background worker?",
      reasoning: "Mencegah HTTP request timeout saat memproses file atau pengiriman email.",
      options: [
        { label: "In-Process Async Worker / Queue", value: "Eksekusi background via in-memory job queue tanpa server broker eksternal." },
        { label: "Redis Queue (BullMQ)", value: "Queue persisten menggunakan Redis untuk kehandalan job jangka panjang." },
      ],
    },
    {
      id: "styling_system",
      category: "architecture",
      question: "7. Design system dan styling apa yang digunakan?",
      reasoning: "Menentukan konsistensi visual, komponen antarmuka, dan dark/light mode.",
      options: [
        { label: "Tailwind CSS v4 + Warm Modernist Tokens", value: "Atomic utility-first styling dengan custom theme variables dan Dark/Light mode." },
        { label: "CSS Modules / Pure CSS", value: "Styling terisolasi per komponen tanpa library utility eksternal." },
      ],
    },
    {
      id: "error_observability",
      category: "scale",
      question: "8. Bagaimana sistem pelacakan error dan audit logs?",
      reasoning: "Memudahkan diagnosa bug saat aplikasi sudah live diakses pengguna nyata.",
      options: [
        { label: "Structured Bug Trap & Client-Server Event Logging", value: "Pencatatan event otomatis dari browser dan server ke tabel log terpusat." },
        { label: "Standard Console Logging Only", value: "Hanya output console bawaan runtime tanpa persistensi log." },
      ],
    },
    {
      id: "testing_ci",
      category: "ai",
      question: "9. Bagaimana strategi verifikasi kualitas dan Automated Testing?",
      reasoning: "Menentukan setup CI/CD dan pencegahan regresi kode sebelum deploy.",
      options: [
        { label: "TypeScript Typecheck + Vitest Unit Tests", value: "Kompilasi tipe ketat ditambah unit test otomatis untuk logika bisnis utama." },
        { label: "Manual Smoke Testing", value: "Pengujian manual fungsionalitas tanpa test runner otomatis." },
      ],
    },
    {
      id: "deployment_target",
      category: "scale",
      question: "10. Di mana aplikasi ini direncanakan untuk di-deploy?",
      reasoning: "Menentukan skrip build, manajemen environment variable, dan reverse proxy.",
      options: [
        { label: "Self-Hosted VPS (Docker / PM2 + Nginx)", value: "Deploy mandiri ke VPS Ubuntu dengan kontrol penuh terhadap database lokal." },
        { label: "Serverless Cloud (Vercel / Cloudflare)", value: "Deploy instan ke edge network tanpa perawatan server fisik." },
      ],
    },
  ],
};

/**
 * Executes multi-sub-agent brainstorming across intent tokens.
 * Completes within 5-15ms locally or fast remote query.
 * Accepts optional socraticAnswers to fold user choices into the final refined spec.
 */
export async function executeIntentBrainstorm(
  rawPrompt: string,
  _currentOptions: Record<string, string> = {},
  socraticAnswers: Record<string, string> = {}
): Promise<BrainstormResult> {
  const startTime = Date.now();
  const trimmed = (rawPrompt || "").trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.length < 5) {
    return {
      success: false,
      refinedIntent: trimmed,
      summary: "Intent prompt too short for multi-agent synthesis.",
      proactiveInsights: [],
      recommendedStack: {},
      grillQuestions: [],
      detectedArchetype: "Unknown",
      socraticDeliberationApplied: false,
      processingTimeMs: Date.now() - startTime,
    };
  }

  // 1. Find matching domain archetype
  let matchedRule = DOMAIN_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  if (!matchedRule) {
    matchedRule = DEFAULT_RULE;
  }

  // 2. Synthesize Expander output (Spec completion)
  let refinedIntent = matchedRule.refinedTemplate(trimmed);

  // 3. Synthesize Strategist output (Stack auto-selection)
  const recommendedStack: RecommendedStack = {
    ...matchedRule.stack,
  };

  // 4. Incorporate Socratic Deliberation if answers are present
  const answerEntries = Object.entries(socraticAnswers);
  let socraticDeliberationApplied = false;

  if (answerEntries.length > 0) {
    socraticDeliberationApplied = true;
    const constraintsList = answerEntries
      .map(([k, v]) => `- [${k}]: ${v}`)
      .join("\n");

    refinedIntent += `\n\n[Socratic Architectural Directives Synthesized]:\n${constraintsList}`;

    // Adjust stack dynamically based on socratic answers
    for (const [_key, val] of answerEntries) {
      const vLower = (val || "").toLowerCase();
      if (vLower.includes("sqlite")) {
        recommendedStack.database = "sqlite";
      } else if (vLower.includes("postgres")) {
        recommendedStack.database = "postgresql";
      }
      if (vLower.includes("prisma")) {
        recommendedStack.orm = "prisma";
      } else if (vLower.includes("drizzle")) {
        recommendedStack.orm = "drizzle";
      }
      if (vLower.includes("better-auth")) {
        recommendedStack.auth = "better_auth";
      } else if (vLower.includes("jwt")) {
        recommendedStack.auth = "jwt";
      }
    }
  }

  // 5. Synthesize Socratic Challenger ("Grill Me" 10 questions)
  const grillQuestions = matchedRule.questions;

  // 6. Generate production specification
  const enhancedSpec = autoEnhancePrompt(trimmed, matchedRule.archetype, socraticAnswers);

  return {
    success: true,
    refinedIntent,
    summary: `Refined intent based on ${matchedRule.archetype}`,
    proactiveInsights: matchedRule.insights,
    recommendedStack,
    grillQuestions,
    detectedArchetype: matchedRule.archetype,
    enhancedSpec,
    socraticDeliberationApplied,
    processingTimeMs: Date.now() - startTime,
  };
}

/**
 * Generic enhancement logic that converts raw prompts into production-grade enterprise specifications.
 */
export function autoEnhancePrompt(
  rawPrompt: string,
  customArchetype?: string,
  socraticAnswers: Record<string, string> = {}
): string {
  const trimmed = (rawPrompt || "").trim();
  const lower = trimmed.toLowerCase();

  let matchedRule = DOMAIN_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );
  if (!matchedRule) {
    matchedRule = DEFAULT_RULE;
  }

  const archetype = customArchetype || matchedRule.archetype;
  const sections = [
    `# Production Enterprise Specification: ${archetype}`,
    `## Executive Intent`,
    matchedRule.refinedTemplate(trimmed),
    `## Data Architecture & Multi-Entity Contracts`,
    `- Normalized relational models with foreign-key referential integrity and index optimization`,
    `- Strict type-safe schema validation (Zod) across all RESTful query & mutation payloads`,
    `- Optimistic UI mutation states paired with transactional persistence`,
    `## Domain Workflows & Business Logic`,
    archetype.includes("Project") || archetype.includes("CPM")
      ? `- WBS hierarchy with predecessor dependency resolution (FS, SS, FF, SF) and lag bounds\n- Forward/backward pass CPM engine calculating Early/Late dates and total float slack\n- Developer velocity tracking (P50/P85 percentiles) and automated Resend notification hooks on float erosion`
      : `- High-throughput event routing with retry queues and structured audit logs`,
    `## Security, Governance & Observability`,
    `- Cryptographically signed HMAC-SHA256 session management and role-based access control (RBAC)`,
    `- Zero-trust endpoint guards with automated health checks (/api/health) and structured telemetry`,
  ];

  if (Object.keys(socraticAnswers).length > 0) {
    sections.push(
      `## Socratic Consensus & Architectural Decisions`,
      Object.entries(socraticAnswers)
        .map(([qId, ans]) => `### Decision [${qId}]\n${ans}`)
        .join("\n\n")
    );
  }

  return sections.join("\n\n");
}
