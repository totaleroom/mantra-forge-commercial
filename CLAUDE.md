# CLAUDE.md — Mantra Forge (v3)

Canonical rules live in [`AGENT.md`](AGENT.md).

## Architecture Summary

- **Frontend**: React 19 + Vite 8 + Tailwind CSS v4 (`src/MantraLanding.jsx`, `src/components/studio-v3/`, `src/components/admin/AdminPanelView.jsx`).
- **Backend**: Hono.js TypeScript server on port `3000` (`server/index.ts`, `server/routes/`, `server/lib/agenticReasoningEngine.ts`).
- **AI Orchestration**: Model-agnostic tool-calling, structured thinking, self-critique looping, and SSE verbose progress streaming for any BYOK provider/model.
- **Database**: SQLite + Prisma ORM (`prisma/schema.prisma`) with WAL mode, self-healing schema bootstrap (`ensureSqliteSchemaReady`), and `WriteQueue` serialization.
- **Security**: Strict `workspaceId` isolation, Better-Auth signed `HttpOnly` cookies, Admin Panel user activation (`active`/`pending`/`suspended`), SSRF URL guards, and `sandbox="allow-scripts allow-forms"` previews. Never hardcode passwords or API keys.

## Verification Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
