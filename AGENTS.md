# Mantra Forge — Agent Rules (Synced with AGENT.md v3)

See [`AGENT.md`](AGENT.md) for the complete master rules.

## Core Invariants

- **General-Purpose Studio**: Never hardcode any single sample app (such as Totale Tracker) as default identity, schema, or fallback.
- **Routes**: `/` (Landing), `/studio` (5-Stage Studio V3), `/admin` (Superadmin & User Activation Panel), `/docs` (Docs), `/signin`, `/signup`.
- **Model-Agnostic Reasoning**: Always route Grill Me, AI Pick Stack, PRD, and Bundle Synthesis through `server/lib/agenticReasoningEngine.ts` (deterministic tools + thinking passes + self-critique loops + live SSE verbose events).
- **Multi-Tenant Isolation**: Always scope DB reads/writes by verified `workspaceId` / `userId`.
- **Auth & Activation**: HMAC-SHA256 signed `HttpOnly` cookies via Better-Auth (`BETTER_AUTH_SECRET`). Never hardcode passwords or secrets. Enforce `accountStatus === "active"` for non-superadmin protected access.
- **SQLite Writes**: Serialize writes with `enqueueWrite(() => prisma.$transaction(...))`.
- **Sandboxed Preview**: `srcDoc` iframes must use `sandbox="allow-scripts allow-forms"` (never `allow-same-origin`).
- **Verify**: `npm run lint && npm run typecheck && npm test && npm run build`.
