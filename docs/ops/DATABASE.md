# Database — SQLite today, Postgres tomorrow

## Current state (source of truth: code)

| Item | Value |
|------|--------|
| ORM | Prisma |
| Provider | **SQLite** (`prisma/schema.prisma` → `provider = "sqlite"`) |
| Default URL | `file:./prisma/dev.db?connection_limit=8&socket_timeout=10000` |
| Local apply | `npx prisma db push` |
| Writes | Use `prisma.$transaction` for concurrent writes (SQLite) |

**Not yet in production CI:** `prisma migrate deploy` requires a `prisma/migrations/` history. The migrate job in `deploy.yml` runs only when `DATABASE_URL` is configured.

## Multi-tenant rule (non-negotiable)

Every query touching workspace-owned data **must** filter by `workspaceId`. Cross-workspace reads are a security incident.

```typescript
await prisma.contextPack.findMany({
  where: { workspaceId: session.workspaceId },
});
```

## Local development

```bash
cp .env.example .env
# Edit BETTER_AUTH_SECRET (openssl rand -hex 32)

npx prisma generate
npx prisma db push
```

If `dev.db` is corrupt:

```bash
rm -f prisma/dev.db
npx prisma db push
```

## Connection limits

| Environment | Guidance |
|-------------|----------|
| Local SQLite | `connection_limit=8` in `DATABASE_URL` (see `.env.example`) |
| Single Node server | Keep pool small; serialize writes with transactions |
| Serverless / many instances | **Migrate to Postgres** — SQLite file locking does not scale |

## Migration path: SQLite → PostgreSQL

### Phase 1 — Prepare (no downtime for dev)

1. Change `provider` in `prisma/schema.prisma`:

   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

2. Review SQLite-specific types (`@db.Text`, etc.) — Prisma maps most cleanly.

3. Create baseline migration:

   ```bash
   export DATABASE_URL="postgresql://user:pass@host:5432/mantra_forge"
   npx prisma migrate dev --name init_postgres
   ```

4. Commit `prisma/migrations/`.

### Phase 2 — Data export (if you have production SQLite)

Options:

- **Small datasets:** JSON export scripts per table with `workspaceId` preserved
- **Render:** attach persistent disk for SQLite **or** provision [Render Postgres](https://render.com/docs/postgresql)
- **Neon / Supabase:** use hosted Postgres + connection string in `DATABASE_URL`

### Phase 3 — Production cutover

1. Set `DATABASE_URL` in hosting (Render env, GitHub `vars.DATABASE_URL`, etc.)
2. Enable migrate job in CI or run manually:

   ```bash
   npx prisma migrate deploy
   ```

3. Remove `prisma db push` from production deploy scripts; use **migrate deploy** only.

### Phase 4 — Operational hardening

| Concern | Postgres approach |
|---------|-------------------|
| Pooling | PgBouncer or Prisma `connection_limit` tuned to instance count |
| Backups | Provider snapshots + `pg_dump` schedule |
| Read replicas | Optional; route analytics queries |
| Row security | App-layer `workspaceId` filters (same as today) |

## Aspirational docs

`ARCHITECTURE.md` and `PRD.md` describe **future** Postgres/RLS patterns. Until `schema.prisma` switches provider, treat **this file + schema** as truth.

## Agent checklist for schema changes

1. Edit `prisma/schema.prisma`
2. `npx prisma generate`
3. `npx prisma db push` (dev) or `migrate dev` (once migrations exist)
4. Grep server routes for missing `workspaceId`
5. `npm run build`
6. Update [docs/agent/TIERS.md](../agent/TIERS.md) if limits change

## Related files

- `prisma/schema.prisma`
- `server/lib/prisma.ts` (if present) or direct `PrismaClient` imports
- `.github/workflows/deploy.yml` — migrate job
- [CI.md](./CI.md)
