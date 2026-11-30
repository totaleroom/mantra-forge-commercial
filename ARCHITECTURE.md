# Mantra Forge — System Architecture

## 1. High-Level Topology

```
Browser (React 19 SPA)
  ├── /          → MantraLanding + Interactive 3-Scenario Hero Demo
  ├── /studio    → Studio V3 (4-Mode Unified Workspace + Demo Mode)
  ├── /docs      → Public Documentation & Changelog
  └── /auth      → Better-Auth Email/Password & OAuth Sign-In
         │
         ▼  (HTTPS / JSON + HttpOnly Session Cookie)
Hono.js API Server (:3000)
  ├── Rate Limiters: per-IP abuse backstop (600/min) + per-user AI proxy bucket (90/min)
  ├── Auth: Better-Auth HMAC-SHA256 signed sessions + 30s LRU SessionCache
  ├── Tenant Data: /api/packs, /api/presets, /api/agentic/* (strict workspaceId isolation)
  ├── BYOK & Studio: /api/byok/*, /api/studio/*, /api/acp/*, /api/mcp
  ├── Public Docs: /api/docs/pages, /api/docs/changelog (public read, superadmin write)
  └── Admin Control Plane: server/routes/admin/{configStore,telemetryRoutes,opsRoutes,usersRoutes}.ts
         │
         ▼  (WriteQueue + prisma.$transaction)
SQLite Database (WAL mode, busy_timeout=5000, connection_limit=8)
```

## 2. Frontend Architecture (Studio V3)

Studio V3 retires both the legacy Context Forge workspace and Studio V2 into a single modular shell (`src/components/studio-v3/`):

- `StudioV3Shell.jsx` — Top-level state host, mode router, and modals
- `StudioV3Header.jsx` — Brand wordmark, project title, 4-step mode tabs, BYOK indicator, Export ZIP, Settings
- `useStudioV3State.js` — Unified state hook managing Demo Mode, BYOK live generation, local drafts, and cloud saves
- `ModeIdeaStack.jsx` — Idea prompt, presets, synergistic stack picker, AI Pick, Demo vs BYOK generation
- `ModeSpecBlueprint.jsx` — Socratic clarifications, editable PRD, Architecture Graph, IR consistency checks
- `ModeFilesCode.jsx` — Searchable file explorer, CodeMirror 6 editor, validator score (0–100), contextual AI patcher
- `ModePreviewHandoff.jsx` — Sandboxed `srcDoc` preview (`sandbox="allow-scripts allow-forms"`), phased build tasks, ZIP/GitHub/MCP handoff

## 3. Security Model

- **Tenant Isolation**: Every pack/preset read and write verifies the caller's session and `workspaceId` membership. Unauthenticated requests never read or overwrite admin workspaces.
- **Session Storage**: Sessions are transported strictly via `HttpOnly` cookies; no token mirroring into `localStorage`.
- **Preview Isolation**: Generated HTML mockups render inside `srcDoc` iframes without `allow-same-origin`, preventing generated scripts from accessing parent storage or cookies.
- **Outbound Guard**: Custom BYOK URLs and admin host probes are validated via `resolveOutboundBase` / `isSafeUrl` to block private/loopback targets.
