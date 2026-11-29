---
type: CONFIG
project: MindGraph
layer: infra
---

# MindGraph — Environment Variables

> Every required env var, grouped by service, with realistic mock values. **Never commit real values.** Copy `.env.example` to `.env` and fill in.

## 1. Application

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `NODE_ENV` | yes | — | `development` \| `production` |
| `PORT` | yes (prod) | `3000` | Render injects; bind `0.0.0.0:$PORT` |
| `DATABASE_URL` | yes | — | Postgres connection string with `?connection_limit=10&socket_timeout=10000` |
| `BETTER_AUTH_SECRET` | yes | — | 32+ char random; signs session cookies. Generate with `openssl rand -base64 48` |
| `BETTER_AUTH_URL` | yes | — | Public base URL of the backend, e.g. `https://mindgraph.app` |
| `FRONTEND_URL` | prod | — | Public frontend URL for CORS, e.g. `https://mindgraph.app` |
| `ALLOWED_ORIGINS` | prod | — | Comma-separated CORS allowlist, e.g. `https://mindgraph.app,https://www.mindgraph.app` |

## 2. Auth & Admin

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `ADMIN_BYPASS_KEY` | no | `MantraForge2026!` | Master bypass for `/api/admin/verify-totp` — override in prod |
| `ADMIN_TOTP_SECRET` | no | — | TOTP secret for admin bypass (base32). If set, TOTP codes accepted alongside master key |

## 3. AI / OpenAI

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `OPENAI_API_KEY` | yes | — | Server-side only — never expose to frontend. Used for embeddings, GPT-4o-mini, Whisper |
| `OPENAI_EMBEDDING_MODEL` | no | `text-embedding-3-large` | Override for cost tuning (e.g. `text-embedding-3-small`) |
| `OPENAI_CHAT_MODEL` | no | `gpt-4o-mini` | Concept extraction model |
| `OPENAI_WHISPER_MODEL` | no | `whisper-1` | Voice transcription model |

## 4. Email (SMTP via Nodemailer)

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `SMTP_HOST` | no | — | e.g. `smtp.gmail.com` |
| `SMTP_PORT` | no | `587` | |
| `SMTP_USER` | no | — | |
| `SMTP_PASS` | no | — | App-specific password (Gmail) |
| `EMAIL_FROM` | no | — | e.g. `"MindGraph <onboarding@mindgraph.app>"` |

If unset, email verification and password reset fall back to console logging in dev.

## 5. Billing (Polar.sh)

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `POLAR_CLIENT_ID` | prod | — | From Polar.sh developer dashboard |
| `POLAR_CLIENT_SECRET` | prod | — | |
| `POLAR_WEBHOOK_SECRET` | prod | — | `whsec_…` — used to verify webhook signatures with `crypto.timingSafeEqual` |

## 6. Internal Integrations

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `HERMES_INTERNAL_TOKEN` | no | — | Shared secret for `/api/hermes/*` internal bridge. If unset, `/api/hermes/*` returns `500` |
| `ENABLE_LOCAL_AGENT_TAKEOVER` | no | `false` | Dev-only — enables file-based LOCAL_AGENT_TAKEOVER LLM bridge for cloud-agent testing |

## 7. Observability

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `SENTRY_DSN` | no | — | Sentry project DSN (post-MVP) |
| `LOG_LEVEL` | no | `info` | `debug` \| `info` \| `warn` \| `error` |

## 8. `.env.example` (committed)

```bash
# Application
NODE_ENV=development
PORT=3000
DATABASE_URL="postgresql://user:pass@localhost:5432/mindgraph?connection_limit=10&socket_timeout=10000"
BETTER_AUTH_SECRET="CHANGE_ME_USE_openssl_rand_base64_48"
BETTER_AUTH_URL="http://localhost:3000"
FRONTEND_URL="http://localhost:5173"
ALLOWED_ORIGINS="http://localhost:5173"

# Auth & Admin
ADMIN_BYPASS_KEY="MantraForge2026!"
# ADMIN_TOTP_SECRET=""

# AI / OpenAI
OPENAI_API_KEY="sk-proj-..."
# OPENAI_EMBEDDING_MODEL="text-embedding-3-large"
# OPENAI_CHAT_MODEL="gpt-4o-mini"
# OPENAI_WHISPER_MODEL="whisper-1"

# Email (optional in dev)
# SMTP_HOST="smtp.gmail.com"
# SMTP_PORT=587
# SMTP_USER="your-email@gmail.com"
# SMTP_PASS="your-app-password"
# EMAIL_FROM="MindGraph <onboarding@mindgraph.app>"

# Billing (production only)
# POLAR_CLIENT_ID="polar_ci_..."
# POLAR_CLIENT_SECRET="polar_cs_..."
# POLAR_WEBHOOK_SECRET="whsec_..."

# Internal
# HERMES_INTERNAL_TOKEN=""
# ENABLE_LOCAL_AGENT_TAKEOVER=false

# Observability
# SENTRY_DSN=""
LOG_LEVEL=info
```

## 9. Production Checklist (Render)

- [ ] `DATABASE_URL` set to Render managed Postgres internal connection string (faster, no egress)
- [ ] `BETTER_AUTH_SECRET` is 32+ chars, generated with `openssl rand -base64 48`
- [ ] `OPENAI_API_KEY` set as a Render secret env var
- [ ] `POLAR_WEBHOOK_SECRET` set
- [ ] `ALLOWED_ORIGINS` includes production domain
- [ ] `NODE_ENV=production`
- [ ] `ADMIN_BYPASS_KEY` overridden (not the default)
- [ ] No `VITE_*` vars contain secrets (Vite exposes them to the bundle)

## 10. Local Dev Quickstart

```bash
cp .env.example .env
# Edit .env — set DATABASE_URL to local Postgres or use SQLite fallback
openssl rand -base64 48  # copy output to BETTER_AUTH_SECRET
npx prisma migrate dev
npm run db:seed
npm run dev
```

## 11. Vite Frontend Env Vars

Vite exposes any `VITE_*` env var to the browser bundle. MindGraph only uses these for non-secret config:

| Var | Description |
|-----|-------------|
| `VITE_API_URL` | Optional — override API base URL (defaults to same origin) |

No `VITE_OPENAI_API_KEY` — the browser must never see the OpenAI key.

---
*Generated by Mantra Forge. Update `.env.example` whenever this file changes — they must stay in sync.*
