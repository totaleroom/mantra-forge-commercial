import React, { useState } from 'react';
import {
  Sliders,
  ChevronDown,
  ChevronUp,
  Database,
  Shield,
  Layers,
  Laptop,
  Maximize2,
  Sparkles,
  HelpCircle,
  BookOpen,
  Cpu,
  Globe,
  Server,
  Palette,
  Check
} from 'lucide-react';
import TechKnowledgeModal from './TechKnowledgeModal';

export const COMPREHENSIVE_STACK_OPTIONS = {
  scales: [
    { id: 'proto', label: 'Solo / Prototype', desc: 'Single developer, zero infrastructure overhead', techKey: 'solo' },
    { id: 'team_mvp', label: 'Team MVP', desc: 'Multi-seat access, strict typing, CI/CD pipeline', techKey: 'team' },
    { id: 'scale_prod', label: 'Production Scale', desc: 'High availability, read-replicas, rate limiting', techKey: 'scale' },
    { id: 'enterprise', label: 'Enterprise HA', desc: 'SOC2 compliant, audit logs, disaster recovery', techKey: 'enterprise' }
  ],
  appTypes: [
    { id: 'saas', label: 'B2B SaaS', desc: 'Multi-tenant subscription portal, billing, roles', techKey: 'saas' },
    { id: 'marketplace', label: 'Marketplace', desc: 'Dual-sided buyer/seller, escrow, transaction flows', techKey: 'marketplace' },
    { id: 'ecommerce', label: 'E-Commerce', desc: 'Cart, catalog, checkout, order fulfillment', techKey: 'ecommerce' },
    { id: 'mobile_web', label: 'Mobile Native / PWA', desc: 'Touch ergonomics, offline cache, native wrappers', techKey: 'expo' },
    { id: 'agentic_tool', label: 'Agent Harness', desc: 'Autonomous execution loop, memory, tool orchestration', techKey: 'agent' },
    { id: 'web3_dapp', label: 'Web3 / DeFi', desc: 'Wallet connect, smart contract bindings, RPC nodes', techKey: 'solidity' }
  ],
  frontends: [
    { id: 'reactVite', label: 'React + Vite', desc: 'Sub-50ms HMR, zero SSR complexity, SPA standard', techKey: 'reactVite' },
    { id: 'nextjs', label: 'Next.js + TS', desc: 'React Server Components, SEO defaults, hybrid routing', techKey: 'nextjs' },
    { id: 'sveltekit', label: 'SvelteKit / Nuxt', desc: 'Compile-time reactivity, lightweight client bundle', techKey: 'sveltekit' },
    { id: 'expo', label: 'Expo Native', desc: 'iOS & Android native apps with web unified codebase', techKey: 'expo' },
    { id: 'go', label: 'Go (Gin / HTMX)', desc: 'Ultra-low RAM footprint, high-throughput static binary', techKey: 'go' },
    { id: 'python', label: 'FastAPI + Streamlit', desc: 'AI native prototyping, Python microservices', techKey: 'python' }
  ],
  apis: [
    { id: 'rest', label: 'REST (OpenAPI)', desc: 'Universal HTTP endpoints, CDN cacheable, mature tooling', techKey: 'rest' },
    { id: 'trpc', label: 'tRPC', desc: 'End-to-end type safety without schemas or build steps', techKey: 'trpc' },
    { id: 'graphql', label: 'GraphQL', desc: 'Declarative queries, client-driven payload shaping', techKey: 'graphql' },
    { id: 'websocket', label: 'WebSocket', desc: 'Bidirectional streaming, real-time collaboration', techKey: 'websocket' },
    { id: 'grpc', label: 'gRPC', desc: 'High-speed protobuf binary communication', techKey: 'grpc' }
  ],
  databases: [
    { id: 'sqlite', label: 'SQLite / LibSQL', desc: 'Zero latency local file database, Turso edge sync', techKey: 'sqlite' },
    { id: 'prisma', label: 'Prisma ORM', desc: 'Type-safe query builder, declarative migrations', techKey: 'prisma' },
    { id: 'drizzle', label: 'Drizzle ORM', desc: 'SQL-like syntax, zero overhead, edge lightweight', techKey: 'drizzle' },
    { id: 'postgres', label: 'Postgres + pgvector', desc: 'ACID relational backbone with native AI embeddings', techKey: 'postgres' },
    { id: 'supabase', label: 'Supabase BaaS', desc: 'Managed Postgres, realtime websocket, Row-Level Security', techKey: 'supabase' },
    { id: 'redis', label: 'Redis Cache', desc: 'Sub-millisecond key-value caching, Pub/Sub queuing', techKey: 'redis' },
    { id: 'qdrant', label: 'Qdrant Vector DB', desc: 'Dedicated vector search with payload filtering', techKey: 'qdrant' },
    { id: 'pinecone', label: 'Pinecone', desc: 'Cloud-managed serverless vector indexing', techKey: 'pinecone' },
    { id: 'mongodb', label: 'MongoDB', desc: 'Flexible JSON documents, rapid schema prototyping', techKey: 'mongodb' },
    { id: 'clickhouse', label: 'ClickHouse', desc: 'Columnar analytics for high-volume event logs', techKey: 'clickhouse' }
  ],
  authMethods: [
    { id: 'better_auth', label: 'Better-Auth (HMAC)', desc: 'Cryptographically signed session cookies, no DB hit', techKey: 'betterAuth' },
    { id: 'supabase_auth', label: 'Supabase Auth', desc: 'JWT-based auth with direct Postgres RLS policies', techKey: 'supabaseAuth' },
    { id: 'clerk', label: 'Clerk', desc: 'Drop-in user management, 2FA, enterprise SSO', techKey: 'clerk' },
    { id: 'next_auth', label: 'Auth.js (NextAuth)', desc: 'Open-source authentication for Next.js & beyond', techKey: 'nextAuth' },
    { id: 'jwt', label: 'Custom JWT', desc: 'Stateless Bearer token auth with refresh token rotation', techKey: 'jwt' }
  ],
  aiFrameworks: [
    { id: 'openai_sdk', label: 'OpenAI Direct SDK', desc: 'Official streaming completions, function calling', techKey: 'openai' },
    { id: 'vercel_ai', label: 'Vercel AI SDK', desc: 'Unified streaming primitives with React useChat hook', techKey: 'vercelAi' },
    { id: 'langchain', label: 'LangChain / Graph', desc: 'Stateful multi-actor agent workflows and cyclical DAGs', techKey: 'langchain' },
    { id: 'llamaindex', label: 'LlamaIndex', desc: 'Specialized document parsing and RAG pipeline indexing', techKey: 'llamaindex' },
    { id: 'autogen', label: 'AutoGen / CrewAI', desc: 'Multi-agent role-playing conversational systems', techKey: 'autogen' },
    { id: 'ollama', label: 'Local Ollama / vLLM', desc: 'Air-gapped offline inference on custom GPU/CPU', techKey: 'ollama' }
  ],
  styling: [
    { id: 'tailwind', label: 'Tailwind CSS v4', desc: 'Utility-first styling with modern Vite engine', techKey: 'tailwind' },
    { id: 'shadcn', label: 'Shadcn/UI', desc: 'Copy-paste accessible components built on Radix UI', techKey: 'shadcn' },
    { id: 'react_bits', label: 'React Bits', desc: 'Interactive micro-animations and glassmorphism', techKey: 'reactBits' },
    { id: 'motion', label: 'Framer Motion', desc: 'Declarative physics-based animations for React', techKey: 'motion' }
  ],
  targetIdes: [
    { id: 'universal', label: 'Universal Pack', desc: 'Dual Cursor (.cursorrules) + Claude Code (CLAUDE.md) + Agent IR' },
    { id: 'cursor', label: 'Cursor Rules', desc: 'Tailored .cursorrules & semantic context packs' },
    { id: 'claude', label: 'Claude Code', desc: 'CLAUDE.md directive files & project maps' },
    { id: 'windsurf', label: 'Windsurf', desc: 'Rules & system prompts for Windsurf Cascade' }
  ]
};

// Backward-compatible alias
export const STACK_OPTIONS = COMPREHENSIVE_STACK_OPTIONS;

export default function StackParameterDrawer({
  selectedScale = 'proto',
  onSelectScale,
  selectedAppType = 'saas',
  onSelectAppType,
  selectedFrontend = 'reactVite',
  onSelectFrontend,
  selectedApi = 'rest',
  onSelectApi,
  selectedDatabases = ['sqlite', 'prisma'],
  onToggleDatabase,
  selectedAuth = 'better_auth',
  onSelectAuth,
  selectedAi = 'openai_sdk',
  onSelectAi,
  selectedStyling = 'tailwind',
  onSelectStyling,
  selectedIde = 'universal',
  onSelectIde,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [knowledgeModalOpen, setKnowledgeModalOpen] = useState(false);
  const [inspectedTechKey, setInspectedTechKey] = useState(null);

  const openTechDoc = (techKey, e) => {
    if (e) e.stopPropagation();
    setInspectedTechKey(techKey || 'reactVite');
    setKnowledgeModalOpen(true);
  };

  const handleApplyTechFromModal = (techKey, categoryKey) => {
    // Map applied tech into the relevant state callback
    if (categoryKey === 'frontend' && onSelectFrontend) onSelectFrontend(techKey);
    else if (categoryKey === 'api' && onSelectApi) onSelectApi(techKey);
    else if (categoryKey === 'auth' && onSelectAuth) onSelectAuth(techKey);
    else if (categoryKey === 'ai' && onSelectAi) onSelectAi(techKey);
    else if (categoryKey === 'db' && onToggleDatabase) onToggleDatabase(techKey);
    else if (categoryKey === 'scale' && onSelectScale) onSelectScale(techKey);
  };

  return (
    <>
      <div className="border border-museum-gray rounded-xl bg-surface-container-lowest overflow-hidden shadow-2xs min-w-0">
        {/* Header / Toggle Button */}
        <div className="w-full px-3.5 py-2.5 flex items-center justify-between bg-surface-container/30 hover:bg-surface-container/60 transition-colors text-xs font-body-md text-on-background">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="flex-1 flex items-center gap-2 text-left min-w-0 cursor-pointer mr-2"
          >
            <Sliders className="w-3.5 h-3.5 text-primary shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-xs truncate">
                Stack
              </span>
              <span className="text-[11px] text-secondary truncate">
                {COMPREHENSIVE_STACK_OPTIONS.appTypes.find(a => a.id === selectedAppType)?.label || 'B2B SaaS'} • {COMPREHENSIVE_STACK_OPTIONS.frontends.find(f => f.id === selectedFrontend)?.label || 'React'}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => openTechDoc('reactVite', e)}
              className="px-2 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
              title="Panduan Stack"
            >
              <BookOpen className="w-3 h-3" />
              <span className="hidden sm:inline">Docs</span>
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? 'Tutup parameter stack' : 'Buka parameter stack'}
              className="p-1 rounded text-secondary hover:text-on-background cursor-pointer"
            >
              {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Expanded Drawer with Scroll Containment */}
        {isOpen && (
          <div className="p-3.5 space-y-4 border-t border-museum-gray/60 text-xs font-body-md max-h-[420px] overflow-y-auto overflow-x-hidden product-scroll">

            {/* 1. SCALE TARGET */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Maximize2 className="w-3 h-3 text-primary" />
                  Target Scale
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.scales.find(s => s.id === selectedScale)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.scales.map((s) => (
                  <div key={s.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectScale && onSelectScale(s.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedScale === s.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={s.desc}
                    >
                      {s.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(s.techKey || 'proto', e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedScale === s.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Pelajari panduan scale ini"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. APPLICATION TYPE */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3 h-3 text-primary" />
                  Application Type
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.appTypes.find(a => a.id === selectedAppType)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.appTypes.map((a) => (
                  <div key={a.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectAppType && onSelectAppType(a.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedAppType === a.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={a.desc}
                    >
                      {a.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(a.techKey || 'saas', e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedAppType === a.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Pelajari arsitektur tipe aplikasi ini"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. FRONTEND & CLIENT FRAMEWORK */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Globe className="w-3 h-3 text-primary" />
                  Frontend & Mobile
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.frontends.find(f => f.id === selectedFrontend)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.frontends.map((f) => (
                  <div key={f.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectFrontend && onSelectFrontend(f.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedFrontend === f.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={f.desc}
                    >
                      {f.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(f.techKey || f.id, e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedFrontend === f.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Baca review, benchmark & cost"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. API & PROTOCOLS */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Server className="w-3 h-3 text-primary" />
                  API Protocol
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.apis.find(a => a.id === selectedApi)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.apis.map((a) => (
                  <div key={a.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectApi && onSelectApi(a.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedApi === a.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={a.desc}
                    >
                      {a.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(a.techKey || a.id, e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedApi === a.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Baca review, benchmark & cost"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 5. DATABASE, ORM & VECTORS */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Database className="w-3 h-3 text-primary" />
                  Data, ORM & Vectors
                </span>
                <span className="text-[10px] text-secondary">Multiple OK</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.databases.map((d) => {
                  const isSelected = selectedDatabases.includes(d.id);
                  return (
                    <div key={d.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => onToggleDatabase && onToggleDatabase(d.id)}
                        className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                            : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                        }`}
                        title={d.desc}
                      >
                        {d.label}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => openTechDoc(d.techKey || d.id, e)}
                        className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-primary/20 text-primary border-primary'
                            : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                        }`}
                        title="Pelajari database & benchmark"
                      >
                        ℹ
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 6. AUTHENTICATION */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3 h-3 text-primary" />
                  Authentication
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.authMethods.find(m => m.id === selectedAuth)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.authMethods.map((m) => (
                  <div key={m.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectAuth && onSelectAuth(m.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedAuth === m.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={m.desc}
                    >
                      {m.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(m.techKey || m.id, e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedAuth === m.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Pelajari arsitektur autentikasi"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 7. AI & REASONING FRAMEWORK */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-3 h-3 text-primary" />
                  AI & Agent Framework
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.aiFrameworks.find(a => a.id === selectedAi)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.aiFrameworks.map((a) => (
                  <div key={a.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectAi && onSelectAi(a.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedAi === a.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={a.desc}
                    >
                      {a.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(a.techKey || a.id, e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedAi === a.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Pelajari framework AI ini"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 8. UI & ANIMATION */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Palette className="w-3 h-3 text-primary" />
                  UI Library & Animation
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.styling.find(s => s.id === selectedStyling)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.styling.map((s) => (
                  <div key={s.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectStyling && onSelectStyling(s.id)}
                      className={`px-2.5 py-1 rounded-l-lg text-xs transition-all cursor-pointer border ${
                        selectedStyling === s.id
                          ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                          : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                      }`}
                      title={s.desc}
                    >
                      {s.label}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => openTechDoc(s.techKey || s.id, e)}
                      className={`px-1.5 py-1 rounded-r-lg border-y border-r text-[10px] transition-colors cursor-pointer ${
                        selectedStyling === s.id
                          ? 'bg-primary/20 text-primary border-primary'
                          : 'bg-surface-container-low text-secondary border-museum-gray hover:text-primary'
                      }`}
                      title="Pelajari UI library ini"
                    >
                      ℹ
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 9. TARGET IDE */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-secondary">
                <span className="font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5">
                  <Laptop className="w-3 h-3 text-primary" />
                  Target IDE Format
                </span>
                <span className="text-[10px] text-primary truncate max-w-[150px]">
                  {COMPREHENSIVE_STACK_OPTIONS.targetIdes.find(i => i.id === selectedIde)?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {COMPREHENSIVE_STACK_OPTIONS.targetIdes.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => onSelectIde && onSelectIde(i.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer border ${
                      selectedIde === i.id
                        ? 'bg-primary/10 text-primary border-primary font-bold shadow-2xs'
                        : 'bg-surface-container-lowest text-secondary border-museum-gray hover:text-on-background'
                    }`}
                    title={i.desc}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tech Knowledge Library Modal */}
      <TechKnowledgeModal
        isOpen={knowledgeModalOpen}
        onClose={() => setKnowledgeModalOpen(false)}
        selectedTechKey={inspectedTechKey}
        onSelectTech={handleApplyTechFromModal}
      />
    </>
  );
}
