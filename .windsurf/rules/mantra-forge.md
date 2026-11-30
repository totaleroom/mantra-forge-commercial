---
description: Windsurf Cascade rules for Mantra Forge v3 — general-purpose BYOK Architecture Studio & Agent Handoff Engine.
---

# Mantra Forge v3 — Windsurf Rules

Canonical rules live in `AGENT.md`.

## Stack Quick Reference
- **Frontend**: React 19 + Vite 8 + Tailwind CSS v4 (`src/components/studio-v3/`, `src/components/admin/`)
- **Backend**: Hono.js (TypeScript, port `3000`) + `server/lib/agenticReasoningEngine.ts`
- **Database**: SQLite + Prisma ORM (WAL mode, `busy_timeout=5000`, `WriteQueue` serialization)
- **Auth & Admin**: Better-Auth signed `HttpOnly` cookies, Admin Panel (`/admin`) for user activation, superadmins (`yuradhyan@gmail.com`, `admin@mantra.com`, `SUPERADMIN_EMAILS`).

## Non-Negotiable Rules
1. Keep Mantra Forge 100% general-purpose — never lock defaults or outputs to any single example app.
2. Route BYOK AI workflows through the model-agnostic Tool + Thinking + Loop engine with live verbose SSE feedback.
3. Enforce `workspaceId` tenant isolation, `accountStatus === "active"` checks, and `isSuperAdminUser` on `/api/admin/*`.
4. Never hardcode passwords, API keys, or secrets in code or rule files.
5. Verify with `npm run lint && npm run typecheck && npm test && npm run build`.
