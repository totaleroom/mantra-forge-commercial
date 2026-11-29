// src/data/goldenPaths.js
// Golden Paths presets — extracted from HomeView per .cursorrules (no large static
// arrays/objects in JSX view files). Consumed by the Learning Center "Golden Paths"
// tab and the preset dropdown. Tier-gating is enforced at the call sites via the
// `canGoldenPaths` capability — do NOT bypass it here.

export const GOLDEN_PATHS = [
  {
    name: "Edge-Native Serverless",
    desc: "Best for global edge-deployed applications, light AI apps, and real-time dashboards requiring zero cold starts.",
    redLine: "By utilizing React+Vite on Cloudflare Pages and Hono on Cloudflare Workers, we execute on V8 isolates rather than container-based Node.js. This eliminates standard serverless cold starts. D1/SQLite-WASM databases handle data at the edge, and Upstash Redis manages rate-limiting and light cache workloads.",
    tags: {
      scale: ["Prototype"],
      appType: ["Micro App"],
      money: ["Free / OSS"],
      targetIde: ["Cursor"],
      database: ["SQLite-WASM"],
      backend: ["Hono"],
      deployment: ["Cloudflare Pages/Workers"],
      auth: ["Better Auth"],
      aiFrame: ["Vercel AI SDK"],
      caching: ["Redis Cache"],
      apiProto: ["REST API"],
      stateMgmt: ["Zustand"],
      frontend: ["React + Vite"]
    }
  },
  {
    name: "T3 Fullstack SaaS",
    desc: "The industry standard for building robust, type-safe Relational SaaS platforms with Postgres.",
    redLine: "This pattern uses Next.js with tRPC to link frontend client types directly with backend Prisma/PostgreSQL tables. When you modify database schemas in schema.ts, TypeScript compiler errors immediately flag any broken client UI page. Hosted on Vercel with Redis caching to buffer traffic.",
    tags: {
      scale: ["100–1k"],
      appType: ["SaaS"],
      money: ["Subscription"],
      targetIde: ["Cursor"],
      database: ["PostgreSQL"],
      backend: ["Next.js API Routes"],
      deployment: ["Vercel"],
      auth: ["Better Auth"],
      aiFrame: ["Vercel AI SDK"],
      caching: ["Redis Cache"],
      apiProto: ["tRPC"],
      stateMgmt: ["Zustand"],
      frontend: ["Next.js + TS"]
    }
  },
  {
    name: "AI-Native Agent Engine",
    desc: "Designed for intensive AI workflows, complex agent reasoning, long-running queues, and tracing.",
    redLine: "Heavy LLM chains and tools (like LangChain or localized Ollama inference) will exceed Vercel's serverless timeout limits. This stack offloads background tasks to BullMQ (Redis-based queue) running on a self-hosted Hetzner VPS with Fastify. All LLM calls route through LiteLLM and are traced dynamically using Langfuse.",
    tags: {
      scale: ["1k–10k"],
      appType: ["AI-Native (Web4)"],
      money: ["Usage-based"],
      targetIde: ["Cursor"],
      database: ["PostgreSQL", "Qdrant"],
      backend: ["Fastify"],
      deployment: ["Coolify / VPS"],
      auth: ["Better Auth"],
      aiFrame: ["LiteLLM Proxy", "Langfuse (Self-hosted)", "Ollama (Local)"],
      caching: ["Redis Cache"],
      apiProto: ["REST API"],
      stateMgmt: ["Zustand"],
      frontend: ["Next.js + TS"]
    }
  },
  {
    name: "High-Performance Go Enterprise API",
    desc: "System backend-heavy designed for extreme throughput, concurrency, and advanced RBAC security.",
    redLine: "Using Gin (Go) for native compilation performance. Postgres handles the relational data, while Redis Cache guarantees low-latency reads. CASL.js provides isomorphic RBAC logic, and Helmet.js secures the API headers. Built specifically for enterprise B2B scale.",
    tags: {
      scale: ["10k+"],
      appType: ["PaaS / API"],
      money: ["Enterprise B2B"],
      targetIde: ["Cursor"],
      database: ["PostgreSQL"],
      backend: ["Gin (Go)"],
      deployment: ["Docker / Container"],
      auth: ["CASL.js (RBAC)", "Helmet.js (Security Headers)"],
      caching: ["Redis Cache"],
      apiProto: ["REST API"],
      frontend: ["Go"]
    }
  },
  {
    name: "Immersive Vibe-Driven Vue SPA",
    desc: "Perfect for agency portfolios, premium SaaS landing pages, or highly interactive web experiences.",
    redLine: "Bypasses server-rendering overhead by using a pure Vue SPA with Vite. Pinia handles client state, while GSAP and Lenis power complex, 60fps micro-animations and smooth scrolling. Designed to wow users instantly.",
    tags: {
      scale: ["Prototype", "< 100 users"],
      appType: ["Landing Page"],
      targetIde: ["Windsurf"],
      database: ["Supabase"],
      deployment: ["Netlify"],
      stateMgmt: ["Pinia (Vue)"],
      frontend: ["Vue SPA (Vite)"],
      uiLibrary: ["GSAP", "Lenis (Smooth Scroll)"]
    }
  },
  {
    name: "Realtime Collaborative Workspace",
    desc: "Architecture for live, multi-user applications like Google Docs, Figma, or Miro clones.",
    redLine: "Socket.IO establishes full-duplex communication. Heavy background synchronizations are offloaded to BullMQ. On the client, React Hook Form and Zod validate complex data structures before syncing to a robust Drizzle ORM backend.",
    tags: {
      scale: ["100–1k"],
      appType: ["SaaS"],
      targetIde: ["Cursor"],
      database: ["PostgreSQL", "Drizzle ORM"],
      backend: ["Next.js API Routes"],
      deployment: ["Vercel"],
      auth: ["Better Auth"],
      caching: ["Socket.IO (Realtime)", "BullMQ (Job Queue)"],
      stateMgmt: ["TanStack Query"],
      frontend: ["React + Vite"],
      formValid: ["React Hook Form", "Zod"]
    }
  }
];
