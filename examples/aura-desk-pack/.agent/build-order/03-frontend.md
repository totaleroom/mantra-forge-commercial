# Phase 03 — Frontend

## Goal
React + Vite UI using `.agent/design-system/tokens.md`, wired to the API.

## Tasks
- [ ] Layout + routing for Tenant, User, Contact, Conversation, Message, KnowledgeDocument views
- [ ] Wire API client (`src/lib/api.ts`)
- [ ] Loading / empty / error states per view
- [ ] Run smoke tests: `npx vitest run`

## Exit criteria (machine-checkable)
- [ ] Run: `npx vitest run` → smoke suite passes
- [ ] Manual: open http://localhost:5173 → Tenant list renders
- [ ] Manual: create flow round-trips through the API and updates the list
- Fallback: happy path works end-to-end in browser; vitest smoke passes