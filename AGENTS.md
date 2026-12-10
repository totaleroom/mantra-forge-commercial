# Mantra Forge v3.0 — Agent Rules (Synced with AGENT.md)

See [`AGENT.md`](AGENT.md) for the complete repository engineering constitution.

## Core Invariants

- **General-Purpose Studio**: Never hardcode any single sample vertical as the fixed platform identity or fallback schema.
- **Strict TypeScript Monorepo**: Keep `"allowJs": false` with zero `.js`/`.jsx` files inside `src/` or `server/`.
- **Golden Stack Routing**: Web SSR uses TanStack Start + React 19.3 (`src/routes/`); API + typed RPC uses Hono 5 + oRPC (`server/app.ts`, `server/orpc.ts`); DB uses `bun:sqlite` WAL + Drizzle ORM (`server/db/`). Never import `server/app.ts` or `bun:sqlite` from `src/server.ts`.
- **Model-Agnostic AI Reasoning**: Route Grill-Me, Stack/PRD synthesis, and Bundle synthesis through `server/lib/agenticReasoningEngine.ts` and `server/lib/studioGenerator.ts`.
- **Multi-Tenant & Account Status Security**: Scope pack and workspace queries by verified `userId` / `workspaceId`. Enforce `accountStatus === "active"` on protected mutations for non-superadmin users. Never persist user BYOK API keys or GitHub PATs in SQLite.
- **Serialized SQLite Writes**: Execute mutations through `enqueueWrite(() => db.transaction(...))`.
- **Sandboxed Previews**: Keep `<iframe sandbox="allow-scripts allow-forms">` and `/p/:slug` CSP headers strictly without `allow-same-origin`.
- **Verification**: `bun run check && bun run build`.
