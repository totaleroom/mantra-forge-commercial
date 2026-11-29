# Deploying Mantra Forge on Dokploy (`https://mantraroom.my.id`)

This guide explains how to deploy Mantra Forge in Dokploy on this VPS (`119.28.107.20`) and connect the domain `https://mantraroom.my.id` with a fresh, empty user database.

## 1. Prerequisites
- DNS A record for `mantraroom.my.id` points to `119.28.107.20` (verified).
- Dokploy + Traefik are running on ports `80`, `443`, and `3000`.
- Mantra Forge code on branch `feat/mcp-streamable-http` (or merged to `main`) is pushed to GitHub (`https://github.com/totaleroom/mantra-forge2K.git`).

## 2. Create Application in Dokploy
1. Open the Dokploy dashboard on port `3000`.
2. Create or select a Project, then click **Create Service -> Application**.
3. **Source**:
   - Provider: **GitHub**
   - Repository: `totaleroom/mantra-forge2K`
   - Branch: `feat/mcp-streamable-http` (or `main` after merging)
   - Build Type: **Dockerfile** (`Dockerfile`)
   - Do **not** bind host port `3000` (Traefik routes internally to container port `3000`).

## 3. Configure Persistent Volume (SQLite)
In **Mounts / Volumes**, add one persistent volume:
- Type: **Volume Mount**
- Volume Name: `mantra_db_data`
- Mount Path (in container): `/app/data`

Container boot (`scripts/docker-entrypoint.sh`) automatically creates `/app/data` and runs `prisma db push --skip-generate` against `DATABASE_URL` before starting Node.

## 4. Configure Environment Variables in Dokploy
Generate a secure 32-byte secret on the VPS:
```bash
openssl rand -hex 32
```

Paste these environment variables in Dokploy **Environment**:
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=file:/app/data/mantra.db?connection_limit=8&socket_timeout=10000
BETTER_AUTH_SECRET=<paste-openssl-rand-hex-32-output>
BETTER_AUTH_URL=https://mantraroom.my.id
PUBLIC_SITE_URL=https://mantraroom.my.id
ALLOWED_ORIGINS=https://mantraroom.my.id
TRUSTED_ORIGINS=https://mantraroom.my.id
AUTO_BOOTSTRAP_ADMIN=false
SUPERADMIN_EMAILS=yuradhyan@gmail.com
```

Notes:
- `AUTO_BOOTSTRAP_ADMIN=false` prevents automatic creation of `admin@mantra.com`.
- After deploying, register a fresh account in `https://mantraroom.my.id` using an email listed in `SUPERADMIN_EMAILS` so it automatically receives admin/team privileges.

## 5. Connect Domain `https://mantraroom.my.id`
1. Open the **Domains** tab of the application in Dokploy.
2. Click **Add Domain**:
   - Host: `mantraroom.my.id`
   - Container Port: `3000`
   - HTTPS: **Enabled**
   - Certificate Provider: **Let's Encrypt**
3. Click **Deploy** and wait for the build to finish.
4. Verify live health:
   ```bash
   curl -fsS https://mantraroom.my.id/api/health
   ```

## 6. Resetting All Accounts on an Existing Deployment
If you ever need to wipe all users, sessions, workspaces, and context packs inside a running Dokploy container:
1. Open **Terminal** on the Mantra Forge application in Dokploy (or `docker exec -it <container> sh`).
2. Run:
   ```bash
   npx tsx scripts/reset-accounts.ts --yes
   ```
   (Or `npm run db:reset-accounts -- --yes` when devDependencies are installed.)

## 7. Pushing Local Changes Before Deploying
When you have reviewed the local diff and are ready to push:
```bash
cd /home/dev/projects/mantra-forge2K
git status --short
git add Dockerfile docker-compose.yml scripts/docker-entrypoint.sh scripts/reset-accounts.ts server/lib/bootstrapAdmin.ts package.json docs/ops/DOKPLOY_DEPLOY.md tests/bootstrapAdmin.test.ts
git commit -m "chore(deploy): configure Dokploy entrypoint, mantraroom.my.id defaults, and account reset"
git push origin feat/mcp-streamable-http
```
