# Phase 02 — Backend

## Goal
API routes for Next.js App Router covering key flows: the blueprint key flows — per `.agent/api/internal-conventions.md`.

## Tasks
- [ ] Implement handlers with Zod validation
- [ ] Protect routes with Better-Auth session guards
- [ ] workspaceId filter on all tenant queries
- [ ] Consistent ApiResponse<T> / ApiError envelopes

## Exit criteria (machine-checkable)
- [ ] Run: `curl http://localhost:3000/api/health` → `{"ok":true}`
- [ ] Run: `curl http://localhost:3000/api/<resource>` → 200 with `{ items: [...] }`
- [ ] Run: `npx vitest run --passWithNoTests` → green
- Fallback: health endpoint returns 200; core CRUD works