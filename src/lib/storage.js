import { FILES_CORE } from '../data/configConstants';

const MEM = {};
export const TTL = 2592e5; // 3 days in ms
export const SK = { cfg: 'fv6-cfg', idx: 'fv6-idx' };

export const Store = {
  set(k, v) {
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    try {
      localStorage.setItem(k, s);
      return;
    } catch {}
    try {
      sessionStorage.setItem(k, s);
    } catch {}
    MEM[k] = s;
  },
  get(k) {
    try {
      const v = localStorage.getItem(k);
      if (v) return JSON.parse(v);
    } catch {}
    try {
      const v = sessionStorage.getItem(k);
      if (v) return JSON.parse(v);
    } catch {}
    return MEM[k] ? JSON.parse(MEM[k]) : null;
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
    try {
      sessionStorage.removeItem(k);
    } catch {}
    delete MEM[k];
  },
  clearPfx(pfx) {
    const cl = s => {
      try {
        Object.keys(s).filter(k => k.startsWith(pfx)).forEach(k => s.removeItem(k));
      } catch {}
    };
    cl(localStorage);
    cl(sessionStorage);
    Object.keys(MEM).filter(k => k.startsWith(pfx)).forEach(k => delete MEM[k]);
  },
};

export async function loadIdx() {
  return Store.get(SK.idx) || [];
}

export async function pruneExpired() {
  const idx = await loadIdx();
  const now = Date.now();
  const fresh = idx.filter(p => (now - p.t) < TTL);
  const exp = idx.filter(p => (now - p.t) >= TTL);
  
  exp.forEach(p => {
    Store.del(`fv6-${p.id}-files`);
    Store.del(`fv6-${p.id}-m`);
  });
  
  if (exp.length) {
    Store.set(SK.idx, fresh);
  }
  return fresh;
}

export async function savePack(pack) {
  const idx = await pruneExpired();
  Store.set(SK.idx, [
    ...idx.filter(p => p.id !== pack.id),
    {
      id: pack.id,
      name: pack.meta.projectName,
      line: pack.meta.oneLiner,
      mode: pack.mode,
      t: pack.createdAt
    }
  ]);
  Store.set(`fv6-${pack.id}-m`, { ...pack.meta, mode: pack.mode, activeBranch: pack.activeBranch });
  Store.set(`fv6-${pack.id}-files`, pack.files);
}

export const SERVER_PACK_PREFIX = 'srv:';

async function loadServerPack(serverId) {
  const API_BASE = import.meta.env.VITE_API_URL || '';
  try {
    const res = await fetch(`${API_BASE}/api/packs/${serverId}`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = await res.json();
    const p = data.pack;
    if (!p) return null;

    const filesByBranch = {};
    for (const f of p.files || []) {
      if (!filesByBranch[f.branch]) filesByBranch[f.branch] = {};
      filesByBranch[f.branch][f.key] = f.content;
    }

    let tags = {};
    try {
      tags = JSON.parse(p.preferences || '{}');
    } catch {}

    return {
      id: `${SERVER_PACK_PREFIX}${p.id}`,
      meta: {
        projectName: p.projectName,
        oneLiner: p.oneLiner,
        tags,
        userIdea: p.idea,
      },
      mode: p.mode || 'app',
      files: filesByBranch,
      activeBranch: 'main',
      createdAt: new Date(p.createdAt).getTime(),
    };
  } catch (e) {
    console.warn('[Pack History] Failed to load server pack:', e);
    return null;
  }
}

/** Fetch pack index entries from server history (Pro+ with packHistory). */
export async function fetchServerPackHistory() {
  const API_BASE = import.meta.env.VITE_API_URL || '';
  try {
    const res = await fetch(`${API_BASE}/api/packs`, { credentials: 'include' });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.packs || []).map((p) => ({
      id: `${SERVER_PACK_PREFIX}${p.id}`,
      name: p.projectName,
      line: p.oneLiner,
      mode: p.mode,
      t: new Date(p.createdAt).getTime(),
      source: 'cloud',
      expiresAt: p.expiresAt ? new Date(p.expiresAt).getTime() : null,
    }));
  } catch (e) {
    console.warn('[Pack History] Failed to fetch server history:', e);
    return [];
  }
}

/** Merge local and server history, deduping by id. */
export async function loadMergedHistory() {
  const local = (await pruneExpired()).map((p) => ({ ...p, source: 'local' }));
  const server = await fetchServerPackHistory();
  const seen = new Set(local.map((p) => p.id));
  const merged = [...local];
  for (const item of server) {
    if (!seen.has(item.id)) merged.push(item);
  }
  return merged.sort((a, b) => b.t - a.t);
}

const DRAFT_PREFIX = 'mantra:draft:';

export function draftKey(packId, fileKey) {
  return `${DRAFT_PREFIX}${packId}:${fileKey}`;
}

/** Persist unsaved editor draft (Termul dirty-draft pattern). */
export function savePackDraft(packId, fileKey, content) {
  if (!packId || !fileKey) return;
  Store.set(draftKey(packId, fileKey), { content, savedAt: Date.now() });
}

export function loadPackDraft(packId, fileKey) {
  if (!packId || !fileKey) return null;
  const row = Store.get(draftKey(packId, fileKey));
  return row?.content ?? null;
}

export function clearPackDraft(packId, fileKey) {
  if (!packId || !fileKey) return;
  Store.del(draftKey(packId, fileKey));
}

export function clearAllPackDrafts(packId) {
  if (!packId) return;
  Store.clearPfx(`${DRAFT_PREFIX}${packId}:`);
}

export async function loadPack(id) {
  if (id.startsWith(SERVER_PACK_PREFIX)) {
    return loadServerPack(id.slice(SERVER_PACK_PREFIX.length));
  }

  const m = Store.get(`fv6-${id}-m`);
  if (!m) return null;
  
  let files = Store.get(`fv6-${id}-files`);
  
  const keyMap = {
    'schema_ts': 'schema_md',
    'api_ts': 'api_conventions',
    'architecture': 'arch_stack',
    'prd': 'prd',
    'flows': 'arch_dataflow',
    'persona_md': 'session_md',
    'kb_template': 'domain_glossary',
    'deploy_md': 'infra_deploy',
    'seed_sql': 'data_seed',
    'security_md': 'api_security',
    'system_prompt': 'session_md',
    'ci_validation_yml': 'infra_cicd',
    'biome_json': 'infra_cicd'
  };

  if (!files) {
    // Fallback to legacy single file keys
    files = {};
    FILES_CORE.forEach(f => {
      const c = Store.get(`fv6-${id}-${f.key}`);
      if (c) files[f.key] = c;
    });
    // Fallback lookup of legacy keys
    Object.entries(keyMap).forEach(([oldKey, newKey]) => {
      const c = Store.get(`fv6-${id}-${oldKey}`);
      if (c && !files[newKey]) {
        files[newKey] = c;
      }
    });
    // Migrate to the new consolidated format
    if (Object.keys(files).length > 0) {
      Store.set(`fv6-${id}-files`, files);
    }
  }

  // Map legacy keys to new keys inside files dictionary (flat or nested structure)
  if (files) {
    const migrateBranchFiles = (branchFiles) => {
      if (!branchFiles || typeof branchFiles !== 'object') return branchFiles;
      const newBranchFiles = { ...branchFiles };
      Object.entries(keyMap).forEach(([oldKey, newKey]) => {
        if (newBranchFiles[oldKey] !== undefined && newBranchFiles[newKey] === undefined) {
          newBranchFiles[newKey] = newBranchFiles[oldKey];
        }
      });
      return newBranchFiles;
    };

    const isFlat = !files.main && Object.keys(files).some(k => k === 'prd' || k === 'schema_ts' || k === 'schema_md');
    
    if (isFlat) {
      files = migrateBranchFiles(files);
    } else {
      const migratedFiles = {};
      Object.entries(files).forEach(([branch, bFiles]) => {
        migratedFiles[branch] = migrateBranchFiles(bFiles);
      });
      files = migratedFiles;
    }
  }

  return {
    id,
    meta: m,
    mode: m.mode || 'app',
    files,
    activeBranch: m.activeBranch || null,
    createdAt: Date.now()
  };
}

export async function deletePack(id) {
  if (id.startsWith(SERVER_PACK_PREFIX)) {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    try {
      await fetch(`${API_BASE}/api/packs/${id.slice(SERVER_PACK_PREFIX.length)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
    } catch (e) {
      console.warn('[Pack History] Failed to delete server pack:', e);
    }
    return;
  }

  Store.del(`fv6-${id}-files`);
  Store.del(`fv6-${id}-m`);
  FILES_CORE.forEach(f => Store.del(`fv6-${id}-${f.key}`));
  const idx = await loadIdx();
  Store.set(SK.idx, idx.filter(p => p.id !== id));
}

// Time formatting helpers
export const timeAgo = ts => {
  const s = Math.floor((Date.now() - ts) / 1e3);
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`;
};

export const expPct = ts => Math.max(0, Math.min(100, (TTL - (Date.now() - ts)) / TTL * 100));

export const expiresIn = ts => {
  const l = TTL - (Date.now() - ts);
  if (l <= 0) return 'expired';
  const m = Math.floor(l / 6e4);
  return m > 59 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m}m`;
};

export async function syncActivePackToServer(pack) {
  if (!pack) return;
  try {
    const savedFlagsStr = localStorage.getItem('mantra-dev-flags');
    if (savedFlagsStr) {
      const parsed = JSON.parse(savedFlagsStr);
      if (parsed.global?.autoMcpSync === false || parsed.autoMcpSync === false) {
        console.log('[MCP Sync] Skip sync active pack: autoMcpSync developer flag is disabled.');
        return;
      }
    }
  } catch (e) {
    console.warn('[MCP Sync] Failed to parse developer flags:', e);
  }
  const API_BASE = import.meta.env.VITE_API_URL || "";
  try {
    const activeBranch = pack.activeBranch || 'main';
    let files = pack.files[activeBranch] || pack.files;
    if (files && files[activeBranch]) {
      files = files[activeBranch];
    }
    
    await fetch(`${API_BASE}/api/mcp/active-pack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        projectName: pack.meta?.projectName || pack.projectName || 'Project',
        oneLiner: pack.meta?.oneLiner || pack.oneLiner || '',
        mode: pack.mode || 'app',
        files: files,
        meta: pack.meta,
        activeBranch: activeBranch
      })
    });
  } catch (e) {
    console.warn('[MCP Sync] Failed to sync pack to local server:', e);
  }
}

/** Persist pack to server history (/api/packs) when packHistory tier feature is enabled. */
export async function syncPackToHistory(pack) {
  if (!pack) return;
  const API_BASE = import.meta.env.VITE_API_URL || '';
  const activeBranch = pack.activeBranch || 'main';
  let files = pack.files?.[activeBranch] || pack.files?.main || pack.files || {};

  if (files && files[activeBranch]) {
    files = files[activeBranch];
  }

  try {
    await fetch(`${API_BASE}/api/packs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        projectName: pack.meta?.projectName || pack.projectName || 'Project',
        oneLiner: pack.meta?.oneLiner || pack.oneLiner || '',
        mode: pack.mode || 'app',
        idea: pack.meta?.userIdea || pack.idea || '',
        branch: activeBranch,
        files,
        preferences: JSON.stringify(pack.meta?.tags || {}),
      }),
    });
  } catch (e) {
    console.warn('[Pack History] Failed to sync pack to server:', e);
  }
}

// Demo pack — inject mock packs when library is empty or missing defaults
(async function injectMockPack() {
  try {
    const idx = await loadIdx();
    const hasAura = idx.some(p => p.id === 'aura-desk' || p.name === 'Aura Desk');
    
    if (!hasAura) {
      const auraPack = {
        id: 'aura-desk',
        meta: {
          projectName: 'Aura Desk',
          oneLiner: 'WhatsApp-First AI Control Plane & Operator Suite for Indonesian Businesses',
          scale: '< 100 users',
          appType: 'SaaS',
          monetization: 'B2B Sub',
          targetIde: 'All IDEs',
          database: ['PostgreSQL', 'Prisma'],
          auth: ['Better Auth'],
        },
        mode: 'app',
        createdAt: Date.now(),
        activeBranch: 'main',
        files: {
          main: {
            'agent_index': `# Aura Desk — Agent Context Index\n> WhatsApp-First AI Control Plane & Operator Suite for Indonesian Businesses\n\n## 🎯 Project Goal\nAutomated triage, knowledge base RAG with pgvector, multi-tenant human inbox handover, and webhook orchestration.\n\n## 📁 Source of Truth Directory Layout\n- \`.agent/product/\`: Product requirements and stories (PRD).\n- \`.agent/architecture/\`: Tech stack, folder structure, and data flows.\n- \`.agent/design-system/\`: Visual tokens and UI components specifications.\n- \`.agent/data/\`: Database schemas, ORM patterns, and migrations spec.\n- \`.agent/api/\`: Routes mapping and security constraints.\n\n## 📋 Build Order Execution Sequence\n1. [00-bootstrap.md](.agent/build-order/00-bootstrap.md)\n2. [01-database.md](.agent/build-order/01-database.md)\n3. [02-backend.md](.agent/build-order/02-backend.md)\n4. [03-frontend.md](.agent/build-order/03-frontend.md)\n`,
            'agent_handoff': `# Agent Handoff — Aura Desk\n\n> Complete agentic context pack for Aura Desk.\nTreat \`.agent/INDEX.md\` as the Single Source of Truth (SSoT).\n\n## Stack\n- Frontend: React + Vite + Tailwind CSS\n- Backend: Next.js 15 App Router / Hono + Better Auth\n- Database: PostgreSQL + Prisma + pgvector\n- Queues: Redis / BullMQ\n`,
            'prd': `# Product Requirements Document: Aura Desk\n\n## Problem Statement\nIndonesian businesses operate primarily over WhatsApp and need 24/7 AI-first responses backed by strict human escalation.\n\n## MVP Features\n- Real-time WhatsApp Webhook Ingestion\n- AI Triage & Response Pipeline (RAG with pgvector)\n- Omnichannel Operator Inbox (Live chat, quick replies)\n- Knowledge Base Hub (Document upload & chunking)\n- Multi-tenant Tenant Isolation\n`,
            'arch_stack': `# Technology Stack\n\n| Layer | Technology | Why |\n|---|---|---|\n| Frontend | React + Vite | Blazing fast client |\n| Backend | Hono / Next.js | Type-safe edge & Node runtime |\n| Database | PostgreSQL + Prisma | Reliable relational + pgvector |\n| Auth | Better Auth | Session & multi-tenant auth |\n| Queue | Redis / BullMQ | Async webhook and AI processing |\n`,
            'schema_md': `# Database Schema Specification\n\n## Entities\n- Tenant (id, name, slug, workspaceId)\n- User (id, email, role)\n- Contact (id, phone, name, workspaceId)\n- Conversation (id, status, unreadCount, workspaceId)\n- Message (id, body, fromMe, workspaceId)\n- KnowledgeDocument (id, title, status, workspaceId)\n- BotConfig (id, persona, active, workspaceId)\n`
          }
        }
      };
      await savePack(auraPack);
    }

    if (idx.length > 0) return;
    const mockPack = {
      id: 'mock-notion-pwa',
      meta: {
        projectName: 'Notion PWA (Apple Keynote Edition)',
        oneLiner: 'A premium, cinematic, mobile-first progressive web app for rich-text note-taking and organizing thoughts.',
      },
      mode: 'app',
      createdAt: Date.now(),
      activeBranch: 'main',
      files: {
        main: {
          'agent_index': `# Notion PWA — Agent Context Index\n> A premium, cinematic, mobile-first progressive web app for rich-text note-taking and organizing thoughts.\n\n## 🎯 Project Goal\nBuild a highly polished Notion-style productivity app that feels like an Apple Keynote product page.\n\n## 📁 Source of Truth Directory Layout\n- \`.agent/product/\`: Product requirements and stories (PRD).\n- \`.agent/architecture/\`: Tech stack, folder structure, and data flows.\n- \`.agent/design-system/\`: Visual tokens and UI components specifications.\n- \`.agent/data/\`: Database schemas, ORM patterns, and migrations spec.\n- \`.agent/api/\`: Routes mapping and security constraints.\n\n## 📋 Build Order Execution Sequence\n1. [00-bootstrap.md](file:///.agent/build-order/00-bootstrap.md)\n2. [01-database.md](file:///.agent/build-order/01-database.md)\n3. [02-backend.md](file:///.agent/build-order/02-backend.md)\n4. [03-frontend.md](file:///.agent/build-order/03-frontend.md)\n`,
          'prd': `---
type: PRODUCT
---
# Product Requirements Document: Notion-style PWA

## Problem Statement
Mobile users need a fast, offline-capable productivity tool that feels incredibly premium, cinematic, and calm to use.

## User Personas
1. **The Executive**: Needs a clean, high-contrast, uncluttered interface to jot down thoughts without cognitive overload.
2. **The Creator**: Needs elegant typography and beautiful glassmorphism to feel inspired while writing.

## MVP Features Table
| Feature | Priority | Description |
|---|---|---|
| Cinematic Rich Text Editor | P0 | Block-based editor with gorgeous typography and smooth spring reveals. |
| Offline Storage | P0 | Local IndexedDB persistence via Service Worker. |
| Fluid Navigation | P0 | Dynamic floating top bar and thumb-friendly mobile dock. |
| Page Hierarchy | P1 | Ability to nest pages within other pages. |
| Dark Theater Mode | P1 | A high-contrast dark mode for focused writing. |

## Success Metrics
- Blazing fast performance (CSS-first rendering, content-visibility).
- 100% offline read/write capability.
`,
          'arch_stack': `---
type: SYSTEM DEFINITION
---
# Technology Stack

| Layer | Technology | Why |
|---|---|---|
| **Frontend Framework** | React + Vite | Fast compilation, modular architecture, blazing fast. |
| **Styling** | Tailwind CSS | CSS-first rendering, perfect for reusable glass utility classes. |
| **Animation** | Framer Motion | Real spring physics for inevitable, polished Apple-like pacing. |
| **State Management** | Zustand | Lightweight and unopinionated. |
| **Local Database** | Local IndexedDB | Robust local-first storage. |
| **Performance** | WebP, code-splitting | For preload hero images and lazy loading below-the-fold content. |
`,
          'design_tokens': `---
type: DESIGN SYSTEM
---
# Design Tokens & UI Specs (Apple Keynote Edition)

## Mantra Forge Signature Aesthetic
1. **Core Direction**: Cinematic storytelling, clean high-precision typography, large whitespace, editorial rhythm, minimal visual noise.
2. **Visual Style**: Soft, elegant, premium. Subtle and realistic liquid glass (restrained blur, controlled opacity, fine rim-light). No exaggerated glow or huge gradients. Landscape image as emotional anchor. Rounded corners should feel premium.
3. **Typography**: Strong display typography, tight spacing, large keynote-like headlines, short copy, clean hierarchy.
4. **Layout Rhythm**: Cinematic hero, overview, statement section, sticky storytelling, dark theater section for contrast, material/system section, motion section.
5. **Motion**: Real Framer Motion (spring-based reveals, gentle floating, sticky storytelling transitions). Inevitable and polished pacing. No flashy/gimmicky behavior.
6. **Navigation**: Dynamic floating top bar / mobile dock, active section state, scroll progress indicator.
7. **Performance**: Code splitting, responsive WebP images, srcset, preload hero image, content-visibility: auto, minimal heavy libraries.
`
        }
      }
    };
    await savePack(mockPack);
  } catch (e) {}
})();

