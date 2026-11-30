/**
 * Deterministic Prompt Intent Analyzer for Mantra Forge Studio V3.
 * Parses short ideas AND massive multi-section product specifications into structured
 * domain entities, API contracts, Socratic decisions, design tokens, and phased build plans.
 * Pure JS (zero DOM/React dependencies) for fast unit testing.
 */

const PRESET_PROJECT_NAMES = new Set([
  'KarsaFlow CRM',
  'LokaCraft Store',
  'NalarDocs Copilot',
]);

export function isPresetProjectName(name = '') {
  return PRESET_PROJECT_NAMES.has(String(name || '').trim());
}

/**
 * Derive a clean, readable product name from short prompts or markdown PRDs.
 * Example: "# BUILD A PREMIUM PROJECT MANAGEMENT & TRACKING APPLICATION"
 * -> "Project Management & Tracking"
 */
export function deriveSmartProjectName(ideaText = '') {
  const raw = String(ideaText || '').trim();
  if (!raw) return 'Mantra Project';

  // Prefer the first non-empty markdown heading or first line
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const firstHeading = lines.find((l) => /^#{1,3}\s+/.test(l)) || lines[0] || raw;

  let cleaned = firstHeading
    .replace(/^#{1,6}\s*/, '')
    .replace(/[*_`~]/g, '')
    .replace(
      /^(build|create|develop|design|make|bangun|buat|buatkan|rancang)\s+(a|an|the|sebuah|aplikasi|sistem|platform)?\s*/i,
      ''
    )
    .replace(/^(premium|modern|production[- ]ready|complete|full[- ]stack|scalable)\s+/i, '')
    .replace(/\s+(application|app|system|platform|software|tool|suite|solution)$/i, '')
    .trim();

  if (!cleaned || cleaned.length < 3) {
    cleaned = raw
      .replace(/[^a-zA-Z0-9\s&-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 4)
      .join(' ');
  }

  const words = cleaned.split(/\s+/).slice(0, 5);
  if (words.length === 0) return 'Mantra App';

  return words
    .map((w) => {
      if (w === '&' || w === '-' || w === '/') return w;
      if (/^(AI|CRM|ERP|LMS|POS|HRIS|SaaS|B2B|B2C|iOS|API|MCP)$/i.test(w)) {
        return w.toUpperCase() === 'IOS' ? 'iOS' : w.toUpperCase() === 'SAAS' ? 'SaaS' : w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

/**
 * Extract markdown headings (`## ...` / `### ...`) from long structured prompts.
 */
export function extractPromptSections(ideaText = '') {
  const lines = String(ideaText || '').split(/\r?\n/);
  const sections = [];
  for (const line of lines) {
    const m = line.trim().match(/^#{1,3}\s+(.+)$/);
    if (m && m[1]) {
      const title = m[1].replace(/[*_`]/g, '').trim();
      if (title.length >= 3 && title.length <= 90) {
        sections.push(title);
      }
    }
  }
  return sections.slice(0, 20);
}

/**
 * Detect product domain, platform requirements, and capability signals using strict word boundaries.
 */
export function analyzePromptIntent(ideaText = '') {
  const raw = String(ideaText || '').trim();
  const low = raw.toLowerCase();
  const wordCount = raw ? raw.split(/\s+/).length : 0;
  const sections = extractPromptSections(raw);

  const signals = {
    isCrossPlatformMobile:
      (/\bandroid\b/.test(low) && /\bios\b/.test(low)) ||
      /\bmobile application\b|\blive activities\b|\bdynamic island\b|\bflutter\b|\breact native\b/.test(low),
    hasGantt: /\bgantt\b|\bcritical path\b|\bbaseline\b/.test(low),
    hasDependencies: /\bpredecessor\b|\bsuccessor\b|\bdependency\b|\bdependencies\b|\bfinish to start\b/.test(low),
    hasFileImport: /\b\.mpp\b|\bmicrosoft project\b|\b\.xlsx\b|\bimport project\b|\bcsv\b/.test(low),
    hasCalendar: /\bcalendar\b|\bnotion calendar\b|\bagenda view\b/.test(low),
    hasKanban: /\bkanban\b|\bproject board\b|\basana\b|\bmonday\.com\b/.test(low),
    hasTimeTracking: /\btime[- ]tracking\b|\bcountdown\b|\bstart timer\b|\bactive timer\b/.test(low),
    hasLiveNotifications: /\blive activities\b|\bdynamic island\b|\blive updates\b|\bongoing notifications\b/.test(low),
    hasOfflineSync: /\boffline\b|\bsynchroniz|\bportable backup\b|\bbackup and restore\b/.test(low),
    hasDesignSystem:
      /\bdesign system\b|\bmeta astryx\b|\bhalftone\b|\bascii\b|\bmonochrom|\banti-ai-slop\b|\bwhite theme\b/.test(low),
    mentionsAstryx: /\bastryx\b/.test(low),
    mentionsHalftone: /\bhalftone\b/.test(low),
    mentionsAscii: /\bascii\b/.test(low),
  };

  // Weighted domain classification with strict word boundaries (avoids matching "ai" inside "daily"/"details")
  const scores = {
    'project-management':
      (signals.hasGantt ? 4 : 0) +
      (signals.hasDependencies ? 3 : 0) +
      (signals.hasFileImport ? 2 : 0) +
      (signals.hasKanban ? 2 : 0) +
      (signals.hasTimeTracking ? 2 : 0) +
      (/\bproject management\b|\bproject tracking\b|\bsubtask\b|\bmilestone\b/.test(low) ? 4 : 0),
    ecommerce:
      (/\b(e-commerce|ecommerce|storefront|toko online|keranjang|shopping cart|checkout|katalog produk|inventory|sku)\b/.test(low)
        ? 5
        : 0) + (/\b(order|pesanan|pengiriman|fulfillment|produk bervarian)\b/.test(low) ? 2 : 0),
    'ai-copilot':
      (/\b(copilot|rag|llm|vector database|semantic search|knowledge base|knowledge copilot|ai assistant|sitasi dokumen|byok)\b/.test(
        low
      )
        ? 5
        : 0),
    fintech:
      (/\b(fintech|ledger|accounting|akuntansi|pembukuan|invoice|faktur|payroll|wallet|dompet digital|expense tracker)\b/.test(
        low
      )
        ? 5
        : 0),
    booking:
      (/\b(booking|appointment|reservasi|klinik|clinic|patient|pasien|dokter|salon|antrean)\b/.test(low) ? 5 : 0),
    crm:
      (/\b(crm|sales pipeline|b2b sales|lead management|deal stage|sales rep|prospek)\b/.test(low) ? 5 : 0),
  };

  let domain = 'custom';
  let topScore = 0;
  for (const [key, score] of Object.entries(scores)) {
    if (score > topScore) {
      topScore = score;
      domain = key;
    }
  }

  return {
    domain,
    wordCount,
    charCount: raw.length,
    sections,
    signals,
    derivedName: deriveSmartProjectName(raw),
  };
}

/**
 * Build rich domain-specific blueprint (archetype, entities, endpoints, socratic Q&A, metrics, tasks)
 * for any analyzed custom prompt.
 */
export function buildDomainBlueprint(analysis, stack) {
  const { domain, signals, derivedName } = analysis;

  if (domain === 'project-management') {
    const archetype = signals.isCrossPlatformMobile
      ? 'Cross-Platform Project Management & Scheduling Suite (Android, iOS, Desktop)'
      : 'Project Management, Gantt & Dependency Workspace';

    const entities = [
      {
        name: 'Workspace',
        plural: 'workspaces',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'name', type: 'String' },
          { name: 'singleTimerOnly', type: 'Boolean @default(true)' },
          { name: 'rollupMode', type: 'String @default("duration_weighted")' },
          { name: 'createdAt', type: 'DateTime @default(now())' },
        ],
      },
      {
        name: 'Project',
        plural: 'projects',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'name', type: 'String' },
          { name: 'status', type: 'String @default("on_track")' },
          { name: 'priority', type: 'String @default("medium")' },
          { name: 'startDate', type: 'DateTime' },
          { name: 'targetEndDate', type: 'DateTime' },
          { name: 'completionPct', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'Phase',
        plural: 'phases',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'projectId', type: 'String' },
          { name: 'title', type: 'String' },
          { name: 'sortOrder', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'Task',
        plural: 'tasks',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'projectId', type: 'String' },
          { name: 'phaseId', type: 'String?' },
          { name: 'parentTaskId', type: 'String?' },
          { name: 'title', type: 'String' },
          { name: 'status', type: 'String @default("todo")' },
          { name: 'priority', type: 'String @default("medium")' },
          { name: 'isMilestone', type: 'Boolean @default(false)' },
          { name: 'startDate', type: 'DateTime?' },
          { name: 'endDate', type: 'DateTime?' },
          { name: 'baselineEndDate', type: 'DateTime?' },
          { name: 'durationMins', type: 'Int @default(480)' },
          { name: 'completionPct', type: 'Int @default(0)' },
          { name: 'estimatedMins', type: 'Int @default(0)' },
          { name: 'actualMins', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'TaskDependency',
        plural: 'taskDependencies',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'projectId', type: 'String' },
          { name: 'predecessorId', type: 'String' },
          { name: 'successorId', type: 'String' },
          { name: 'relationType', type: 'String @default("FS")' },
          { name: 'lagMinutes', type: 'Int @default(0)' },
        ],
      },
      {
        name: 'TimeEntry',
        plural: 'timeEntries',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'taskId', type: 'String' },
          { name: 'userId', type: 'String' },
          { name: 'startedAt', type: 'DateTime' },
          { name: 'endedAt', type: 'DateTime?' },
          { name: 'durationSec', type: 'Int @default(0)' },
          { name: 'isManual', type: 'Boolean @default(false)' },
        ],
      },
      {
        name: 'ImportJob',
        plural: 'importJobs',
        fields: [
          { name: 'id', type: 'String @id @default(cuid())' },
          { name: 'workspaceId', type: 'String' },
          { name: 'sourceFormat', type: 'String' },
          { name: 'fileName', type: 'String' },
          { name: 'status', type: 'String @default("preview")' },
          { name: 'warningsJson', type: 'String @default("[]")' },
          { name: 'mappingJson', type: 'String @default("{}")' },
        ],
      },
    ];

    const endpoints = [
      { method: 'GET', path: '/api/overview/command-center', description: 'Aggregate active projects, overdue alerts, milestones, and blocked tasks' },
      { method: 'GET', path: '/api/projects', description: 'List workspace projects with health status and rolled-up completion' },
      { method: 'POST', path: '/api/projects', description: 'Create project with phases, owners, and baseline dates' },
      { method: 'GET', path: '/api/projects/:id/gantt', description: 'Return hierarchical WBS, dependency edges, baseline delta, and critical path' },
      { method: 'PATCH', path: '/api/tasks/:id/schedule', description: 'Reschedule task dates/duration and compute predecessor-successor cascade' },
      { method: 'POST', path: '/api/dependencies', description: 'Add FS/SS/FF/SF link with cycle detection and plain-language validation' },
      { method: 'GET', path: '/api/calendar/events', description: 'Multi-project calendar feed (Day/Week/Month/Agenda) with milestones & deadlines' },
      { method: 'POST', path: '/api/imports/preview', description: 'Parse .mpp/.xml/.xlsx/.csv into preview graph with field mapping & warnings' },
      { method: 'POST', path: '/api/imports/:jobId/commit', description: 'Commit validated import preview into editable project atomically' },
      { method: 'POST', path: '/api/timers/start', description: 'Start single-active work timer and emit native Live Activity / Android update payload' },
      { method: 'GET', path: '/api/projects/:id/backup', description: 'Export complete portable JSON/ZIP bundle (tasks, dependencies, timers, attachments)' },
    ];

    const socraticQuestions = [
      {
        id: 'q1',
        question: 'Bagaimana metode perhitungan progres otomatis dari subtask ke parent activity dan proyek?',
        defaultAnswer: 'Duration-weighted roll-up sebagai default yang transparan, dengan opsi switch ke rata-rata subtask atau manual override per proyek.',
      },
      {
        id: 'q2',
        question: 'Saat jadwal task predecessor bergeser, apakah task dependen otomatis digeser atau menampilkan preview dampak dulu?',
        defaultAnswer: 'Hitung dampak critical path secara real-time, tampilkan highlight task terdampak & opsi auto-cascade untuk relasi FS/SS/FF/SF dengan proteksi circular dependency.',
      },
      {
        id: 'q3',
        question: 'Bagaimana strategi import Microsoft Project (.mpp / .xml) dan Excel agar tidak ada data jadwal yang hilang diam-diam?',
        defaultAnswer: 'Gunakan pipeline 2-tahap (Preview & Field Mapping -> Commit Atomik), dukungan native XML/XLSX/CSV + worker terverifikasi untuk .mpp dengan laporan fitur tak didukung yang transparan.',
      },
      {
        id: 'q4',
        question: 'Bagaimana perilaku Timer dan Floating Progress di iOS (Dynamic Island) & Android (Live Updates)?',
        defaultAnswer: 'Batasi 1 timer aktif per pengguna secara default (bisa diubah di workspace), sinkronkan ke server/offline queue, dan kirim payload native ke ActivityKit (iOS) serta Ongoing Notification (Android).',
      },
    ];

    const metrics = [
      { label: 'Active Projects', value: '6' },
      { label: 'On Track', value: '84%' },
      { label: 'Critical Path Tasks', value: '4' },
      { label: 'Tracked Today', value: '5h 20m' },
    ];

    const tasks = [
      {
        id: 't1',
        phase: 'Phase 1 · Architecture & Data Model',
        title: `Inisialisasi ${derivedName} (${stack.frontend} + ${stack.backend}) dan skema WBS hierarkis 5-level`,
        done: true,
      },
      {
        id: 't2',
        phase: 'Phase 2 · Astryx-Inspired Design System',
        title: 'Bangun token warna monokrom putih (maks 4 warna), aksen tunggal, halftone empty-states, dan ASCII reveal skeletons',
        done: false,
      },
      {
        id: 't3',
        phase: 'Phase 3 · Core Scheduling & Predecessor Engine',
        title: 'Implementasi engine dependensi FS/SS/FF/SF + lead/lag, deteksi circular loop, Critical Path, dan Gantt interaktif',
        done: false,
      },
      {
        id: 't4',
        phase: 'Phase 3 · Views & MS Project Import',
        title: 'Sinkronkan Command Center, List, Kanban, Notion-style Calendar, dan pipeline import preview (.mpp/.xml/.xlsx/.csv)',
        done: false,
      },
      {
        id: 't5',
        phase: 'Phase 4 · Time Tracking, Native Live Progress & Backup',
        title: 'Pasang persistent timer/countdown, iOS Live Activities (ActivityKit), Android Live Updates, dan export backup portabel',
        done: false,
      },
      {
        id: 't6',
        phase: 'Phase 5-6 · Device QA & Release Packaging',
        title: 'Uji akurasi import/dependensi/offline di perangkat Android & iOS mid-range serta siapkan build rilis & panduan signing',
        done: false,
      },
    ];

    return {
      archetype,
      oneLiner: `${derivedName} — ruang kerja manajemen & pelacakan proyek lintas perangkat (Command Center, Gantt Critical Path, Dependensi FS/SS/FF/SF, Import .mpp/.xml/.xlsx, Kalender, & Time Tracking).`,
      entities,
      endpoints,
      socraticQuestions,
      metrics,
      tasks,
    };
  }

  if (domain === 'fintech') {
    return {
      archetype: 'Financial Ledger & Billing Platform',
      oneLiner: `${derivedName} — sistem pembukuan, faktur, dan pelacakan arus kas berbasis ${stack.frontend} + ${stack.backend}.`,
      entities: [
        {
          name: 'Workspace',
          plural: 'workspaces',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'name', type: 'String' },
            { name: 'currency', type: 'String @default("IDR")' },
          ],
        },
        {
          name: 'Account',
          plural: 'accounts',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'workspaceId', type: 'String' },
            { name: 'name', type: 'String' },
            { name: 'type', type: 'String' },
            { name: 'balanceCents', type: 'Int @default(0)' },
          ],
        },
        {
          name: 'LedgerEntry',
          plural: 'ledgerEntries',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'workspaceId', type: 'String' },
            { name: 'accountId', type: 'String' },
            { name: 'direction', type: 'String' },
            { name: 'amountCents', type: 'Int' },
            { name: 'occurredAt', type: 'DateTime @default(now())' },
          ],
        },
        {
          name: 'Invoice',
          plural: 'invoices',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'workspaceId', type: 'String' },
            { name: 'invoiceNumber', type: 'String @unique' },
            { name: 'status', type: 'String @default("draft")' },
            { name: 'totalCents', type: 'Int' },
          ],
        },
      ],
      endpoints: [
        { method: 'GET', path: '/api/accounts', description: 'List workspace ledger accounts and balances' },
        { method: 'POST', path: '/api/ledger/entries', description: 'Record atomic double-entry transaction' },
        { method: 'POST', path: '/api/invoices', description: 'Issue customer invoice with tax breakdown' },
        { method: 'GET', path: '/api/reports/cashflow', description: 'Generate monthly cashflow summary' },
      ],
      socraticQuestions: [
        {
          id: 'q1',
          question: 'Apakah seluruh pencatatan nominal disimpan dalam satuan terkecil (integer cents/rupiah) agar bebas galat floating-point?',
          defaultAnswer: 'Ya, semua nominal wajib disimpan sebagai integer dan transaksi jurnal memakai transaksi database atomik.',
        },
        {
          id: 'q2',
          question: 'Apakah mutasi jurnal bersifat immutable (append-only) dengan reversal entry untuk koreksi?',
          defaultAnswer: 'Ya, entri yang sudah terposting tidak dihapus melainkan dikoreksi dengan jurnal pembalik demi audit trail.',
        },
        {
          id: 'q3',
          question: 'Format ekspor laporan apa yang dibutuhkan tim keuangan?',
          defaultAnswer: 'Ekspor CSV/XLSX terstruktur dan PDF invoice resmi per workspace.',
        },
      ],
      metrics: [
        { label: 'Net Cashflow', value: 'Rp 312Jt' },
        { label: 'Unpaid Invoices', value: '9' },
        { label: 'Reconciled', value: '99,2%' },
      ],
      tasks: null,
    };
  }

  if (domain === 'booking') {
    return {
      archetype: 'Scheduling & Reservation Platform',
      oneLiner: `${derivedName} — sistem penjadwalan, reservasi slot, dan pengingat otomatis berbasis ${stack.frontend} + ${stack.backend}.`,
      entities: [
        {
          name: 'Workspace',
          plural: 'workspaces',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'name', type: 'String' },
            { name: 'timezone', type: 'String @default("Asia/Jakarta")' },
          ],
        },
        {
          name: 'Service',
          plural: 'services',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'workspaceId', type: 'String' },
            { name: 'name', type: 'String' },
            { name: 'durationMins', type: 'Int' },
            { name: 'priceCents', type: 'Int @default(0)' },
          ],
        },
        {
          name: 'Booking',
          plural: 'bookings',
          fields: [
            { name: 'id', type: 'String @id @default(cuid())' },
            { name: 'workspaceId', type: 'String' },
            { name: 'serviceId', type: 'String' },
            { name: 'customerName', type: 'String' },
            { name: 'startAt', type: 'DateTime' },
            { name: 'status', type: 'String @default("confirmed")' },
          ],
        },
      ],
      endpoints: [
        { method: 'GET', path: '/api/availability', description: 'Compute open booking slots respecting timezone & buffers' },
        { method: 'POST', path: '/api/bookings', description: 'Reserve slot atomically with double-booking guard' },
        { method: 'PATCH', path: '/api/bookings/:id/reschedule', description: 'Move booking and dispatch customer reminder' },
        { method: 'GET', path: '/api/services', description: 'List bookable services and durations' },
      ],
      socraticQuestions: [
        {
          id: 'q1',
          question: 'Bagaimana mencegah double-booking saat dua pelanggan memilih slot jam yang sama?',
          defaultAnswer: 'Gunakan unique constraint / transaksi database atomik pada kombinasi resourceId + startAt.',
        },
        {
          id: 'q2',
          question: 'Apakah diperlukan batas waktu pembatalan atau penjadwalan ulang?',
          defaultAnswer: 'Ya, reschedule bebas hingga H-6 jam sebelum jadwal dan notifikasi otomatis via email.',
        },
        {
          id: 'q3',
          question: 'Apakah pelanggan perlu akun untuk membuat reservasi?',
          defaultAnswer: 'Tidak wajib; pelanggan cukup mengisi nama, email/WhatsApp, lalu menerima kode booking unik.',
        },
      ],
      metrics: [
        { label: 'Jadwal Hari Ini', value: '18' },
        { label: 'Tingkat Kehadiran', value: '94%' },
        { label: 'Slot Tersedia', value: '11' },
      ],
      tasks: null,
    };
  }

  return null;
}

/**
 * Generate a dedicated DESIGN_SYSTEM.md when the prompt defines visual design direction.
 */
export function buildDesignSystemMarkdown({ projectName, analysis }) {
  const { signals } = analysis;
  return `# DESIGN_SYSTEM.md — ${projectName}

## 1. Visual Philosophy & Anti-AI-Slop Rules
${signals.mentionsAstryx ? '- **Primary Reference**: Meta Astryx visual discipline (calm, editorial, monochromatic clarity) adapted into an original product identity.' : '- **Visual Direction**: Editorial, monochromatic, high-craft productivity interface.'}
- **Strict Anti-Slop Standard**:
  - Zero random gradient backgrounds, glassmorphism gimmicks, rainbow dashboards, or meaningless vanity charts.
  - Every card, divider, icon, and interaction must serve a concrete user decision.
  - Progressive disclosure: show essential context first, reveal advanced scheduling/settings on demand.

## 2. Controlled Color Palette (Max 4 Core Tokens)
| Token | Role | Value |
| --- | --- | --- |
| \`--surface-primary\` | Main canvas (Warm White) | \`#FCF9F8\` / \`#FFFFFF\` |
| \`--ink-primary\` | Primary headings & high-contrast text | \`#1C1B1B\` |
| \`--ink-muted\` | Secondary metadata, borders & hairlines | \`#6B6969\` / \`#EAE7E7\` |
| \`--accent-primary\` | Restrained single accent (primary CTA & active state) | \`#FF4400\` (or workspace single accent) |

- Use opacity & tonal shifts rather than introducing extra colors.
- Status indicators (On Track, At Risk, Delayed, Blocked) remain restrained, accessible (WCAG AA), and paired with clear text labels.

## 3. Typography & Density
- **Primary UI Font**: Single clean geometric/humanist sans-serif across headings, body, and controls.
- **Monospace Accent**: Used strictly for timers, countdowns, durations, critical-path lag, and technical metadata (\`font-variant-numeric: tabular-nums\`).
- **Spacing**: Deliberate whitespace, consistent 4/8px grid rhythm, safe-area padding on mobile iOS/Android.

## 4. Signature Visual Language
${signals.mentionsHalftone ? '- **Halftone Accents**: Subtle dot-matrix halftone patterns reserved intentionally for empty states, project covers, and section transitions — never noisy background wallpaper.' : '- **Surface Texture**: Clean hairline borders and quiet tonal elevation.'}
${signals.mentionsAscii ? '- **ASCII Motion & Skeletons**: Subtle character-based reveal animations, geometric ASCII progress indicators, and layout-matched loading skeletons that prevent CLS (respecting `prefers-reduced-motion`).' : '- **Motion**: Fast, calm transitions (<200ms) respecting `prefers-reduced-motion`.'}
`;
}

/**
 * Generate a structured BUILD_ORDER.md for complex multi-phase prompts.
 */
export function buildExecutionPlanMarkdown({ projectName, stack, tasks, analysis }) {
  const phaseLines = (tasks || [])
    .map((t, idx) => `${idx + 1}. **[${t.phase}]** ${t.title}`)
    .join('\n');

  const sectionSummary = analysis.sections.length
    ? `\n## Detected Specification Sections (${analysis.sections.length})\n${analysis.sections.map((s) => `- ${s}`).join('\n')}\n`
    : '';

  return `# BUILD_ORDER.md — ${projectName}

## Target Stack
- **Frontend / Clients**: ${stack.frontend}
- **Backend API**: ${stack.backend}
- **Database**: ${stack.database}
- **Auth**: ${stack.auth}
- **Deployment**: ${stack.deploy}

## Phased Delivery Roadmap
${phaseLines}
${sectionSummary}
## Quality & Verification Gates
- Verify scheduling math, predecessor cycle rejection, and roll-up calculations with automated unit tests before UI polish.
- Benchmark list/Gantt scroll smoothness and offline sync on representative mid-range Android & iOS devices.
- Never claim \`.mpp\` import compatibility without verifying against real Microsoft Project fixtures; report unsupported fields transparently in the import preview.
- Keep data portable via full JSON/ZIP project backup and restore.
`;
}
