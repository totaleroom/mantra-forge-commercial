# Mantra Forge

**Mantra Forge** is a spec-first AI workspace and context-pack generator that turns product ideas into structured, deterministic **Agent Context Packs** (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*`, Prisma schemas, build-order playbooks, and interactive UI blueprints) ready for Cursor, Windsurf, Claude Code, Cline, and MCP-compatible coding agents.

---

## Key Capabilities

- **Unified Studio V3 (`/studio`)**: Single 4-mode workflow — **1. Brief & Stack**, **2. Blueprint & IR**, **3. Context Pack & Code**, and **4. Preview & Handoff** (with sandboxed `srcDoc` preview, ZIP export, and live MCP bridge).
- **Interactive Landing & Demo (`/`)**: First-touch interactive showcase with 1-click preset demos (`SaaS CRM`, `Fintech Ledger`, `AI Knowledge Base`) that launch straight into Studio.
- **Public Documentation Portal (`/docs`)**: Built-in searchable docs covering workflows, MCP setup, and security architecture.
- **Hardened Multi-Tenant Auth (`/auth`)**: Better-Auth HMAC-SHA256 `HttpOnly` cookie sessions, dynamic reverse-proxy `trustedOrigins`, optional GitHub OAuth + SMTP verification/reset, workspace-scoped isolation, and one-time **First-Run Admin Claim** for fresh VPS deployments.
- **Payment Gateway Ready**: Built-in support for **Mayar.id** (Indonesia QRIS / VA / E-Wallet) and **Polar.sh** (Global MoR), with timing-safe webhook verification, replay protection, and clean provider routing.
- **Adaptive Healthcheck, Logs, Bug Trap & Diagnostics**:
  - `GET /api/health` automatically detects where it is deployed (**Debian 13 / Trixie**, Alpine, Docker, Dokploy/Traefik, Coolify, Cloud Run, systemd, local), checks SQLite WAL latency, storage writability, host/process memory, auth secret readiness, payment gateway status, and Bug Trap error rate.
  - Built-in **Settings -> Health & Diagnostics** and **Settings -> Logs & Bug Trap** panels with 1-click end-to-end **Client -> Server Bug Trap verification**, ring-buffer event viewer, JSON diagnostics export, and retention pruning.

---

## Architecture Overview

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, CodeMirror 6, Framer Motion, Lucide |
| **Backend** | Hono (`@hono/node-server`), TypeScript, Zod |
| **Database** | SQLite (WAL mode) via Prisma ORM 5 + serialized write queue (`enqueueWrite`) |
| **Authentication** | Better-Auth (Email/Password, GitHub OAuth, TOTP MFA, HMAC-SHA256 `HttpOnly` cookies) |
| **Agent Integration** | Streamable HTTP MCP (`/mcp`), SSE MCP, ACP Protocol, ZIP Pack Exporter |
| **Billing / Webhooks** | Mayar.id (`/api/webhooks/mayar`) & Polar.sh (`/api/webhooks/polar`) |
| **Observability** | Adaptive `/api/health`, `/api/system/diagnostics`, `/api/events/client`, in-memory ring buffer + SQLite `SystemEvent` |

### Application Routes

- `/` — Landing page & interactive demo launcher
- `/studio` — Unified Studio V3 workspace
- `/docs` — Public documentation portal
- `/auth` — Sign In / Sign Up & account recovery
- `/api/health` — Public adaptive healthcheck (`200` healthy/degraded, `503` unhealthy)
- `/api/system/diagnostics` — Detailed adaptive probes & ring-buffer events (full host/DB paths unlocked for superadmin)
- `/api/auth/diagnostics` — Non-secret authentication & first-run admin readiness check
- `/api/events/client` — Rate-limited client Bug Trap ingestion endpoint

---

## Local Development Quickstart

### Prerequisites

- **Node.js 22 LTS** (or >= 20)
- **npm 10+**

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/<your-org>/mantra-forge.git
cd mantra-forge

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Initialize SQLite database & generate Prisma client
npx prisma db push && npx prisma generate

# 5. Build frontend bundle (optional; enables preview directly on port 3000)
npm run build

# 6. Start dev server (Hono API + SPA on :3000, Vite HMR dev server on :5173)
npm run dev
```

Open `http://localhost:3000` (or `http://localhost:5173` for Vite HMR).

---

## Environment Variables

Copy `.env.example` to `.env` and configure the keys needed for your deployment:

| Variable | Required in Prod | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | Set to `production` on VPS |
| `PORT` | No | Listening port (default `3000`) |
| `DATABASE_URL` | Yes | `file:/app/data/mantra.db` (Docker/Dokploy) or `file:./dev.db` (local/manual) |
| `BETTER_AUTH_SECRET` | **Yes** | 32+ char random secret (`openssl rand -hex 32`). Server refuses to start in production without it. |
| `BETTER_AUTH_URL` | **Yes** | Canonical public HTTPS URL, e.g. `https://forge.yourdomain.com` |
| `PUBLIC_SITE_URL` | Yes | Canonical site URL for metadata, links, and redirects |
| `FRONTEND_URL` | No | Checkout redirect base URL (falls back to `PUBLIC_SITE_URL` / `BETTER_AUTH_URL`) |
| `TRUSTED_ORIGINS` | Recommended | Comma-separated allowed auth origins, e.g. `https://forge.yourdomain.com` |
| `ALLOWED_ORIGINS` | Recommended | Comma-separated allowed CORS origins |
| `SETTINGS_ENCRYPTION_KEY` | Optional | Separate AES key for stored BYOK keys (defaults to `BETTER_AUTH_SECRET`) |
| `SUPERADMIN_EMAILS` | Optional | Comma-separated superadmin emails |
| `DOKPLOY` | Optional | Set `true` in Dokploy for explicit platform tagging in `/api/health` |
| `MAYAR_API_KEY` | Optional | Enables Mayar.id IDR billing |
| `MAYAR_WEBHOOK_SECRET` | With Mayar | Shared secret verified via `X-Mayar-Secret` or `Authorization: Bearer` |
| `MAYAR_SANDBOX` | Optional | `true` to test against Mayar sandbox API |
| `POLAR_ACCESS_TOKEN` | Optional | Enables Polar.sh USD billing (when `MAYAR_API_KEY` is empty) |
| `POLAR_WEBHOOK_SECRET` | With Polar | Standard Webhook signing secret (`whsec_...`) |
| `POLAR_PRO_PRODUCT_ID` / `POLAR_TEAM_PRODUCT_ID` | With Polar | Polar product IDs for Pro and Team tiers |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Optional | Transactional SMTP for verification & password reset emails |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional | Enables GitHub OAuth sign-in |

---

## Deployment on Debian 13 (Trixie) VPS

Mantra Forge is tested and packaged specifically for **Debian 13 (Trixie)** VPS environments, supporting both **Dokploy (Docker + Traefik)** and **Manual Bare-Metal (Node.js 22 + systemd + Nginx/Caddy)**.

---

### Option A: Deploy with Dokploy on Debian 13 (Recommended)

#### 1. Prepare Debian 13 VPS & Install Dokploy

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw sqlite3
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 3000/tcp   # Dokploy dashboard (restrict or close after attaching domain)
sudo ufw enable

# Install Dokploy (official installer)
curl -sSL https://dokploy.com/install.sh | sh
```

#### 2. Create Application in Dokploy

1. Open Dokploy Dashboard -> **Projects** -> **Create Service** -> **Application** (or **Compose** using `docker-compose.yml`).
2. Connect your GitHub repository and select branch `main`.
3. **Build Type**: Choose **Dockerfile** (uses root `/Dockerfile`, multi-stage `node:22-bookworm-slim` with built-in `/api/health` Docker `HEALTHCHECK`).
4. **Domain & HTTPS**:
   - Add your domain (e.g. `forge.yourdomain.com`), Container Port `3000`, enable **HTTPS / Let's Encrypt**.
   - Traefik automatically forwards `X-Forwarded-Proto: https` and `X-Forwarded-Host`, which Mantra Forge's auth cookies and adaptive healthcheck detect automatically.
5. **Persistent Volume (CRITICAL for SQLite)**:
   - Go to **Advanced -> Mounts -> Add Volume**
   - Volume Name: `mantra-forge-data`
   - Mount Path: `/app/data`
6. **Environment Variables** (in Dokploy -> **Environment**):

```env
NODE_ENV=production
PORT=3000
DOKPLOY=true
APP_DOMAIN=forge.yourdomain.com
DATABASE_URL=file:/app/data/mantra.db
BETTER_AUTH_SECRET=<output-of-openssl-rand-hex-32>
BETTER_AUTH_URL=https://forge.yourdomain.com
PUBLIC_SITE_URL=https://forge.yourdomain.com
FRONTEND_URL=https://forge.yourdomain.com
TRUSTED_ORIGINS=https://forge.yourdomain.com
ALLOWED_ORIGINS=https://forge.yourdomain.com
```

7. Click **Deploy**. The container entrypoint (`scripts/docker-entrypoint.sh`) automatically ensures `/app/data`, runs `prisma db push --skip-generate`, and boots `dist-server/server/index.js` on port `3000`.

#### 3. Verify Dokploy Deployment

```bash
curl -s https://forge.yourdomain.com/api/health | jq .
```

You should see `"status": "ok"`, `"inDocker": true`, `"tlsActive": true`, `"proxyDetected": true`, and `"platform": "Dokploy / Traefik Docker VPS (Debian ...)"`.

---

### Option B: Manual Deployment on Debian 13 (Node.js 22 + systemd + Nginx/Caddy)

#### 1. Install System Dependencies & Node.js 22 LTS

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential sqlite3 nginx certbot python3-certbot-nginx ufw

# Install Node.js 22 LTS via NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v && npm -v
```

#### 2. Create Service User & Clone App

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin mantra
sudo mkdir -p /opt/mantra-forge /opt/backups/mantra-forge
sudo chown -R mantra:mantra /opt/mantra-forge /opt/backups/mantra-forge

sudo -u mantra git clone https://github.com/<your-org>/mantra-forge.git /opt/mantra-forge
cd /opt/mantra-forge
```

#### 3. Configure `.env`, Build & Initialize Database

```bash
sudo -u mantra cp .env.example .env
# Generate a strong secret
openssl rand -hex 32
sudo -u mantra nano .env
```

Set at minimum:

```env
NODE_ENV=production
PORT=3000
DATABASE_URL="file:/opt/mantra-forge/prisma/prod.db"
BETTER_AUTH_SECRET="<64-char-hex-from-openssl>"
BETTER_AUTH_URL="https://forge.yourdomain.com"
PUBLIC_SITE_URL="https://forge.yourdomain.com"
FRONTEND_URL="https://forge.yourdomain.com"
TRUSTED_ORIGINS="https://forge.yourdomain.com"
ALLOWED_ORIGINS="https://forge.yourdomain.com"
```

Then install, push schema, and compile:

```bash
sudo -u mantra chmod 600 /opt/mantra-forge/.env
sudo -u mantra npm ci
sudo -u mantra npx prisma generate
sudo -u mantra npx prisma db push
sudo -u mantra npm run build
```

#### 4. Create `systemd` Service

Create `/etc/systemd/system/mantra-forge.service`:

```ini
[Unit]
Description=Mantra Forge Web & API Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=mantra
Group=mantra
WorkingDirectory=/opt/mantra-forge
EnvironmentFile=/opt/mantra-forge/.env
ExecStart=/usr/bin/node /opt/mantra-forge/dist-server/server/index.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=/opt/mantra-forge/prisma /tmp
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now mantra-forge
sudo systemctl status mantra-forge
curl -s http://127.0.0.1:3000/api/health
```

#### 5. Reverse Proxy & TLS (Nginx + Certbot)

Create `/etc/nginx/sites-available/mantra-forge`:

```nginx
server {
    listen 80;
    server_name forge.yourdomain.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }
}
```

Enable site and provision SSL:

```bash
sudo ln -s /etc/nginx/sites-available/mantra-forge /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d forge.yourdomain.com
```

*(Prefer Caddy? A 3-line Caddyfile with `forge.yourdomain.com { reverse_proxy 127.0.0.1:3000 }` automatically handles HTTPS and `X-Forwarded-*` headers.)*

#### 6. Automated Daily SQLite WAL Backups

Mantra Forge includes `scripts/backup-sqlite.sh` using safe online `sqlite3 .backup` with 14-day retention:

```bash
sudo crontab -u mantra -e
# Run daily at 03:00 WIB / server time
0 3 * * * BACKUP_DIR=/opt/backups/mantra-forge /opt/mantra-forge/scripts/backup-sqlite.sh >> /var/log/mantra-backup.log 2>&1
```

---

## First-Run Admin Claim & Auth Setup

1. After deploying to your VPS, visit `https://forge.yourdomain.com/auth` and register your owner account.
2. Open `/studio` -> **Settings** -> **Akun & Billing**.
3. If no admin account exists yet in the database (and `ADMIN_BYPASS_KEY` is not set), a **Klaim Superadmin Pertama** card appears automatically.
4. Click **Klaim Superadmin** — this runs an atomic SQLite transaction (`POST /api/auth/claim-admin`) that promotes your account and **permanently locks** the claim endpoint so no other visitor can ever claim it.
5. Alternatively, pre-configure `SUPERADMIN_EMAILS="you@yourdomain.com"` in your environment variables.

---

## Payment Gateway Integration

Mantra Forge ships ready for zero-downtime payment gateway activation. Check readiness live inside **Settings -> Akun & Billing** or **Settings -> Health & Diagnostics** (`GET /api/billing/status`).

### Option 1: Mayar.id (Indonesia — QRIS, Virtual Account, E-Wallet, Cards)

1. Create an account at [mayar.id](https://mayar.id) and generate an API key.
2. Set environment variables:
   ```env
   MAYAR_API_KEY="your-mayar-api-key"
   MAYAR_SANDBOX="false"
   MAYAR_WEBHOOK_SECRET="<generate-random-secret>"
   MAYAR_MERCHANT_ID="optional-merchant-id"
   MAYAR_PRO_PRICE_IDR="149000"
   MAYAR_TEAM_PRICE_IDR="499000"
   ```
3. In Mayar Dashboard -> Webhooks, point webhook delivery to:
   `https://forge.yourdomain.com/api/webhooks/mayar`
   and send your `MAYAR_WEBHOOK_SECRET` via `X-Mayar-Secret` or `Authorization: Bearer <secret>`.
4. See `docs/ops/MAYAR_QUICKSTART.md` and `docs/ops/MAYAR_BILLING.md` for full testing details.

### Option 2: Polar.sh (Global Cards / Merchant of Record)

1. Create Pro and Team products on [polar.sh](https://polar.sh).
2. Set environment variables (leave `MAYAR_API_KEY` empty):
   ```env
   POLAR_ACCESS_TOKEN="polar_oat_..."
   POLAR_PRO_PRODUCT_ID="prod_..."
   POLAR_TEAM_PRODUCT_ID="prod_..."
   POLAR_WEBHOOK_SECRET="whsec_..."
   ```
3. Configure Polar Webhook URL:
   `https://forge.yourdomain.com/api/webhooks/polar` (verified with timing-safe HMAC-SHA256 + 5-minute replay protection).

### Adding Custom Gateways (Midtrans, Xendit, Stripe, Tripay)

The billing architecture separates checkout creation (`server/routes/billing.ts`), webhook verification (`server/routes/webhooks.ts`), and tier activation (`server/lib/billingTier.ts` -> `applySubscriptionToUser()`). To attach another provider:
1. Add a provider helper under `server/lib/<provider>.ts`.
2. Wire checkout creation in `server/routes/billing.ts`.
3. Add a signature-verified webhook route in `server/routes/webhooks.ts` calling `applySubscriptionToUser(email, tier, status)`.
4. Expose readiness in `getPaymentGatewayReadiness()` inside `server/routes/system.ts` so `/api/health` and the Diagnostics UI monitor it automatically.

---

## Adaptive Healthcheck, Logs & Bug Trap Monitoring

### 1. Adaptive Healthcheck Endpoint (`GET /api/health`)

Every deployment target can point its healthcheck directly at `GET /api/health` (returns HTTP `200` when `healthy`/`degraded`, HTTP `503` when any critical probe fails):

- **Docker / Dokploy**: Built into `/Dockerfile` and `/docker-compose.yml`.
- **Uptime Kuma / Better Stack / Pingdom**: Monitor `https://forge.yourdomain.com/api/health` expecting HTTP `200` and `"status":"ok"`.

The response automatically adapts to its environment and includes:
- `platform` & `distro` (reads `/etc/os-release`, Docker cgroups, systemd `INVOCATION_ID`, Traefik/Nginx/Cloudflare proxy headers)
- `probes`: `database` (SQLite WAL mode + query latency), `storage` (write permissions), `memory` (process RSS & host RAM %), `auth` (secret & TLS state), `paymentGateway` (Mayar/Polar/Sandbox), and `bugTrap` (errors in last 1h & ring buffer size)

### 2. In-App Diagnostics & Bug Trap Panels

Open **Studio -> Settings**:
- **Health & Diagnostics**: Live environment banner, 6 adaptive probe cards, Auth & Payment readiness cards, 1-click refresh, and 1-click JSON diagnostic snapshot export.
- **Logs & Bug Trap**:
  - Global browser capture (`window.onerror`, `unhandledrejection`, React `ErrorBoundary`) forwards reports to `POST /api/events/client` -> in-memory 100-event ring buffer + SQLite `SystemEvent` table.
  - Click **Uji Bug Trap** to run an end-to-end Client -> Server verification probe and inspect it immediately under **Server Events**.
  - Click **Perf Snapshot** to record heap/navigation metrics.
  - Superadmins can filter, search, and prune historical logs (>30 days) directly from the UI.

---

## Verification & Quality Checks

```bash
npm run lint        # ESLint check
npm run typecheck   # TypeScript check
npm test            # Vitest automated suite
npm run build       # Production Vite client + TypeScript server build
```

---

## License

MIT — see [`LICENSE`](LICENSE).
