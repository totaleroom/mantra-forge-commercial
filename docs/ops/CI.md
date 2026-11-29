# CI/CD — GitHub Actions

Mantra Forge uses **GitHub Actions** for validation on every push/PR and optional production deploy.

## Workflows

| File | Trigger | Purpose |
|------|---------|---------|
| `.github/workflows/deploy.yml` | `push` to `main`, `workflow_dispatch` | Lint, typecheck, build, Cloudflare Pages, Docker GHCR, migrate job |
| `.github/workflows/knowledge-validation.yml` | `push`/`pull_request` to `main` | Prisma validate/generate + full build |

## Local parity (run before push)

```bash
npm run lint
npm run typecheck
npm run build
```

## Required env in CI

Workflows set:

```yaml
DATABASE_URL: file:./prisma/dev.db
```

And create an empty SQLite file before `prisma validate`:

```bash
touch prisma/dev.db
```

**Why:** Prisma validates the schema against `DATABASE_URL` even when no queries run.

## Job breakdown (`deploy.yml`)

```mermaid
flowchart LR
  subgraph validate [validate]
    L[lint]
    T[typecheck]
  end
  subgraph build [build]
  BC[build:client]
  end
  subgraph deploy [deploy]
  CF[Cloudflare Pages]
  DK[Docker GHCR]
  MG[migrate]
  end
  validate --> build --> deploy
```

### validate

- `npm ci --legacy-peer-deps`
- `npm run lint`
- `npm run typecheck`

### build:client

- `npm run build:client` → `dist/`

### deploy-cloudflare

- **Needs:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- Installs Wrangler with `NPM_CONFIG_LEGACY_PEER_DEPS=true` (peer conflict workaround)
- `npx wrangler pages deploy dist --project-name=mantra-forge`

### deploy-docker

- Builds `Dockerfile`, pushes to `ghcr.io/<owner>/mantra-forge`
- Image name uses **lowercase** repository: `toLower(github.repository)`

### migrate

- Runs only when `vars.DATABASE_URL` is set in GitHub **repository variables**
- `npx prisma migrate deploy`
- **Today:** repo uses `prisma db push` locally; `prisma/migrations/` may be empty — see [DATABASE.md](./DATABASE.md)

## Secrets & variables checklist

| Name | Type | Used for |
|------|------|----------|
| `CLOUDFLARE_API_TOKEN` | Secret | Pages deploy |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Pages deploy |
| `DATABASE_URL` | Variable (optional) | Production migrate job |
| `GITHUB_TOKEN` | Auto | GHCR push |

## Common CI failures (fixed in repo)

| Error | Fix |
|-------|-----|
| Prisma `DATABASE_URL` missing | Set in workflow env + `touch prisma/dev.db` |
| ESLint errors in `examples/` | `examples/**` ignored in `eslint.config.js` |
| Wrangler `ERESOLVE` peer deps | `NPM_CONFIG_LEGACY_PEER_DEPS=true` |
| GHCR `repository name must be lowercase` | `toLower(github.repository)` in workflow |

## Render / VPS (outside GHA)

- **Render:** `render.yaml` at repo root
- **VPS (Mantra Forge):** `sudo bash scripts/deploy.sh --domain <domain> --email <email>`
- **VPS (Hermes co-host):** [`VPS_HERMES_RUNBOOK.md`](./VPS_HERMES_RUNBOOK.md) — Telegram gateway, Uteke MCP, Crawl4AI, separation from `/opt/mantra-forge`
- Skill: `.agents/skills/mantra-vps-deployment/SKILL.md`

## Agent checklist after changing CI

1. Edit workflow YAML
2. Run same commands locally
3. Document new secrets in this file + `.env.example`
4. Update [docs/agent/README.md](../agent/README.md) if agent onboarding changes
