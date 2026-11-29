/**
 * Studio V2 Data Constants
 * Configuration, models, slash commands, intent tags, and blueprint schemas.
 */

export const STUDIO_MODELS = [
  { id: 'claude-3-7-sonnet', name: 'Claude 3.7 Sonnet', provider: 'Anthropic', badge: 'Reasoning', tag: 'Fast / Deep' },
  { id: 'claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', provider: 'Anthropic', badge: 'Architecture', tag: 'High-Precision' },
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'OpenAI', badge: 'Omni', tag: 'Balanced' },
  { id: 'deepseek-r1', name: 'DeepSeek R1', provider: 'DeepSeek', badge: 'Distilled', tag: 'Algorithmic' },
  { id: 'llama-3.3-70b', name: 'Llama 3.3 70B', provider: 'Groq', badge: 'Instant', tag: 'Ultra-low Latency' },
];

export const SLASH_COMMANDS = [
  { command: '/scaffold', label: 'Full Scaffold', description: 'Generate complete directory structure, package specs and entrypoints', token: '--scaffold full' },
  { command: '/auth', label: 'Better-Auth Module', description: 'Add HMAC-SHA256 session token authentication with passkeys', token: '--auth better-auth-hmac' },
  { command: '/bento', label: 'Bento Grid System', description: 'Generate high-density Linear-style bento card components', token: '--ui bento-grid' },
  { command: '/database', label: 'SQLite / Prisma Schema', description: 'Synthesize relational data models with WAL mode config', token: '--db sqlite-wal-prisma' },
  { command: '/api', label: 'Hono REST Endpoints', description: 'Build typed RPC route controllers with validation', token: '--api hono-rest' },
  { command: '/test', label: 'Health Assertions', description: 'Generate self-healing e2e health checks and test harness', token: '--test vitest-health' },
];

export const INTENT_TAGS = [
  { id: 'bento', label: 'Bento Layout', color: '#FF4400' },
  { id: 'auth', label: 'Better-Auth', color: '#1C1B1B' },
  { id: 'saas', label: 'SaaS Multi-Tenant', color: '#34a853' },
  { id: 'sqlite', label: 'SQLite WAL', color: '#b45309' },
  { id: 'realtime', label: 'Realtime WS', color: '#FF4400' },
  { id: 'museum', label: 'Museum Modernist', color: '#444748' },
];

export const REFERENCE_SHELF_ITEMS = [
  {
    id: 'bento-grid',
    title: 'Bento Grid System',
    category: 'Layout',
    icon: 'layout-grid',
    description: 'High-density card grid with crisp museum-gray borders, subtle orange ambient glow, and micro-metrics.',
    token: 'with Museum Modernist bento grid cards, subtle 1px border (#eae7e7), ambient orange glow (rgba(255, 68, 0, 0.08)), and monospaced telemetry metrics',
  },
  {
    id: 'sticky-nav',
    title: 'Sticky Command Nav',
    category: 'Navigation',
    icon: 'navigation',
    description: 'Floating glassmorphic navigation bar with keyboard shortcut pills and breadcrumb trails.',
    token: 'with floating glassmorphic sticky topbar, keyboard command indicator (⌘K), and instant status pill',
  },
  {
    id: 'high-converting-cta',
    title: 'High-Converting CTA',
    category: 'Conversion',
    icon: 'zap',
    description: 'B2B Action Orange CTA button with tactile spring transitions, live ping ticker, and instant spin-up.',
    token: 'with high-converting B2B Action Orange (#FF4400) CTA button featuring subtle liquid glow, live uptime ticker, and instant execution trigger',
  },
  {
    id: 'modern-footer',
    title: 'Modern Telemetry Footer',
    category: 'Component',
    icon: 'terminal',
    description: 'Developer-first footer with live health status beacon, CLI copy blocks, and system stats.',
    token: 'with developer-first museum footer including live system ping status, one-click CLI install snippet, and schema stats',
  },
  {
    id: 'auth-gate',
    title: 'HMAC Auth Gate',
    category: 'Security',
    icon: 'shield-check',
    description: 'Multi-tenant signed session barrier with zero-friction guest bypass for preview sandboxes.',
    token: 'with multi-tenant HMAC-SHA256 cookie session guards, role gates, and guest sandbox preview bypass',
  },
];

export const PIPELINE_STEPS = [
  {
    key: 'planning',
    label: 'Architecture & Floorplan',
    description: 'Synthesizing entity schema, API contracts & floorplan topology',
    durationDefault: '120ms',
  },
  {
    key: 'scaffolding',
    label: 'Workspace Scaffolding',
    description: 'Generating file trees, package manifests & route handlers',
    durationDefault: '340ms',
  },
  {
    key: 'verifying',
    label: 'Syntax & Health Verifier',
    description: 'Validating AST node integrity, ephemeral port allocation & health 200',
    durationDefault: '210ms',
  },
  {
    key: 'running',
    label: 'Ephemeral Sandbox Boot',
    description: 'Live InstaBox instance listening and accepting incoming traffic',
    durationDefault: 'active',
  },
];

export const INITIAL_DEMO_BLUEPRINT = {
  id: 'bp-demo-preview',
  appName: '2-Person MS Project Tracker & Velocity Engine',
  floorplan: {
    nodes: [
      {
        id: 'node-client',
        type: 'frontend',
        label: 'Client Dashboard',
        tech: 'React 19 + Tailwind',
        port: 5173,
        role: 'Client interface & interactive canvas',
        endpoints: ['/', '/dashboard', '/analytics'],
        metadata: { theme: 'Museum Modernist', bundler: 'Vite 8' },
      },
      {
        id: 'node-gateway',
        type: 'backend',
        label: 'API Gateway',
        tech: 'Hono.js / Node.js',
        port: 3000,
        role: 'RESTful controller & middleware coordinator',
        endpoints: ['/api/v1/projects', '/api/v1/metrics', '/api/v1/auth'],
        metadata: { router: 'Hono OpenAPI', latency: '< 5ms' },
      },
      {
        id: 'node-auth',
        type: 'auth',
        label: 'Auth Security Engine',
        tech: 'Better-Auth HMAC',
        role: 'Multi-tenant session signing & RBAC gates',
        endpoints: ['/api/auth/sign-in', '/api/auth/verify', '/api/auth/session'],
        metadata: { cipher: 'HMAC-SHA256', cookies: 'Strict-Lax' },
      },
      {
        id: 'node-db',
        type: 'database',
        label: 'Relational Store',
        tech: 'SQLite WAL + Prisma',
        role: 'Persistent storage with isolated concurrency queue',
        endpoints: ['users', 'workspaces', 'audit_logs'],
        metadata: { journal: 'WAL', timeoutMs: 5000, pool: 8 },
      },
      {
        id: 'node-cache',
        type: 'cache',
        label: 'Write Queue / State',
        tech: 'In-Memory Concurrency Queue',
        role: 'Serialized write pipeline preventing SQLITE_BUSY',
        endpoints: ['queue.dispatch()', 'cache.get()'],
        metadata: { syncMode: 'Async FIFO', retries: 5 },
      },
    ],
    edges: [
      { id: 'e1', source: 'node-client', target: 'node-gateway', type: 'calls', label: 'HTTP / JSON', protocol: 'http' },
      { id: 'e2', source: 'node-gateway', target: 'node-auth', type: 'authenticates', label: 'Bearer HMAC', protocol: 'http' },
      { id: 'e3', source: 'node-gateway', target: 'node-db', type: 'queries', label: 'Prisma Client', protocol: 'sql' },
      { id: 'e4', source: 'node-gateway', target: 'node-cache', type: 'manages', label: 'Write Lock', protocol: 'memory' },
    ],
  },
  contract: {
    name: 'Mantra Agentic Prototype',
    slug: 'mantra-agentic-prototype',
    description: 'High-performance autonomous application workspace with isolated sandbox runner.',
    version: '2.0.0',
    framework: 'node-react',
    entities: [
      {
        name: 'Project',
        plural: 'projects',
        fields: [
          { name: 'id', type: 'string', required: true, unique: true },
          { name: 'name', type: 'string', required: true },
          { name: 'status', type: 'string', required: true, defaultVal: 'active' },
          { name: 'createdAt', type: 'datetime' },
        ],
      },
      {
        name: 'TelemetryEvent',
        plural: 'telemetry_events',
        fields: [
          { name: 'id', type: 'string', required: true },
          { name: 'latencyMs', type: 'number', required: true },
          { name: 'healthy', type: 'boolean', defaultVal: true },
          { name: 'payload', type: 'json' },
        ],
      },
    ],
    endpoints: [
      { method: 'GET', path: '/api/v1/projects', description: 'List active projects', authRequired: true },
      { method: 'POST', path: '/api/v1/projects', description: 'Create and scaffold project', authRequired: true },
      { method: 'GET', path: '/api/health', description: 'Liveness ping', authRequired: false },
    ],
    envVars: [
      { key: 'PORT', description: 'Port for HTTP server', defaultVal: '3000', required: true },
      { key: 'DATABASE_URL', description: 'SQLite DB URL', defaultVal: 'file:./dev.db', required: true },
    ],
  },
};
