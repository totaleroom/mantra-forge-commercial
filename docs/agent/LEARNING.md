# Self-Learning & Session Feedback

> **Canonical source:** `server/lib/learning.ts`, `server/routes/reflection.ts`

## What “learning” means in this repo

Mantra Forge has two related concepts:

1. **Pack feedback loop (server)** — Past validation errors and user edits from saved packs are injected into future generation prompts for the same workspace.
2. **Self-learning harness (generated pack file)** — Team tier can include `harness_ts` in output packs; that file describes how *user projects* run reflection loops — it is not runtime code inside Mantra Forge itself.

## Server feedback flow

```mermaid
sequenceDiagram
  participant UI as React UI
  participant API as /api/reflection
  participant Learn as learning.ts
  participant DB as SQLite

  UI->>API: Save validation errors / user edits
  API->>DB: PackFeedback (workspaceId scoped)
  Note over Learn: Next generation
  Learn->>DB: Load recent feedback for workspace
  Learn-->>UI: Prompt block appended to forge prompts
```

### Key files

| File | Role |
|------|------|
| `server/lib/learning.ts` | Builds `PAST DEVELOPMENT LEARNINGS` prompt block |
| `server/routes/reflection.ts` | API to record feedback |
| `src/lib/learningCenterUtils.js` | UI helpers for Learning Center (tech pill normalization) |

## Tier gating

| Capability | Free | Team |
|------------|------|------|
| Pack history + feedback storage | ❌ | ✅ |
| `harness_ts` in generated output | ❌ | ✅ |

See [`TIERS.md`](./TIERS.md).

## Agent rules

- All feedback queries **must** filter by `workspaceId`
- Writes use `prisma.$transaction` via `enqueueWrite()` where applicable
- Do not confuse generated-pack RAG/Langfuse docs with Mantra Forge server features — see [`README.md`](./README.md) § “What is NOT shipped”
