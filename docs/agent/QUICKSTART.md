# Agent Quickstart — Run Mantra Forge Locally

## Prerequisites

- Node.js **20+**
- npm

## One-time setup

```bash
git clone https://github.com/totaleroom/Mantra-Forge.git
cd Mantra-Forge
cp .env.example .env
# Edit .env: set BETTER_AUTH_SECRET to a random 32+ char string (not containing CHANGE_ME)

npm install --legacy-peer-deps --no-audit --no-fund
npx prisma generate
npx prisma db push
```

## Daily development

```bash
npm run dev
```

| Service | URL |
|---------|-----|
| Frontend (Vite) | http://localhost:5173 |
| Backend (Hono) | http://localhost:3000 |
| Health check | http://localhost:3000/api/health |
| MCP SSE | http://localhost:3000/api/mcp |

Vite proxies `/api/*` → backend (`vite.config.ts`).

## Production-style local run

```bash
npm run build
npm run start
```

Serves built frontend + API on `PORT` (default **3000**).

## Emergency admin access (dev)

- Shortcut: `Ctrl+Shift+A`
- Email: `admin@mantra.com`
- Password: `MantraForge2026!`

Creates an HMAC-signed session with full admin tier.

## Optional: local agent takeover (cloud agents / CI testing)

For automated pack generation without real LLM API keys:

1. Set in `.env`: `ENABLE_LOCAL_AGENT_TAKEOVER=true`
2. In BYOK settings use `apiKey=LOCAL_AGENT_TAKEOVER`
3. Respond to `node_modules/.agents/request_*.json` with `response_*.json`
4. Helper scripts: `scripts/watch-agent-requests.sh`, `scripts/generate-mindgraph-pack.mjs`

## Verify your environment

```bash
npm run lint
npm run typecheck
npm run build:client
curl -s http://localhost:3000/api/health
node scripts/test-directive-clarity.mjs
```

## Common mistakes (avoid)

| Wrong | Correct |
|-------|---------|
| Backend port `3001` | **3000** |
| `connection_limit=1` in docs | **8** in `.env.example` |
| PostgreSQL in `prisma/schema.prisma` today | **SQLite** — see `docs/ops/DATABASE.md` for migration path |
| Storing OpenAI keys in `.env` | BYOK — keys stay in browser localStorage |
