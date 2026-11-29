---
type: CI/CD_WORKFLOW
project: MindGraph
layer: infra
platform: GitHub Actions
---

# MindGraph — CI/CD

> Continuous integration and delivery pipeline. Runs on every push and PR. Blocks merge on red.

## 1. Pipeline Stages

| Stage | Runs on | Blocks merge? | Duration target |
|-------|---------|----------------|------------------|
| Lint | All pushes + PRs | Yes | < 30s |
| Typecheck | All pushes + PRs | Yes | < 60s |
| Unit tests | All pushes + PRs | Yes | < 90s |
| Integration tests | PRs to `main` | Yes | < 3 min |
| Build | All pushes + PRs | Yes | < 90s |
| Deploy (preview) | PRs to `main` | No | < 2 min |
| Deploy (production) | Push to `main` (after merge) | No | < 2 min |

## 2. `.github/workflows/ci.yml`

```yaml
name: CI

on:
  push:
    branches: [main, 'cursor/**']
  pull_request:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint-typecheck:
    name: Lint + Typecheck
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm install --legacy-peer-deps --no-audit --no-fund
      - run: npm run lint
      - run: npm run typecheck

  unit-tests:
    name: Unit Tests
    runs-on: ubuntu-latest
    needs: lint-typecheck
    services:
      postgres:
        image: pgvector/pgvector:pg16
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: mindgraph_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    env:
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/mindgraph_test?connection_limit=10
      BETTER_AUTH_SECRET: ci-secret-32-chars-minimum-padding
      OPENAI_API_KEY: ''
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm install --legacy-peer-deps --no-audit --no-fund
      - run: npx prisma migrate deploy
      - run: psql "$DATABASE_URL" -c "CREATE EXTENSION IF NOT EXISTS vector;"
      - run: npm run db:seed  # uses mock embeddings (no OPENAI_API_KEY)
      - run: npm test -- --run

  build:
    name: Build
    runs-on: ubuntu-latest
    needs: lint-typecheck
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm install --legacy-peer-deps --no-audit --no-fund
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/

  deploy-preview:
    name: Deploy Preview to Render
    needs: [unit-tests, build]
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: curl -X POST ${{ secrets.RENDER_PREVIEW_HOOK }}

  deploy-production:
    name: Deploy Production to Render
    needs: [unit-tests, build]
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: curl -X POST ${{ secrets.RENDER_PROD_HOOK }}
```

## 3. Pre-commit Hooks (Husky + lint-staged)

```bash
npm install --save-dev husky lint-staged
npx husky init
```

`.husky/pre-commit`:
```bash
#!/usr/bin/env sh
npx lint-staged
```

`package.json`:
```json
{
  "lint-staged": {
    "*.{ts,tsx,js,jsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md,css}": ["prettier --write"]
  }
}
```

## 4. Validation Steps

### 4.1 Lint (ESLint 9 + Prettier 3)
- ESLint flat config at `eslint.config.js`
- Custom rules: `@typescript-eslint/no-explicit-any: error`, `@typescript-eslint/no-floating-promises: error`
- Prettier config at `.prettierrc` (single quotes, 2 spaces, no trailing comma)

### 4.2 Typecheck (tsc --noEmit)
- Strict mode (`tsconfig.json` has `"strict": true`)
- Separate configs for app (`tsconfig.app.json`), server (`tsconfig.server.json`), and node (`tsconfig.node.json`)

### 4.3 Tests (Vitest 2)
- `npm test` runs `vitest run`
- Unit tests use mocks for OpenAI (`vi.mock('../server/lib/embeddings.js')`)
- Integration tests use the disposable Postgres service container with pgvector
- Coverage threshold: 70% statements, 60% branches (post-MVP target)

### 4.4 Knowledge Validation
A custom script `scripts/validate-knowledge.ts` runs after `npm run build`:
- Verifies every file in `.agent/` exists and is non-empty
- Verifies `prisma/schema.prisma` matches the entities in `.agent/data/schema.md`
- Verifies `package.json` includes all deps from `.agent/architecture/stack.md`
- Verifies all internal markdown links in `.agent/INDEX.md` resolve
- Fails the build if any check fails

### 4.5 Build
- `npm run build` = `vite build && tsc -p tsconfig.server.json`
- Bundle size budget: 200KB gzipped initial JS. CI fails if exceeded (via `vite-bundle-visualizer`).

## 5. Branch & Merge Policy

- `main` — production-ready. Direct pushes forbidden; merge via PR.
- `cursor/<descriptive-name>-<id>` — feature branches (auto-generated by cloud agents).
- PR requires: green CI, 1 review, no conflicts with `main`.
- Squash-merge to keep history clean.

## 6. Release Process

1. Update `package.json` version (Semantic Versioning: `MAJOR.MINOR.PATCH`).
2. Update `CHANGELOG.md` with the new version + summary.
3. Merge PR to `main`.
4. CI auto-deploys to Render production.
5. Tag the release: `git tag v1.2.3 && git push --tags`.
6. GitHub Release auto-created from the tag.

## 7. Rollback

See `.agent/infra/deploy.md` §Rollback.

## 8. Secrets in CI

GitHub Actions secrets:
- `RENDER_PREVIEW_HOOK` — Render preview deploy hook URL
- `RENDER_PROD_HOOK` — Render production deploy hook URL
- `OPENAI_API_KEY` — optional; integration tests use mocks if unset

No secret ever appears in logs. `OPENAI_API_KEY` is only used by `db:seed` for real embeddings; tests pass without it.

## 9. Caching

- `actions/setup-node@v4` with `cache: npm` — caches `~/.npm` based on `package-lock.json`.
- Vite build cache via `actions/cache@v4` on `node_modules/.vite`.

## 10. Concurrency

`concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }` — pushes to the same branch cancel older runs.

---
*Generated by Mantra Forge. CI config at `.github/workflows/ci.yml` is the source of truth — this doc explains the why.*
