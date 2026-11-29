export const EDUCATIONAL_DICTIONARY = {
  // --- FRONTEND ---
  nextjs: {
    categoryLabel: "Frontend / Language",
    background: "Next.js is Vercel's flagship React framework introducing React Server Components (RSC). RSCs execute on the server to keep heavy JS dependencies out of the client bundle. Supports Static Site Generation (SSG), Server-Side Rendering (SSR), and Incremental Static Regeneration (ISR). Best for public SEO-sensitive sites or hybrid applications.",
    pairsWellWith: ["vercel", "trpc", "postgres", "betterAuth", "zustand"],
    conflictsWith: ["langchain", "ollama", "grpc"]
  },
  reactVite: {
    categoryLabel: "Frontend / Language",
    background: "React + Vite is the modern standard for client-side Single Page Applications (SPAs) and dashboards. It replaces Webpack with native ES module loading (ESBuild/Rollup), achieving Hot Module Replacement (HMR) speeds under 50ms. Since it compiles to pure static HTML/JS/CSS, it can be hosted cheaply on CDNs with zero cold starts.",
    pairsWellWith: ["hono", "fastify", "cloudflare", "zustand", "supabase"],
    conflictsWith: ["nextRoutes"]
  },
  sveltekit: {
    categoryLabel: "Frontend / Language",
    background: "SvelteKit and Nuxt are high-performance web frameworks. Svelte compiles declarative templates down to tiny, surgical vanilla JS updates at compile-time instead of using a virtual DOM (like React), leading to minimal bundle sizes and superior runtime performance. Nuxt provides a matching file-system routing experience for the Vue ecosystem.",
    pairsWellWith: ["pinia", "cloudflare", "supabase"],
    conflictsWith: ["redux", "trpc"]
  },
  solidity: {
    categoryLabel: "Frontend / Language",
    background: "Solidity is an object-oriented, high-level language for writing smart contracts on the Ethereum Virtual Machine (EVM) and L2 chains. Deploying smart contracts is immutable (cannot be changed after release), which requires highly rigorous auditing and security checks (re-entrancy guards, static analysis) to prevent catastrophic hacks.",
    pairsWellWith: ["postgres", "oauth"],
    conflictsWith: ["supabase", "betterAuth"]
  },
  rust: {
    categoryLabel: "Frontend / Language",
    background: "Rust is a systems language featuring compile-time memory safety without a garbage collector. In modern web environments, it compiles to WebAssembly (WASM) for CPU-heavy client-side browser tasks (like image manipulation, crypto solvers, or vector calculations) or is used to write Solana smart contracts and ultra-fast backend utilities.",
    pairsWellWith: ["go", "grpc"],
    conflictsWith: ["magicLink"]
  },
  go: {
    categoryLabel: "Frontend / Language",
    background: "Go (Golang) is a compiled, statically typed language developed by Google. It compiles directly to a single native binary, has a tiny memory footprint (10-30MB), and features goroutines for concurrent throughput. Universally loved for network services, cloud-native tooling, API gateways, and microservices.",
    pairsWellWith: ["postgres", "grpc", "redis", "bullmq"],
    conflictsWith: ["nextRoutes", "trpc"]
  },
  python: {
    categoryLabel: "Frontend / Language",
    background: "Python is the undisputed leader in Machine Learning, AI modeling, and Data Science. While raw performance is slower due to its interpreted nature, libraries like PyTorch and NumPy use compiled C bindings underneath. Ideal for writing AI microservices (FastAPI) that interact with LLM providers or manage vector search indexing.",
    pairsWellWith: ["langchain", "llamaindex", "qdrant", "chromadb", "litellm"],
    conflictsWith: ["nextRoutes", "cloudflare"]
  },
  mojo: {
    categoryLabel: "Frontend / Language",
    background: "Mojo is a new AI-native programming language designed as a superset of Python. It merges Python's expressive syntax with the metal-level performance of C/C++ by leveraging MLIR (Multi-Level Intermediate Representation). Created specifically for AI model compilation, hardware acceleration (GPUs, TPUs), and high-performance tensor computing.",
    pairsWellWith: ["python", "ollama"],
    conflictsWith: ["nextRoutes", "cloudflare", "trpc"]
  },
  expo: {
    categoryLabel: "Frontend / Language",
    background: "Expo is an open-source framework for apps that run natively on Android, iOS, and the web. It brings the best of the web to native development, including file-based routing (Expo Router), over-the-air updates, and robust cloud services (EAS) for compiling.",
    pairsWellWith: ["supabase", "postgres"],
    conflictsWith: ["cloudflare"]
  },

  // --- API ---
  rest: {
    categoryLabel: "API Protocol",
    background: "REST (Representational State Transfer) is the universal, stateless architectural pattern using HTTP verbs (GET, POST, PUT, DELETE). It is highly cacheable via CDNs, possesses mature code generation tools (OpenAPI/Swagger), and is natively supported by every modern framework and client.",
    pairsWellWith: ["fastify", "express", "hono", "postgres"],
    conflictsWith: []
  },
  graphql: {
    categoryLabel: "API Protocol",
    background: "GraphQL is a query language for APIs that lets clients request exactly the data they need and nothing more. While it solves over-fetching and compiles relational database calls into a single query, it introduces complexity around caching (since everything is a POST), security (query depth limits), and database load (N+1 queries).",
    pairsWellWith: ["postgres", "neo4j"],
    conflictsWith: ["trpc"]
  },
  trpc: {
    categoryLabel: "API Protocol",
    background: "tRPC (TypeScript RPC) enables end-to-end type safety between full-stack TypeScript client and server apps without compile-time schemas or code generation. It shares type definitions directly between frontend and backend, eliminating API contract drift and ensuring typescript errors are thrown if endpoints change.",
    pairsWellWith: ["nextjs", "reactVite", "hono", "postgres", "betterAuth"],
    conflictsWith: ["graphql", "python", "go"]
  },
  grpc: {
    categoryLabel: "API Protocol",
    background: "gRPC is a high-performance RPC framework developed by Google. It uses Protocol Buffers (Protobuf) as its interface definition language and runs over HTTP/2, facilitating bidirectional streaming and binary serialization. Extremely fast for backend-to-backend microservices, but requires an Envoy proxy to be consumed directly by browsers.",
    pairsWellWith: ["go", "rust", "postgres"],
    conflictsWith: ["nextjs", "reactVite", "trpc"]
  },

  // --- STATE ---
  zustand: {
    categoryLabel: "State Management",
    background: "Zustand is a tiny, fast, and opinion-free state management library for React. It uses a simple hooks-based store with selector-based subscriptions to prevent unnecessary re-renders (only rendering elements that subscribe to the changed values). It avoids the boilerplate of Redux and the render cascade of React Context.",
    pairsWellWith: ["reactVite", "nextjs", "supabase", "postgres"],
    conflictsWith: []
  },
  redux: {
    categoryLabel: "State Management",
    background: "Redux Toolkit (RTK) is the official, opinionated toolset for Redux. It enforces structured state transitions and global actions, supporting time-travel debugging and rich middleware. While highly powerful for large enterprise development teams with vast nested states, it is considered overkill for prototypes due to its bundle size (50KB) and boilerplate.",
    pairsWellWith: ["nextjs", "postgres"],
    conflictsWith: ["zustand", "context"]
  },
  context: {
    categoryLabel: "State Management",
    background: "React Context is a built-in React feature designed for dependency injection rather than high-frequency state management. When a context value changes, React automatically re-renders all child components that consume the context. While suitable for static settings (themes, user auth tokens), it causes performance jank if used for active states.",
    pairsWellWith: ["reactVite"],
    conflictsWith: ["redux", "zustand"]
  },
  pinia: {
    categoryLabel: "State Management",
    background: "Pinia is the official, modern state management library for Vue. It replaces Vuex with a clean, hook-like API, full TypeScript type inference, and excellent DevTools integrations. Highly optimized for modular, single-store architectures.",
    pairsWellWith: ["sveltekit"],
    conflictsWith: ["reactVite", "redux"]
  },

  // --- CACHING ---
  none: {
    categoryLabel: "Caching / Messaging",
    background: "Skipping cache and queue systems is recommended for prototypes to avoid premature optimization and server cost overhead. Direct database reads typically handle up to 50 concurrent requests easily, but caching should be implemented once repetitive AI generation calls or expensive database lookups are detected.",
    pairsWellWith: ["postgres", "supabase"],
    conflictsWith: ["redis", "rabbitmq"]
  },
  redis: {
    categoryLabel: "Caching / Messaging",
    background: "Redis is an in-memory key-value store providing sub-millisecond latencies and handling hundreds of thousands of operations per second. Frequently used to cache database queries, store active session states, handle rate limiting, and serve as the message broker for background job workers.",
    pairsWellWith: ["postgres", "fastify", "hono", "bullmq"],
    conflictsWith: ["none"]
  },
  rabbitmq: {
    categoryLabel: "Caching / Messaging",
    background: "RabbitMQ is an advanced, enterprise-grade message broker that supports complex message routing rules, exchanges, and queues. Highly reliable for asynchronous event-driven architectures, but requires significant operational maintenance. For simple Node.js queue processing, Redis-backed queues (like BullMQ) are usually preferred.",
    pairsWellWith: ["go", "rust"],
    conflictsWith: ["none", "bullmq"]
  },

  // --- AI ---
  vercelAi: {
    categoryLabel: "AI Framework / SDK",
    background: "Vercel AI SDK is a unified, provider-agnostic framework for building AI chatbots and structured generations in TypeScript. It supports streaming responses, generates JSON schemas using Zod validation (`generateObject`), and handles React UI hooks like `useChat` out of the box. Highly optimized for serverless edge workers.",
    pairsWellWith: ["nextjs", "hono", "vercel", "cloudflare", "betterAuth"],
    conflictsWith: ["langchain"]
  },
  langchain: {
    categoryLabel: "AI Framework / SDK",
    background: "LangChain is a widely known framework for building LLM applications, but it is heavily criticized by developers for its 'abstraction hell' (opaque wrappers that make simple tasks difficult to debug). Its massive 170MB node_modules bundle creates severe cold start times (8-25 seconds) in serverless routing environments.",
    pairsWellWith: ["python"],
    conflictsWith: ["nextjs", "nextRoutes", "vercel", "directApi"]
  },
  llamaindex: {
    categoryLabel: "AI Framework / SDK",
    background: "LlamaIndex is an orchestration framework specifically focused on RAG (Retrieval-Augmented Generation) ingestion, indexing, and querying. It provides powerful data connectors, query structures, and chunking strategies. Best for RAG pipelines that process massive PDFs, directories, or enterprise databases.",
    pairsWellWith: ["postgres", "qdrant", "python"],
    conflictsWith: ["nextRoutes"]
  },
  dify: {
    categoryLabel: "AI Framework / SDK",
    background: "Dify is an open-source LLM app development platform that provides a visual workflow orchestration builder, RAG ingestion pipelines, and agent configuration interfaces. It can be self-hosted via Docker Compose in minutes, making it highly valuable for quick prototyping by collaborative product teams.",
    pairsWellWith: ["docker", "postgres"],
    conflictsWith: ["litellm"]
  },
  litellm: {
    categoryLabel: "AI Framework / SDK",
    background: "LiteLLM is an API proxy gateway that translates OpenAI-style requests to over 100 different LLM provider APIs (Anthropic, Gemini, Groq, local models). It features fallback routing, automatic retries, and detailed API request cost tracking. Crucial for applications that require model redundancy and user budget limits.",
    pairsWellWith: ["python", "langfuse", "docker"],
    conflictsWith: []
  },
  langfuse: {
    categoryLabel: "AI Framework / SDK",
    background: "Langfuse is an open-source LLM engineering platform for tracking, tracing, and analyzing AI executions. It tracks inputs, outputs, tokens, costs, latency, and steps in complex agent chains. It runs asynchronously, adding less than 5ms overhead to API queries. Indispensable for monitoring production AI logic.",
    pairsWellWith: ["vercelAi", "litellm", "postgres"],
    conflictsWith: []
  },
  ollama: {
    categoryLabel: "AI Framework / SDK",
    background: "Ollama is a lightweight CLI wrapper for running open LLMs (like Llama 3, Mistral, Gemma) locally on consumer hardware. It optimizes memory mapping and GPU acceleration. Best for local offline development, testing, and handling private user data, but should be replaced by vLLM or TGI for production-level concurrent hosting.",
    pairsWellWith: ["python", "mojo", "postgres"],
    conflictsWith: ["vercel", "cloudflare"]
  },
  directApi: {
    categoryLabel: "AI Framework / SDK",
    background: "Direct API Call refers to calling AI providers (OpenAI, Anthropic, Gemini) directly via `fetch` or their native lightweight SDKs instead of using heavy frameworks (like LangChain). This keeps the dependencies minimal, makes code trivial to debug, avoids version churn, and eliminates serverless cold starts.",
    pairsWellWith: ["reactVite", "hono", "fastify", "cloudflare", "betterAuth"],
    conflictsWith: ["langchain"]
  },
  crewAi: {
    categoryLabel: "AI Framework / SDK",
    background: "CrewAI is a Python-based multi-agent orchestration framework. It treats AI agents as team members (crews) with specific roles, goals, and tools, allowing them to collaborate iteratively on complex tasks.",
    pairsWellWith: ["python", "litellm", "langfuse"],
    conflictsWith: ["vercelAi", "nextRoutes"]
  },
  autogen: {
    categoryLabel: "AI Framework / SDK",
    background: "Microsoft AutoGen is a framework that enables the development of LLM applications using multiple conversational agents. It excels at code generation and execution, allowing agents to write and run code to solve problems interactively.",
    pairsWellWith: ["python", "docker"],
    conflictsWith: ["vercelAi", "cloudflare"]
  },

  // --- AUTH ---
  emailPass: {
    categoryLabel: "Auth / Security",
    background: "Email & Password login is the traditional authentication mechanism. It requires the developer to manage secure password hashing (using modern algorithms like Argon2id), session tokens, database columns, forgot-password email flows, and brute-force rate limits.",
    pairsWellWith: ["postgres", "supabase"],
    conflictsWith: ["noAuth"]
  },
  oauth: {
    categoryLabel: "Auth / Security",
    background: "OAuth (Social Login) delegates authentication to trusted providers (Google, GitHub, Apple). This increases registration conversion rates by eliminating signup forms, avoids database password storage risks, and provides verified user email credentials automatically.",
    pairsWellWith: ["betterAuth", "clerk", "postgres"],
    conflictsWith: ["noAuth"]
  },
  clerk: {
    categoryLabel: "Auth / Security",
    background: "Clerk is a popular managed user management SaaS that provides beautiful pre-built login widgets, session management, multi-tenancy organizations, and security configurations. While offering the best developer experience, it charges per MAU, leading to high monthly costs ($1,800+ for 100k MAUs) as your application scales.",
    pairsWellWith: ["nextjs", "vercel"],
    conflictsWith: ["betterAuth", "supabase", "noAuth"]
  },
  betterAuth: {
    categoryLabel: "Auth / Security",
    background: "Better Auth is a modern, open-source TypeScript authentication library. It features a plugin-based architecture (supporting session validation, OAuth, multi-tenancy, and passkeys) and compiles directly to database tables using Prisma or Drizzle. Because it runs self-hosted in your server, it has $0 per-MAU scaling costs.",
    pairsWellWith: ["nextjs", "reactVite", "hono", "postgres", "fastify"],
    conflictsWith: ["clerk", "noAuth"]
  },
  apiKeyOnly: {
    categoryLabel: "Auth / Security",
    background: "API Key authentication is a stateless security mechanism designed for developer APIs. API keys are generated by the server, cryptographically hashed, and verified on incoming request headers. It is combined with rate limiting (like Upstash Redis) to prevent server abuse.",
    pairsWellWith: ["postgres", "redis", "fastify", "hono"],
    conflictsWith: ["clerk", "noAuth"]
  },
  noAuth: {
    categoryLabel: "Auth / Security",
    background: "Skipping authentication is appropriate only for marketing landing pages or early public prototypes. It eliminates all setup friction, but requires IP-based rate limiting (like Cloudflare or Redis WAF) to prevent users from consuming massive GPU token budgets via malicious scripting.",
    pairsWellWith: ["reactVite", "cloudflare"],
    conflictsWith: ["clerk", "betterAuth", "emailPass", "oauth"]
  },
  passkeys: {
    categoryLabel: "Auth / Security",
    background: "Passkeys leverage FIDO2/WebAuthn standards to provide passwordless, biometrically authenticated logins (via TouchID, FaceID, or Windows Hello). Passkeys are cryptographically bound to specific devices, making them immune to credential stuffing, phishing, and password leaks.",
    pairsWellWith: ["betterAuth", "clerk", "postgres"],
    conflictsWith: ["noAuth"]
  },
  magicLink: {
    categoryLabel: "Auth / Security",
    background: "Magic Link authentication sends a short-lived, cryptographically signed token to a user's email address. Clicking the link logs them in automatically, avoiding password fatigue. While offering high security, it depends heavily on fast email delivery APIs (like Resend or Postmark) to prevent user dropoff.",
    pairsWellWith: ["betterAuth", "supabase", "postgres"],
    conflictsWith: ["noAuth"]
  },

  // --- DATABASE ---
  postgres: {
    categoryLabel: "Database / Vector",
    background: "PostgreSQL is the world's most advanced open-source relational database. It is fully ACID-compliant, supports complex JSON queries, and handles semantic vector similarity search natively using the `pgvector` extension. The gold standard for production web applications.",
    pairsWellWith: ["nextjs", "fastify", "hono", "betterAuth", "trpc"],
    conflictsWith: ["neo4j"]
  },
  supabase: {
    categoryLabel: "Database / Vector",
    background: "Supabase is an open-source Firebase alternative built on PostgreSQL. It provides auto-generated REST APIs, realtime websocket listeners, user management, and file storage on top of Postgres, utilizing Row Level Security (RLS) policies for direct database access from client-side code.",
    pairsWellWith: ["reactVite", "sveltekit", "zustand"],
    conflictsWith: ["clerk", "betterAuth"]
  },
  qdrant: {
    categoryLabel: "Database / Vector",
    background: "Qdrant is a highly performant, open-source vector database written in Rust. It is optimized for high-concurrency similarity searches, payload filtering, and semantic matching on multi-million vector datasets. Far more stable and production-ready than ChromaDB.",
    pairsWellWith: ["python", "litellm", "langfuse", "vercelAi"],
    conflictsWith: ["chromadb"]
  },
  chromadb: {
    categoryLabel: "Database / Vector",
    background: "ChromaDB is a developer-friendly, open-source vector database frequently used in local Python AI prototypes. While simple to run, it lacks production-level concurrency stability (being single-threaded under the hood) and should be migrated to Qdrant or Pgvector before launching to real traffic.",
    pairsWellWith: ["python", "ollama"],
    conflictsWith: ["qdrant", "postgres"]
  },
  milvus: {
    categoryLabel: "Database / Vector",
    background: "Milvus is a distributed, enterprise-grade vector database designed to search through billions of high-dimensional vectors. It requires substantial Kubernetes clustering and infrastructure overhead, which makes it over-engineered for small/medium apps.",
    pairsWellWith: ["python", "docker"],
    conflictsWith: ["chromadb"]
  },
  weaviate: {
    categoryLabel: "Database / Vector",
    background: "Weaviate is an open-source, hybrid vector/keyword search database. It supports built-in vectorization modules (enabling semantic search directly on raw strings without calling embedding APIs manually in backend code). Ideal for semantic search and hybrid recommendation models.",
    pairsWellWith: ["python", "docker"],
    conflictsWith: ["chromadb"]
  },
  mongodb: {
    categoryLabel: "Database / Vector",
    background: "MongoDB is a document database designed to store JSON-like data. It offers excellent write throughput and flexible schemas, but lacks strict ACID compliance and relational foreign key checks. Redis is an in-memory key-value data structure store used as a database helper.",
    pairsWellWith: ["fastify", "express"],
    conflictsWith: ["postgres"]
  },
  neo4j: {
    categoryLabel: "Database / Vector",
    background: "Neo4j is the leading graph database, built to store and traverse highly connected datasets (such as social networks, fraud detection graphs, and knowledge graphs). It replaces complex SQL recursive JOIN loops with native, ultra-fast graph traversal queries using Cypher.",
    pairsWellWith: ["graphql", "postgres"],
    conflictsWith: ["postgres"]
  },
  prisma: {
    categoryLabel: "Database / Vector",
    background: "Prisma is a next-generation ORM for Node.js and TypeScript. It offers an intuitive data model, automated migrations, and type-safe database queries. While highly popular, its Rust-based query engine can add overhead in serverless environments.",
    pairsWellWith: ["postgres", "nextjs", "trpc", "nestjs"],
    conflictsWith: ["cloudflare"]
  },
  drizzle: {
    categoryLabel: "Database / Vector",
    background: "Drizzle ORM is a lightweight, edge-ready TypeScript ORM. It provides maximum performance and type safety by staying close to raw SQL. It has zero dependencies, making it perfect for Cloudflare Workers and serverless edges.",
    pairsWellWith: ["postgres", "hono", "cloudflare", "reactVite", "cloudflareD1"],
    conflictsWith: []
  },
  cloudflareD1: {
    categoryLabel: "Database / Vector",
    background: "Cloudflare D1 is an edge-native, serverless SQL database built on SQLite. It runs directly on Cloudflare's global network, bringing data extremely close to users for sub-millisecond read latencies.",
    pairsWellWith: ["cloudflare", "hono", "drizzle", "reactVite"],
    conflictsWith: ["postgres", "prisma"]
  },

  // --- BACKEND ---
  nextRoutes: {
    categoryLabel: "Backend Framework",
    background: "Next.js API Routes run as serverless routing handlers (often hosted on Vercel). They scale automatically, but have execution limits (10s on Vercel Hobby, 60s on Pro) and suffer from cold starts when heavy packages or database models are initialized on startup.",
    pairsWellWith: ["nextjs", "trpc", "betterAuth"],
    conflictsWith: ["fastify", "hono", "express", "nestjs"]
  },
  nestjs: {
    categoryLabel: "Backend Framework",
    background: "NestJS is a heavily structured, enterprise-grade TypeScript backend framework inspired by Angular. It enforces Dependency Injection (DI) and modular architectures. Excellent for large teams managing complex domains, but introduces high boilerplate for small projects.",
    pairsWellWith: ["postgres", "grpc"],
    conflictsWith: ["nextRoutes", "hono"]
  },
  fastify: {
    categoryLabel: "Backend Framework",
    background: "Fastify is a Node.js framework optimized for high throughput (achieving 70k+ requests/sec, 4x faster than Express). It features a clean plugin architecture, built-in JSON schema validation, and native TypeScript support. Perfect for custom serverful backends.",
    pairsWellWith: ["postgres", "redis", "betterAuth", "bullmq"],
    conflictsWith: ["nextRoutes", "hono"]
  },
  express: {
    categoryLabel: "Backend Framework",
    background: "Express is the historical standard for Node.js backends. While having the largest middleware ecosystem, it is slow compared to modern alternatives (like Fastify or Hono), lacks first-class TypeScript support, and is maintained slowly. Modern TypeScript projects typically prefer Fastify or Hono.",
    pairsWellWith: ["postgres", "mongodb"],
    conflictsWith: ["nextRoutes", "hono"]
  },
  hono: {
    categoryLabel: "Backend Framework",
    background: "Hono is a lightweight, edge-native web framework built to run on standard Web APIs. It achieves extreme execution speeds (290k requests/sec on Bun) with a tiny 14KB bundle. Optimized for Cloudflare Workers, Node.js server, and Bun.",
    pairsWellWith: ["reactVite", "cloudflare", "postgres", "betterAuth", "vercelAi"],
    conflictsWith: ["nextRoutes", "nestjs", "express"]
  },

  // --- SCALE ---
  proto: {
    categoryLabel: "Scale Target",
    background: "Prototyping targets fast validation and implementation. Infrastructure should rely on free-tier serverless databases, simple client-side logic, and minimal dependencies to avoid over-engineering prior to obtaining product-market fit.",
    pairsWellWith: ["nextjs", "reactVite", "supabase", "none"],
    conflictsWith: ["bullmq", "qdrant", "milvus"]
  },
  small: {
    categoryLabel: "Scale Target",
    background: "A small-scale target (<100 users) runs comfortably on shared server hosting. Focus on simplicity, using built-in authentication databases and standard REST routes before introducing microservices or background worker nodes.",
    pairsWellWith: ["reactVite", "hono", "supabase"],
    conflictsWith: ["bullmq"]
  },
  medium: {
    categoryLabel: "Scale Target",
    background: "Medium-scale targets (100–1,000 users) require caching mechanisms (like Redis) and proper database connection pooling (like PgBouncer or Supabase pooling) to prevent database depletion as connections grow.",
    pairsWellWith: ["postgres", "redis", "betterAuth"],
    conflictsWith: ["chromadb"]
  },
  large: {
    categoryLabel: "Scale Target",
    background: "Large-scale targets (1,000–10,000 users) necessitate structured background queues (like BullMQ), dedicated vector search instances, comprehensive error monitoring (like Sentry), and load balancing to sustain high user traffic.",
    pairsWellWith: ["postgres", "redis", "bullmq", "langfuse", "betterAuth"],
    conflictsWith: ["chromadb", "context", "clerk"]
  },
  xlarge: {
    categoryLabel: "Scale Target",
    background: "Large scale enterprise environments (10k+ users) require horizontal database scaling, replica read routing, SOC2 compliance audits, and high-availability self-hosted hosting to manage expensive user billing costs.",
    pairsWellWith: ["postgres", "hetzner", "betterAuth", "bullmq"],
    conflictsWith: ["clerk", "chromadb", "context", "vercel"]
  },

  // --- LLM ---
  openai: {
    categoryLabel: "LLM Provider",
    background: "OpenAI is the developer favorite for general logic capabilities and structured tool outputs. GPT-4o-mini offers excellent cost-to-performance scaling. Perfect for structured workspace creations and system configuration validations.",
    pairsWellWith: ["vercelAi", "directApi"],
    conflictsWith: []
  },
  anthropic: {
    categoryLabel: "LLM Provider",
    background: "Anthropic's Claude models represent the gold standard for software coding, complex reasoning, and long-context analysis. Its extended thinking mode helps write large codebases without syntax degradation.",
    pairsWellWith: ["vercelAi", "directApi"],
    conflictsWith: []
  },
  groq: {
    categoryLabel: "LLM Provider",
    background: "Groq offers incredibly fast LLM inference (processing up to 300 tokens/sec for Llama 3.1) by leveraging LPU (Language Processing Unit) hardware. Perfect for highly interactive chatbots or instant code reviews.",
    pairsWellWith: ["vercelAi", "directApi"],
    conflictsWith: []
  },
  openrouter: {
    categoryLabel: "LLM Provider",
    background: "OpenRouter is a multi-provider LLM aggregator. It allows applications to access over 200 open-source and proprietary models through a single OpenAI-compatible API schema, complete with automatic fallback routing.",
    pairsWellWith: ["directApi", "vercelAi"],
    conflictsWith: []
  },
  gemini: {
    categoryLabel: "LLM Provider",
    background: "Google's Gemini models are highly optimized for massive input contexts (supporting up to 2 million tokens), multi-modal assets (image, voice, video), and extremely affordable volume billing.",
    pairsWellWith: ["vercelAi", "directApi"],
    conflictsWith: []
  },

  // --- DEPLOY ---
  vercel: {
    categoryLabel: "Deployment",
    background: "Vercel offers the premier front-end hosting experience with zero-config preview branches and edge CDN routing. It is optimized for Next.js, but charges premium rates for database egress and bandwidth overages.",
    pairsWellWith: ["nextjs", "clerk"],
    conflictsWith: ["ollama", "nestjs", "fastify"]
  },
  flyio: {
    categoryLabel: "Deployment",
    background: "Fly.io compiles your backend code into physical MicroVMs that boot globally. It natively supports persistent storage volumes, active websocket connections, and is optimal for Node.js backends like Fastify or Express.",
    pairsWellWith: ["fastify", "hono", "postgres", "redis"],
    conflictsWith: ["nextRoutes"]
  },
  railway: {
    categoryLabel: "Deployment",
    background: "Railway is a modern PaaS offering a simplified Git-push-to-deploy interface, automatic database provisioning (Postgres, Redis), and clean env management. Great for indie devs looking for Heroku-like simplicity.",
    pairsWellWith: ["fastify", "postgres", "redis"],
    conflictsWith: ["nextRoutes"]
  },
  hetzner: {
    categoryLabel: "Deployment",
    background: "Hetzner VPS + Coolify offers the most cost-effective hosting setup. For €5/mo, a virtual server handles massive traffic with 20TB bandwidth limit, while Coolify provides a self-hosted Vercel-like Git deployment dashboard.",
    pairsWellWith: ["postgres", "redis", "betterAuth", "fastify", "hono"],
    conflictsWith: ["proto"]
  },
  cloudflare: {
    categoryLabel: "Deployment",
    background: "Cloudflare Workers deploy code to a global CDN edge. Running on V8 isolates instead of Node.js container environments, they boot under 5ms, scale instantly, and are extremely cost-effective.",
    pairsWellWith: ["hono", "reactVite", "betterAuth", "vercelAi"],
    conflictsWith: ["nestjs", "ollama", "langchain"]
  },

  // --- JOBS ---
  noJobs: {
    categoryLabel: "Background Jobs",
    background: "Skipping asynchronous task execution queues is optimal for static landing pages or simple API endpoints. Complex background processing (like downloading large models or rendering PDF packs) will require queues to prevent server timeout errors.",
    pairsWellWith: ["postgres", "hono"],
    conflictsWith: ["bullmq", "triggerdotdev"]
  },
  bullmq: {
    categoryLabel: "Background Jobs",
    background: "BullMQ is a robust, Redis-backed job queue for Node.js. It manages high throughput job processing (10k+ jobs/sec), automatic exponential retries, cron scheduling, and includes visual monitoring dashboards (Bull Board).",
    pairsWellWith: ["redis", "fastify", "postgres"],
    conflictsWith: ["noJobs"]
  },
  triggerdotdev: {
    categoryLabel: "Background Jobs",
    background: "Trigger.dev is a developer-friendly, serverless-native background task coordinator. It features robust execution tracking, step-function flows, and long-running job limits. Highly suited for Vercel/Next.js stacks.",
    pairsWellWith: ["nextjs", "vercel"],
    conflictsWith: ["noJobs"]
  },
  inngest: {
    categoryLabel: "Background Jobs",
    background: "Inngest is a serverless-friendly platform for orchestrating step functions and background jobs. It communicates via standard HTTP requests and handles complex retry/fan-out flows automatically.",
    pairsWellWith: ["nextjs", "vercel"],
    conflictsWith: ["noJobs", "hetzner"]
  },

  // --- APP TYPE ---
  saas: {
    categoryLabel: "App Type",
    background: "Software-as-a-Service (SaaS) products require proper tenant isolation models (usually utilizing Postgres Row Level Security), subscription webhooks, and secure user session management.",
    pairsWellWith: ["postgres", "betterAuth", "subscription"],
    conflictsWith: []
  },
  microApp: {
    categoryLabel: "App Type",
    background: "Micro Apps are single-purpose utilities or widgets designed to load fast. They require minimal bundle sizes, static assets, and run efficiently on free hosting tiers.",
    pairsWellWith: ["reactVite", "hono", "cloudflare", "free"],
    conflictsWith: ["bullmq"]
  },
  mobileApp: {
    categoryLabel: "App Type",
    background: "Mobile applications require offline-first database structures, optimized JSON/Protobuf network transport serialization, and native platform components (React Native/Expo).",
    pairsWellWith: ["supabase", "postgres"],
    conflictsWith: ["cloudflare"]
  },
  paas: {
    categoryLabel: "App Type",
    background: "Platform-as-a-Service (PaaS) and API portals require very low execution gateway overhead, detailed API key validation tables, rate-limiting middleware, and comprehensive developer documentation.",
    pairsWellWith: ["apiKeyOnly", "fastify", "hono", "postgres"],
    conflictsWith: []
  },
  ecommerce: {
    categoryLabel: "App Type",
    background: "E-commerce apps require absolute ACID compliant databases to track ledger logic, server-side rendering for optimal public SEO conversion, and strict PCI-compliant Stripe billing integrations.",
    pairsWellWith: ["nextjs", "postgres", "redis"],
    conflictsWith: ["chromadb"]
  },
  devTool: {
    categoryLabel: "App Type",
    background: "Developer tools prioritize high-speed command line execution, clean SDK design patterns, and simple local configuration stores.",
    pairsWellWith: ["go", "rust", "apiKeyOnly"],
    conflictsWith: ["clerk"]
  },
  web3: {
    categoryLabel: "App Type",
    background: "Decentralized applications connect smart contracts to web frontends. They focus on non-custodial wallet signatures and immutable smart contracts.",
    pairsWellWith: ["solidity", "rust", "oauth"],
    conflictsWith: ["clerk", "betterAuth"]
  },
  aiNative: {
    categoryLabel: "App Type",
    background: "AI-Native platforms leverage large models, semantic vector searches, streaming UI, and observability tracers to provide intelligent, contextual actions.",
    pairsWellWith: ["vercelAi", "qdrant", "langfuse", "litellm", "postgres"],
    conflictsWith: ["express"]
  },
  landingPage: {
    categoryLabel: "App Type",
    background: "Marketing Landing pages require optimal Lighthouse scores, static layout generation, zero hydrating JS overhead, and lightning-fast loading speeds on CDNs.",
    pairsWellWith: ["reactVite", "cloudflare", "free"],
    conflictsWith: ["bullmq", "qdrant"]
  },

  // --- MONETIZATION ---
  free: {
    categoryLabel: "Monetization",
    background: "Free / Open Source Software focuses on broad community adoption and collaborative GitHub maintenance, avoiding billing engine overheads.",
    pairsWellWith: ["reactVite", "hono", "cloudflare"],
    conflictsWith: ["enterprise"]
  },
  freemium: {
    categoryLabel: "Monetization",
    background: "Freemium monetization hooks feature gates to API controllers, ensuring the server cost of running free users remains low.",
    pairsWellWith: ["betterAuth", "postgres"],
    conflictsWith: ["noAuth"]
  },
  subscription: {
    categoryLabel: "Monetization",
    background: "Subscription models yield highly predictable MRR (Monthly Recurring Revenue). Requires webhook integration with Stripe or Polar.sh to manage user tiers.",
    pairsWellWith: ["postgres", "betterAuth", "saas"],
    conflictsWith: ["noAuth"]
  },
  onetime: {
    categoryLabel: "Monetization",
    background: "One-time purchases are popular with indie hackers. Eliminates billing fatigue, requiring a single purchase checker flag in the database.",
    pairsWellWith: ["supabase", "postgres"],
    conflictsWith: []
  },
  usage: {
    categoryLabel: "Monetization",
    background: "Usage-based billing scales directly with LLM API token consumption, ensuring developers remain profitable as workloads expand.",
    pairsWellWith: ["postgres", "betterAuth", "litellm", "aiNative"],
    conflictsWith: ["noAuth"]
  },
  enterprise: {
    categoryLabel: "Monetization",
    background: "Enterprise tier agreements require SOC2 compliance audit logs, multi-tenant databases, single sign-on (SSO), and custom deployments.",
    pairsWellWith: ["postgres", "betterAuth", "nestjs"],
    conflictsWith: ["proto"]
  },

  // --- NEW BACKEND FRAMEWORKS ---
  gin: {
    categoryLabel: "Backend Framework",
    background: "Gin is the most popular HTTP web framework for Go. It features a Martini-like API with performance up to 40x faster than Martini, and provides a lightweight, minimal footprint. Ideal for building high-performance JSON APIs, microservices, and backend services that need Go's concurrency strengths with a clean routing syntax.",
    pairsWellWith: ["go", "postgres", "redis", "bullmq"],
    conflictsWith: ["nextRoutes", "hono", "fastify"]
  },

  // --- NEW FRONTEND ---
  vueSpa: {
    categoryLabel: "Frontend / Language",
    background: "Vue SPA (Single Page Application) using Vite combines Vue 3's Composition API with Vite's lightning-fast HMR. Vue 3 offers a more approachable reactive system than React, with first-class Pinia state management, Vue Router, and a strong Southeast Asian developer community. Excellent for dashboard-heavy, form-rich applications.",
    pairsWellWith: ["pinia", "hono", "fastify", "postgres", "tanstackQuery"],
    conflictsWith: ["nextRoutes", "zustand", "redux"]
  },

  // --- NEW DEPLOYMENT ---
  render: {
    categoryLabel: "Deployment",
    background: "Render is a modern cloud platform offering zero-configuration deployments for web services, background workers, cron jobs, and PostgreSQL/Redis databases. Unlike Heroku, Render offers a persistent free tier. Its auto-deploy from Git, automatic TLS, and native Docker support make it an excellent choice for Node.js and Go backends.",
    pairsWellWith: ["fastify", "hono", "postgres", "redis", "bullmq"],
    conflictsWith: ["proto"]
  },
  netlify: {
    categoryLabel: "Deployment",
    background: "Netlify is a leading platform for deploying Jamstack frontend applications. It provides serverless functions, edge functions, form handling, identity, and instant CDN deployment from Git. Best for static sites, React/Vue SPAs, and Next.js apps. Its deploy previews per branch make collaboration seamless.",
    pairsWellWith: ["reactVite", "vueSpa", "nextjs", "supabase"],
    conflictsWith: ["fastify", "nestjs"]
  },

  // --- UI / ANIMATION ---
  framerMotion: {
    categoryLabel: "UI Library / Animation",
    background: "Framer Motion is the standard animation library for React. It provides a declarative API for complex animations, gestures (drag, hover, tap), layout transitions, shared element transitions, and spring physics. The `motion.div` wrapper makes animating any HTML/SVG element trivial with zero boilerplate.",
    pairsWellWith: ["reactVite", "nextjs", "zustand"],
    conflictsWith: ["sveltekit", "vueSpa"]
  },
  gsap: {
    categoryLabel: "UI Library / Animation",
    background: "GSAP (GreenSock Animation Platform) is the professional-grade JavaScript animation library used by award-winning websites. It handles SVG morphing, ScrollTrigger scroll animations, complex timelines, and canvas animations with sub-millisecond performance. Framework-agnostic — works in React, Vue, and plain JS equally.",
    pairsWellWith: ["reactVite", "vueSpa", "lenis"],
    conflictsWith: []
  },
  lenis: {
    categoryLabel: "UI Library / Animation",
    background: "Lenis is a lightweight (~2.5KB) smooth scroll library that intercepts native browser scrolling and replaces it with a buttery, physics-based lerp animation. It integrates perfectly with GSAP ScrollTrigger to create seamless parallax effects and scroll-driven animations without fighting the browser's scroll event system.",
    pairsWellWith: ["gsap", "reactVite", "vueSpa"],
    conflictsWith: []
  },
  reactBits: {
    categoryLabel: "UI Library / Animation",
    background: "React Bits is a curated collection of animated, interactive, and premium React UI components. Unlike Shadcn/UI which provides headless components, React Bits provides production-ready visual components with built-in micro-animations, glass morphism effects, and modern design patterns — plug-and-play into any React project.",
    pairsWellWith: ["reactVite", "nextjs", "framerMotion"],
    conflictsWith: ["sveltekit"]
  },
  skipperUi: {
    categoryLabel: "UI Library / Animation",
    background: "Skipper UI is a modern component library designed for building fast, accessible, and customizable user interfaces. It provides a collection of well-designed primitives that work seamlessly with Tailwind CSS, making it suitable for both prototype-speed and production-quality UI development.",
    pairsWellWith: ["reactVite", "nextjs", "vueSpa"],
    conflictsWith: []
  },
  ponytailCss: {
    categoryLabel: "UI Library / Animation",
    background: "Ponytail CSS is a utility-first CSS framework similar to Tailwind CSS but with a different class naming philosophy and lighter footprint. It provides atomic CSS utilities for rapid UI development without the full Tailwind CSS configuration overhead, making it ideal for projects preferring a lighter build toolchain.",
    pairsWellWith: ["reactVite", "vueSpa", "hono"],
    conflictsWith: []
  },
  tippyJs: {
    categoryLabel: "UI Library / Animation",
    background: "Tippy.js is the complete tooltip, popover, and dropdown positioning solution for the web. Built on Popper.js, it handles all edge cases like viewport boundary collision, dynamic position updates, smooth transitions, and full accessibility (ARIA attributes). Zero configuration for most use cases.",
    pairsWellWith: ["reactVite", "nextjs", "vueSpa"],
    conflictsWith: []
  },
  reactJoyride: {
    categoryLabel: "UI Library / Animation",
    background: "React Joyride is a feature tour / onboarding library for React apps. It creates step-by-step guided tours that highlight UI elements with spotlights, tooltips, and call-to-action buttons. Perfect for SaaS onboarding flows, showing new feature announcements, and guiding users through complex workflows.",
    pairsWellWith: ["reactVite", "nextjs", "zustand"],
    conflictsWith: []
  },
  reactDropzone: {
    categoryLabel: "UI Library / Animation",
    background: "React Dropzone is the standard file upload component library for React. It provides a customizable drag-and-drop zone with multi-file support, file type validation, preview generation, and accessibility. It integrates directly with form libraries (React Hook Form) and cloud storage APIs (S3, Supabase Storage).",
    pairsWellWith: ["reactVite", "nextjs", "reactHookForm", "supabase"],
    conflictsWith: []
  },
  reactScan: {
    categoryLabel: "UI Library / Animation",
    background: "React Scan is a developer tool that visually highlights React component re-renders in real-time directly on the screen. It draws colored rectangles over components that are re-rendering, helping developers instantly identify performance bottlenecks caused by unnecessary renders, context overuse, or missing memoization.",
    pairsWellWith: ["reactVite", "nextjs", "zustand"],
    conflictsWith: []
  },

  // --- CACHING / MESSAGING ---
  bullmq: {
    categoryLabel: "Caching / Messaging",
    background: "BullMQ is a robust, production-ready Redis-backed queue and job scheduler for Node.js. It handles high-throughput background jobs (email sending, PDF generation, AI calls), exponential retries, dead-letter queues, cron scheduling, and provides a visual monitoring dashboard (Bull Board). The successor to Bull with full TypeScript support.",
    pairsWellWith: ["redis", "ioredis", "fastify", "hono", "postgres"],
    conflictsWith: []
  },
  socketIo: {
    categoryLabel: "Caching / Messaging",
    background: "Socket.IO is the industry standard library for real-time, bidirectional, event-driven communication between browser and server. It builds on WebSockets with automatic fallback to HTTP long-polling. Features rooms, namespaces, horizontal scaling with Redis adapter, and a battle-tested client SDK across all platforms.",
    pairsWellWith: ["fastify", "hono", "express", "redis", "ioredis"],
    conflictsWith: ["cloudflare", "nextRoutes"]
  },
  ioredis: {
    categoryLabel: "Caching / Messaging",
    background: "ioredis is the most feature-complete Redis client for Node.js. It supports all Redis commands, Cluster mode, Sentinel high-availability, pipelining, Lua scripting, and auto-reconnect. Unlike the `redis` npm package, ioredis has been the production standard for years with a more robust API and TypeScript-first design.",
    pairsWellWith: ["redis", "bullmq", "socketIo", "fastify", "hono"],
    conflictsWith: []
  },

  // --- AUTH / SECURITY ---
  casljs: {
    categoryLabel: "Auth / Security",
    background: "CASL.js is an isomorphic authorization library for JavaScript and TypeScript. It implements Attribute-Based Access Control (ABAC) and Role-Based Access Control (RBAC) using a clean, expressive `ability` definition API (`can('read', 'Article')`). It works on both server (Node.js/Hono/Fastify) and client (React/Vue) to enforce the same permission rules.",
    pairsWellWith: ["betterAuth", "postgres", "hono", "fastify", "reactVite"],
    conflictsWith: ["noAuth"]
  },
  helmetjs: {
    categoryLabel: "Auth / Security",
    background: "Helmet.js is a security middleware collection for Express and Fastify/Hono (via adapters) that sets critical HTTP security headers. It enables Content Security Policy (CSP), X-Frame-Options (clickjacking prevention), HSTS (HTTPS enforcement), and XSS protection headers with sensible defaults, hardening APIs against common web vulnerabilities.",
    pairsWellWith: ["express", "fastify", "hono", "betterAuth"],
    conflictsWith: ["noAuth", "cloudflare"]
  },

  // --- API PROTOCOL ---
  axios: {
    categoryLabel: "API Protocol",
    background: "Axios is the most-used HTTP client library for JavaScript. It provides a clean Promise-based API for making HTTP requests with automatic JSON serialization/deserialization, request/response interceptors, timeout handling, and request cancellation. Unlike fetch, Axios throws on non-2xx status codes and handles XSRF token headers automatically.",
    pairsWellWith: ["reactVite", "vueSpa", "hono", "fastify"],
    conflictsWith: []
  },

  // --- STATE MANAGEMENT / FORMS ---
  tanstackQuery: {
    categoryLabel: "State Management",
    background: "TanStack Query (formerly React Query) is the industry standard for server-state management in React and Vue. It handles data fetching, caching, background refetching, optimistic updates, pagination, and infinite scroll. It eliminates the need to manually manage loading/error states, replacing 70% of traditional global state management for data-fetching scenarios.",
    pairsWellWith: ["reactVite", "vueSpa", "nextjs", "hono", "fastify", "postgres"],
    conflictsWith: ["redux"]
  },
  reactHookForm: {
    categoryLabel: "Forms / Validation",
    background: "React Hook Form is the performant, flexible form library for React. It uses uncontrolled components and native HTML form APIs to minimize re-renders (only the changed field re-renders, not the entire form). It integrates with Zod via `@hookform/resolvers` for schema-based validation and supports TypeScript type inference from schemas.",
    pairsWellWith: ["reactVite", "nextjs", "zod", "typebox"],
    conflictsWith: []
  },
  zod: {
    categoryLabel: "Forms / Validation",
    background: "Zod is the TypeScript-first schema declaration and validation library. It enables you to define a schema once and derive both the TypeScript type AND runtime validation from it — eliminating duplicate type/validation definitions. Used by Vercel AI SDK (`generateObject`), tRPC routers, React Hook Form resolvers, and environment variable parsers.",
    pairsWellWith: ["reactHookForm", "trpc", "hono", "fastify", "vercelAi"],
    conflictsWith: []
  },
  typebox: {
    categoryLabel: "Forms / Validation",
    background: "TypeBox is a JSON Schema Type Builder for TypeScript. It generates both TypeScript static types AND valid JSON Schema objects from the same definition — making it the ideal choice for building OpenAPI specs, Fastify's schema validation system, and runtime validators that must be serializable (unlike Zod, TypeBox produces standard JSON Schema).",
    pairsWellWith: ["fastify", "hono", "reactHookForm"],
    conflictsWith: []
  },
  effectTs: {
    categoryLabel: "Forms / Validation",
    background: "Effect is a TypeScript functional programming library that brings type-safe error handling, dependency injection, concurrency, streams, and observability to TypeScript. It replaces try/catch with typed error channels, replaces Promise chaining with composable Effect pipelines, and provides a production-grade runtime for complex async workflows.",
    pairsWellWith: ["typescript", "hono", "fastify", "postgres"],
    conflictsWith: []
  },
  fuseJs: {
    categoryLabel: "Forms / Validation",
    background: "Fuse.js is a powerful, lightweight fuzzy search library for JavaScript with zero dependencies. It performs approximate string matching across arrays of objects, enabling instant client-side search with configurable scoring, field weighting, and threshold tuning. Perfect for implementing search-as-you-type in dashboards, command palettes, and documentation sites without a backend.",
    pairsWellWith: ["reactVite", "vueSpa", "nextjs", "zustand"],
    conflictsWith: []
  },

  // --- TOOLING / BUILD ---
  tsup: {
    categoryLabel: "Tooling / Build",
    background: "tsup is a zero-config TypeScript library bundler powered by esbuild. It compiles TypeScript to CJS, ESM, IIFE, and declaration files (`.d.ts`) with extreme speed (~100x faster than tsc). The standard choice for packaging TypeScript libraries, CLI tools, and SDK packages that need to be published to npm.",
    pairsWellWith: ["typescript", "effectTs", "hono", "fastify"],
    conflictsWith: []
  },
  nexusync: {
    categoryLabel: "Tooling / Build",
    background: "NexuSync.io is a real-time data synchronization platform that bridges server-side state to client applications. It handles conflict resolution, optimistic updates, offline-first capabilities, and multi-device sync — removing the complexity of building your own WebSocket or SSE sync layer from scratch.",
    pairsWellWith: ["reactVite", "vueSpa", "postgres", "socketIo"],
    conflictsWith: []
  }
};



Object.assign(EDUCATIONAL_DICTIONARY, {
  'Model Context Protocol (MCP)': { category: 'ai', desc: 'An open standard that enables AI models to securely connect to data sources and tools without hardcoded integrations.' },
  'Wasmtime (WASM Sandbox)': { category: 'ai', desc: 'A secure, fast WebAssembly runtime used to isolate and execute untrusted code generated by AI agents.' },
  'LangGraph': { category: 'ai', desc: 'A framework for building stateful, multi-actor applications with LLMs, modeling workflows as graphs.' },
  'Turso (Edge SQLite)': { category: 'db', desc: 'An edge-hosted SQLite-compatible database designed for global low latency and database-per-tenant architectures.' },
  'PowerSync / Local-First': { category: 'db', desc: 'A local-first architecture where the client UI reads from a local database (0ms latency) that syncs with a backend Postgres database in the background.' },
  'Valkey (Cache)': { category: 'caching', desc: 'An open-source (Linux Foundation) high-performance key/value store that serves as a drop-in, true OSS replacement for Redis.' },
  'HTMX': { category: 'frontend', desc: 'A library that allows access to modern browser features (AJAX, CSS Transitions, WebSockets) directly from HTML, reducing the need for heavy JavaScript frameworks.' },
  'Server-Sent Events (SSE)': { category: 'api', desc: 'A standard allowing a browser to receive automatic updates from a server via HTTP connection. Ideal for AI text streaming.' },
  'Passkeys (WebAuthn)': { category: 'auth', desc: 'A password replacement that utilizes device biometrics (FaceID, TouchID) to create cryptographically secure logins.' }
});
