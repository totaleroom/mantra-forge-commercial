import { PROVIDERS } from './configConstants.js';

export const PROVIDER_COUNT = PROVIDERS.length;

export const LANDING_PROVIDERS = PROVIDERS.map((p) => ({
  name: p.name,
  icon: p.icon,
  color: p.color,
  note: p.keyHint || '',
}));

/** Landing page copy — EN + ID (2026 Golden Stack & Instant Demo + BYOK). */
export const LANDING_COPY = {
  en: {
    nav: {
      howItWorks: 'How it works',
      pricing: 'Pricing',
      providers: 'Providers',
      signIn: 'Sign in',
      startFree: 'Try Demo →',
    },
    hero: {
      h1a: 'Stop explaining your project to AI.',
      h1b: 'Every. Single. Session.',
      h1accent: 'MANTRA remembers. You ship.',
      sub: 'One description. Mantra generates your SPEC.md, DESIGN.md, Drizzle schema, OpenAPI 3.1 contract, IDE rules, and live 24h preview — test immediately in Demo Mode or use your own API key.',
      cta1: 'Try Instant Demo (No Key)',
      cta2: 'Start with BYOK AI',
    },
    stats: [
      { num: '5', label: 'preview files on Free', sub: 'Handoff, INDEX, AGENTS.md, PRD & schema.' },
      {
        num: '~30',
        label: 'files in the full context pack',
        sub: 'SPEC, DESIGN, HANDOFF, Drizzle schema, OpenAPI.',
      },
      { num: '$0', label: 'Mantra cost per generation', sub: 'Instant Demo + Bring Your Own Key.' },
      {
        num: '<10s',
        label: 'idea to hosted 24h preview',
        sub: 'Sandboxed HTML5 preview built into Studio.',
      },
    ],
    how: {
      badge: 'Why it works',
      h2: "The problem with vibe coding isn't the AI. It's context.",
      sub: 'Every new conversation, your AI starts from zero. MANTRA generates a portable cross-builder context pack so Cursor, Claude Code, Google AI Studio, Stitch, and v0 stay consistent.',
      steps: [
        {
          icon: '01',
          title: 'Describe your idea',
          body: 'Write in plain language or start from an Instant Demo preset. Your stack resolves cleanly with 2026 Golden Stack defaults.',
          c: '#ab2f00',
        },
        {
          icon: '02',
          title: 'MANTRA generates your pack',
          body: 'Structured cross-builder docs (SPEC.md, DESIGN.md, HANDOFF.md) plus runnable Drizzle + oRPC boilerplate.',
          c: '#1A4D8F',
        },
        {
          icon: '03',
          title: 'Drop files into your repo',
          body: 'Each file has a role. AGENTS.md and INDEX.md tell coding agents what to read first.',
          c: '#2A6048',
        },
        {
          icon: '04',
          title: 'Preview & ship safely',
          body: 'Publish a 24h sandboxed live preview (/p/:slug), export to GitHub, or sync directly to MCP.',
          c: '#5A48A8',
        },
      ],
      insight: {
        label: 'THE KEY INSIGHT',
        body: `MANTRA works immediately in Demo Mode or with your own API key across ${PROVIDER_COUNT} BYOK providers. Zero vendor lock-in, zero token markup.`,
      },
    },
    layers: {
      badge: 'What you get',
      h2: 'Preview free. Go deep on Team.',
      sub: 'Free and Demo Mode validate quality right in your browser. Team unlocks cloud pack sync, full packs, and MCP tooling.',
      items: [
        {
          tier: 'Free',
          label: 'Demo + Preview Pack',
          desc: 'Instant Demo across all 5 Studio stages + 5 core IDE-openable files (HANDOFF, INDEX, AGENTS.md, PRD & schema).',
          files: 5,
          color: '#5e5e5e',
        },
        {
          tier: 'Team',
          label: 'Full Context Pack',
          desc: '~30 cross-builder files, Drizzle ORM codegen, 24h hosted preview publishing, cloud history, and MCP server access.',
          files: '~30',
          color: '#1A4D8F',
        },
      ],
    },
    pricing: {
      badge: 'Pricing',
      h2: 'Start free. Upgrade when you need cloud & MCP.',
      sub: 'Try Instant Demo free or bring your own AI key. We charge $0 per generation.',
      monthly: 'Monthly',
      annual: 'Annual',
      annualSave: '–20%',
      tiers: [
        {
          id: 'free',
          label: 'Free Foundation',
          price: 0,
          period: '',
          popular: false,
          tagline: 'Validate quality before you pay.',
          accent: '#5e5e5e',
          features: [
            'Instant zero-key Demo Mode',
            '5 core files per BYOK generation',
            `All ${PROVIDER_COUNT} BYOK providers`,
            'Sandboxed HTML5 preview frame',
            'Download ZIP & TAR.GZ bundles',
          ],
          limits: ['Limited full-pack cloud sync', 'No MCP console'],
          cta: 'Try Demo →',
          hint: 'Open Studio immediately without credit card or API key.',
        },
        {
          id: 'team',
          label: 'Mantra Team',
          price: 8.8,
          period: '/mo',
          popular: true,
          tagline: 'Full cross-builder context pack and MCP runtime.',
          accent: '#1A4D8F',
          features: [
            'Unlimited BYOK generations',
            'Full cross-builder pack (~30 files)',
            'Drizzle ORM + oRPC + OpenAPI 3.1 codegen',
            '24h hosted sandboxed previews (/p/:slug)',
            'Bidirectional Cloud Pack library',
            'MCP server (STDIO & Streamable HTTP)',
            'GitHub repo export & CI templates',
          ],
          limits: [],
          cta: 'Start Team →',
          hint: 'Everything needed to keep agents aligned across Cursor, Claude Code, and Google AI Studio.',
        },
      ],
      footer: 'Cancel anytime · no lock-in · your API key never stored on server',
    },
    proof: {
      badge: 'Common workflows',
      h2: 'What builders use it for',
      items: [
        {
          title: 'SaaS from one paragraph',
          text: 'Turn a product idea into SPEC.md, DESIGN.md, Drizzle ORM schema, and a TanStack Start + Bun + Hono scaffold.',
        },
        {
          title: 'Agent with memory',
          text: 'Generate handoff docs, session skills, and MCP server specs for autonomous agents cleanly.',
        },
        {
          title: 'Cross-builder portability',
          text: 'Move seamlessly between Google AI Studio, Stitch, Cursor, and Claude Code using shared SPEC/DESIGN/HANDOFF manifests.',
        },
        {
          title: 'BYOK, zero markup',
          text: 'Your API key stays in browser storage. Or prototype any idea in Demo Mode without spending a single token.',
        },
      ],
    },
    providers: {
      badge: 'Works with your existing AI key',
      note: 'Any OpenAI-compatible endpoint works via Custom mode. MANTRA routes your key directly — no server-side storage.',
      items: LANDING_PROVIDERS,
    },
    finalCta: {
      h2: 'One description. Complete cross-builder clarity.',
      sub: 'Test your product brief in Instant Demo Mode right now or connect your BYOK key.',
      cta: 'Launch Studio V3 Demo →',
      hint: 'Instant Demo ready · no API key required to explore',
    },
  },
  id: {
    nav: {
      howItWorks: 'Cara kerja',
      pricing: 'Harga',
      providers: 'Provider',
      signIn: 'Masuk',
      startFree: 'Coba Demo →',
    },
    hero: {
      h1a: 'Berhenti menjelaskan proyekmu ke AI.',
      h1b: 'Setiap. Sesi. Baru.',
      h1accent: 'MANTRA yang ingat. Kamu yang kirim.',
      sub: 'Satu deskripsi. Mantra menghasilkan SPEC.md, DESIGN.md, skema Drizzle ORM, kontrak OpenAPI 3.1, aturan IDE, dan live preview 24 jam — coba langsung di Mode Demo atau pakai API key BYOK milikmu.',
      cta1: 'Coba Demo Instan',
      cta2: 'Mulai dengan BYOK AI',
    },
    stats: [
      { num: '5', label: 'file inti gratis', sub: 'Handoff, INDEX, AGENTS.md, PRD & schema.' },
      {
        num: '~30',
        label: 'file context pack lengkap',
        sub: 'SPEC, DESIGN, HANDOFF, Drizzle schema, OpenAPI.',
      },
      { num: 'Rp 0', label: 'biaya per generate', sub: 'Mode Demo instan + Bring Your Own Key.' },
      {
        num: '<10 dtk',
        label: 'ide ke live preview 24 jam',
        sub: 'Preview HTML5 terisolasi bawaan Studio.',
      },
    ],
    how: {
      badge: 'Kenapa efektif',
      h2: 'Masalah vibe coding bukan di AI-nya. Di konteksnya.',
      sub: 'Setiap percakapan baru, AI mulai dari nol. MANTRA menyusun context pack lintas builder agar Cursor, Claude Code, Google AI Studio, Stitch, dan v0 tetap konsisten.',
      steps: [
        {
          icon: '01',
          title: 'Tulis brief produkmu',
          body: 'Jelaskan idemu atau pilih preset. Stack otomatis tersusun dengan default Golden Stack 2026.',
          c: '#ab2f00',
        },
        {
          icon: '02',
          title: 'MANTRA susun paketnya',
          body: 'Dokumen SPEC.md, DESIGN.md, HANDOFF.md, plus skema Drizzle ORM dan oRPC siap pakai.',
          c: '#1A4D8F',
        },
        {
          icon: '03',
          title: 'Taruh di repositorimu',
          body: 'AGENTS.md dan INDEX.md memandu setiap agent membaca arsitektur yang benar sejak awal.',
          c: '#2A6048',
        },
        {
          icon: '04',
          title: 'Preview & kirim cepat',
          body: 'Publikasikan preview terisolasi 24 jam, unduh arsip, ekspor ke GitHub, atau sinkron ke MCP.',
          c: '#5A48A8',
        },
      ],
      insight: {
        label: 'INSIGHT UTAMA',
        body: `MANTRA langsung berjalan di Mode Demo tanpa API key maupun dengan key milikmu di ${PROVIDER_COUNT} provider BYOK.`,
      },
    },
    layers: {
      badge: 'Yang kamu dapatkan',
      h2: 'Preview gratis. Lengkap di Team.',
      sub: 'Mode Demo memvalidasi alur Studio di browser tanpa key. Paket Team membuka Cloud Pack Library, publikasi preview, dan MCP.',
      items: [
        {
          tier: 'Free',
          label: 'Paket Demo & Preview',
          desc: 'Mode Demo instan di semua 5 tahap Studio plus 5 file inti siap buka di IDE.',
          files: 5,
          color: '#5e5e5e',
        },
        {
          tier: 'Team',
          label: 'Paket Konteks Lengkap',
          desc: '~30 file lintas builder, kode Drizzle ORM, link preview 24 jam, riwayat cloud, dan akses server MCP.',
          files: '~30',
          color: '#1A4D8F',
        },
      ],
    },
    pricing: {
      badge: 'Harga',
      h2: 'Mulai gratis. Upgrade saat butuh cloud & MCP.',
      sub: 'Coba Mode Demo secara gratis atau pakai API key milikmu.',
      monthly: 'Bulanan',
      annual: 'Tahunan',
      annualSave: '–20%',
      tiers: [
        {
          id: 'free',
          label: 'Free Foundation',
          price: 0,
          period: '',
          popular: false,
          tagline: 'Validasi kualitas sebelum bayar.',
          accent: '#5e5e5e',
          features: [
            'Mode Demo instan tanpa API key',
            '5 file inti per generate BYOK',
            `Semua ${PROVIDER_COUNT} provider BYOK`,
            'Preview sandbox HTML5 interaktif',
            'Unduh paket ZIP dan TAR.GZ',
          ],
          limits: ['Sinkronisasi Cloud Pack terbatas', 'Tanpa konsol MCP'],
          cta: 'Coba Demo →',
          hint: 'Masuk Studio langsung tanpa kartu kredit atau API key.',
        },
        {
          id: 'team',
          label: 'Mantra Team',
          price: 8.8,
          period: '/bln',
          popular: true,
          tagline: 'Context pack lengkap dan runtime MCP.',
          accent: '#1A4D8F',
          features: [
            'Generate BYOK tak terbatas',
            'Paket lengkap ~30 file lintas builder',
            'Kode Drizzle ORM + oRPC + OpenAPI 3.1',
            'Hosting preview 24 jam (/p/:slug)',
            'Cloud Pack Library dua arah',
            'Server MCP STDIO & Streamable HTTP',
            'Ekspor repositori GitHub & CI/CD',
          ],
          limits: [],
          cta: 'Mulai Team →',
          hint: 'Menjaga agent tetap konsisten di Cursor, Claude Code, dan Google AI Studio.',
        },
      ],
      footer: 'Batalkan kapan saja · tanpa lock-in · API key tidak pernah disimpan di server',
    },
    proof: {
      badge: 'Alur kerja umum',
      h2: 'Dipakai builder untuk apa',
      items: [
        {
          title: 'SaaS dari satu paragraf',
          text: 'Ubah ide menjadi SPEC.md, DESIGN.md, skema Drizzle ORM, dan fondasi TanStack Start + Bun + Hono.',
        },
        {
          title: 'Agent dengan memori',
          text: 'Susun dokumen handoff, aturan sesi, dan server MCP secara terstruktur dan deterministik.',
        },
        {
          title: 'Portabel lintas builder',
          text: 'Berpindah rapi antara Google AI Studio, Stitch, Cursor, dan Claude Code memakai standar SPEC dan HANDOFF.',
        },
        {
          title: 'BYOK, tanpa markup',
          text: 'API key tetap tersimpan di browser atau eksplorasi langsung di Mode Demo tanpa biaya token.',
        },
      ],
    },
    providers: {
      badge: 'Terhubung ke API key milikmu',
      note: 'Endpoint OpenAI-compatible apapun didukung melalui mode Custom tanpa penyimpanan key di server.',
      items: LANDING_PROVIDERS,
    },
    finalCta: {
      h2: 'Satu deskripsi. Arsitektur lintas builder siap pakai.',
      sub: 'Uji brief produkmu lewat Mode Demo instan sekarang atau hubungkan API key BYOK.',
      cta: 'Buka Studio V3 Demo →',
      hint: 'Mode Demo siap pakai · tanpa API key untuk mencoba',
    },
  },
};
