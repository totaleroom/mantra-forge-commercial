---
type: DEVOPS
project: MindGraph
skill: Waza
target: Render
---

# MindGraph — Deploy Guide

> Waza-style skill execution steps for deploying MindGraph to Render (managed Postgres + web service). For bare-metal VPS, use `scripts/deploy.sh` (Certbot + Nginx + PM2).

## Skill: Deploy MindGraph to Render

### Outcome Contract
After executing this skill, MindGraph is live at `https://mindgraph.app` (or your Render domain) with:
- Web service running the latest `main`
- Managed Postgres 16 with pgvector enabled
- Daily recall cron running at user-chosen hours
- HTTPS via Render's managed TLS
- Polar.sh webhook receiving subscription events

### Use When
- First production deploy
- Promoting a release branch to production
- Setting up a preview environment for a PR

### Done When
- `https://mindgraph.app/api/health` returns `{ status: 'ok', environment: 'production' }`
- `https://mindgraph.app` loads the React app and a user can sign up
- Daily recall cron appears in Render dashboard with "Next run" in the future
- Polar.sh webhook shows 200 responses in the dashboard

## Execution Steps (Render — recommended)

### 1. Provision infrastructure

1. Create a Render account.
2. **Postgres**: New → PostgreSQL 16. Plan: Starter (1GB, $7/mo). Save the **internal connection string** as `DATABASE_URL_PROD`.
3. **Web Service**: New → Web Service → Connect to the MindGraph repo. Settings:
   - **Runtime**: Node 22
   - **Build Command**: `npm install --legacy-peer-deps --no-audit --no-fund && npm run build`
   - **Start Command**: `npm run start`
   - **Health Check**: `/api/health` (Render uses this for zero-downtime deploys)
   - **Plan**: Starter (512MB, $7/mo) — sufficient for < 100 users

### 2. Enable pgvector

Render Postgres supports pgvector on PostgreSQL 16+ via the `vector` extension:

```bash
# From your local machine, with DATABASE_URL set to the Render external connection string
psql "$DATABASE_URL_PROD" -c "CREATE EXTENSION IF NOT EXISTS vector;"
psql "$DATABASE_URL_PROD" -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
```

Or via Render's Postgres shell in the dashboard.

### 3. Set environment variables (Render dashboard → Environment)

```
NODE_ENV=production
DATABASE_URL=<internal connection string from step 1>
BETTER_AUTH_SECRET=<openssl rand -base64 48>
BETTER_AUTH_URL=https://mindgraph.app
FRONTEND_URL=https://mindgraph.app
ALLOWED_ORIGINS=https://mindgraph.app,https://www.mindgraph.app
OPENAI_API_KEY=<sk-proj-...>
POLAR_CLIENT_ID=<...>
POLAR_CLIENT_SECRET=<...>
POLAR_WEBHOOK_SECRET=<whsec_...>
ADMIN_BYPASS_KEY=<NOT the default — generate one>
LOG_LEVEL=info
```

Mark `BETTER_AUTH_SECRET`, `OPENAI_API_KEY`, `POLAR_*`, `ADMIN_BYPASS_KEY` as **secret** in Render.

### 4. Run migrations

```bash
DATABASE_URL=<internal connection string> npx prisma migrate deploy
DATABASE_URL=<internal connection string> npm run db:seed  # optional — only for demo
```

### 5. Configure the daily recall cron

Render Cron Jobs → New → Cron Job:
- **Schedule**: `0 * * * *` (every hour — the script filters to users whose `dailyRecallHour` matches the current hour)
- **Command**: `npx tsx scripts/daily-recall.ts`
- **Plan**: Starter

### 6. Configure Polar.sh webhook

Polar.sh dashboard → Webhooks → Add endpoint:
- **URL**: `https://mindgraph.app/api/webhooks/polar`
- **Events**: `subscription.created`, `subscription.updated`, `subscription.canceled`
- **Signing secret**: copy to `POLAR_WEBHOOK_SECRET` Render env var

### 7. Configure custom domain (optional)

Render dashboard → Web Service → Settings → Custom Domains → Add `mindgraph.app` and `www.mindgraph.app`. Update DNS:
- `mindgraph.app` → Render's CNAME
- `www.mindgraph.app` → Render's CNAME

Render provisions TLS automatically via Let's Encrypt.

### 8. Verify

```bash
curl https://mindgraph.app/api/health
# { "status": "ok", "environment": "production", "version": "1.0.0" }

# Sign up via the UI; capture a note; trigger daily recall via cron run-now button
```

## Execution Steps (VPS — `scripts/deploy.sh`)

For self-hosting on Ubuntu/Debian:

```bash
sudo bash scripts/deploy.sh --domain mindgraph.example.com --email admin@example.com
```

The script:
1. Installs Node 22, Nginx, Certbot, PM2
2. Clones the repo to `/var/www/mindgraph`
3. Installs deps with `--legacy-peer-deps --no-audit --no-fund`
4. Runs `npm run build` and `prisma migrate deploy`
5. Starts the app under PM2 (`pm2 start "npm run start" --name mindgraph`)
6. Configures Nginx as reverse proxy (`localhost:3001` → `https://mindgraph.example.com`)
7. Provisions Let's Encrypt TLS via Certbot
8. Sets up PM2 systemd unit for boot-time startup
9. Configures ufw firewall (allow 22, 80, 443)

Post-deploy: edit `/var/www/mindgraph/.env` to set production secrets, then `pm2 restart mindgraph`.

## Rollback

### Render
1. Dashboard → Web Service → Deploys
2. Find the previous successful deploy → **Roll back to this deploy**
3. Confirm — Render re-runs the old build's Start Command
4. If schema changed, also roll back the migration: `npx prisma migrate resolve --rolled-back <migration_name>`

### VPS
```bash
cd /var/www/mindgraph
git checkout <previous-commit-sha>
npm install --legacy-peer-deps --no-audit --no-fund
npm run build
npx prisma migrate deploy
pm2 restart mindgraph
```

## Health Check & Monitoring

- `/api/health` returns uptime + version — Render pings this every 60s.
- Render built-in: CPU, memory, response time graphs.
- Post-MVP: Sentry for errors, Langfuse for LLM traces.

## Common Failure Modes

| Symptom | Cause | Fix |
|---------|-------|-----|
| Build fails on Render | Peer dep conflict | Build command uses `--legacy-peer-deps` |
| 502 Bad Gateway on first deploy | Web service started before Postgres was ready | Render handles this via health check; wait 60s |
| `pgvector extension not found` | Postgres 15 or lower | Upgrade to PostgreSQL 16 |
| Polar webhook 401 | `POLAR_WEBHOOK_SECRET` mismatch | Re-copy from Polar dashboard; redeploy |
| Daily recall cron doesn't fire | Schedule in UTC, not local | Set schedule to `0 * * * *` (every hour UTC); filter in script |

---
*Generated by Mantra Forge. Waza skill format — see `.agent/skills/session-orchestration.skill.md` for the framework.*
