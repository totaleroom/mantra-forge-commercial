# Phase 00 — Bootstrap

## Goal
Verify scaffold for **Aura Desk** — React + Vite + Next.js App Router + PostgreSQL + Better Auth.

## Tasks
- [ ] `npm install`
- [ ] Copy `.env.example` → `.env` and fill secrets
- [ ] `python scripts/sync-agent-context.py`
- [ ] `npm run dev` boots without errors

## Exit criteria (machine-checkable)
- [ ] Run: `npm install` → exits 0
- [ ] Run: `python scripts/sync-agent-context.py` → prints "Compiled" summary
- [ ] Run: `npm run dev` → logs server ready on http://localhost:3000
- Fallback: dev server responds on PORT from .env