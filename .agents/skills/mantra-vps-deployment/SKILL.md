---
name: mantra-vps-deployment
description: "Executes a fully automated, agentic end-to-end production deployment of Mantra Forge on an Ubuntu/Debian VPS. Handles Env Injection, SQLite/Prisma prep, Production Build, PM2 Process Management, and Nginx/Certbot SSL."
---

# Agentic Mantra Forge VPS Deployment Skill

This skill is designed for an AI Agent to execute an autonomous deployment of Mantra Forge on a fresh or existing Linux VPS (Ubuntu/Debian).

## Trigger Phrase
When the user says something like:
> "Tolong pull repo ini dan deploy, buat aplikasi ini dapat diakses public, dapat hidup dengan domain yang tersedia, dengan jaringan https, jalankan server hidupkan ini di vps, atur databasenya..."

## Prerequisites Check (Agent Must Verify)
Before executing, the Agent must confirm:
1. It is running on a Linux OS (VPS).
2. It has Root / Sudo access.
3. The user has provided the TARGET DOMAIN and any required API KEYS (e.g., Better-Auth Secret).

---

## 🛠️ Execution Pipeline (Agent Instructions)

Execute these steps sequentially in the terminal. **Do not stop unless an error occurs.**

### Step 1: System & Dependency Preparation
Ensure Node.js, Nginx, Certbot, and PM2 are installed.
```bash
sudo apt-get update
sudo apt-get install -y curl nginx certbot python3-certbot-nginx sqlite3
# Ensure Node 20+
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
# Install PM2 globally
sudo npm install -g pm2
```

### Step 2: Repository Setup
Pull the repository (or navigate to it if already cloned) and install dependencies.
```bash
# Navigate to the workspace
npm ci || npm install
```

### Step 3: Environment Configuration (.env)
Use sed or write commands to create `.env` based on user-provided keys.
```bash
cp .env.example .env
# Agent: Automatically replace placeholders in .env with provided keys
# Example:
# sed -i 's/BETTER_AUTH_SECRET=.*/BETTER_AUTH_SECRET="<GENERATED_OR_PROVIDED_SECRET>"/g' .env
# sed -i 's/BETTER_AUTH_URL=.*/BETTER_AUTH_URL="https:\/\/<TARGET_DOMAIN>"/g' .env
```

### Step 4: Database Preparation
Generate Prisma client and apply migrations to the production SQLite database.
```bash
npx prisma generate
# For SQLite, push the schema directly
npx prisma db push
```

### Step 5: Production Build & Memory Optimization
Build the Vite frontend and Hono backend.
```bash
# Force memory limits if needed
NODE_OPTIONS="--max-old-space-size=2048" npm run build
```

### Step 6: Process Management (PM2)
Start the application using PM2 so it stays alive 24/7.
```bash
# Stop existing instance if it exists
pm2 stop mantra-forge || true
pm2 delete mantra-forge || true

# Start the production server on port 3000 (default PORT in .env)
pm2 start npm --name "mantra-forge" -- run start

# Save PM2 list so it restarts on VPS reboot
pm2 save
pm2 startup
```

### Step 7: Nginx Reverse Proxy & SSL Setup
Configure Nginx to route traffic to PM2 (port **3000**, or `$PORT` from `.env`) and secure it with Let's Encrypt.
```bash
# 1. Create Nginx config
cat << 'EOF' | sudo tee /etc/nginx/sites-available/mantra-forge
server {
    listen 80;
    server_name <TARGET_DOMAIN>;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        
        # SSE support
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
    }
}
EOF

# 2. Enable Site
sudo ln -s /etc/nginx/sites-available/mantra-forge /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default || true
sudo nginx -t
sudo systemctl restart nginx

# 3. Procure SSL via Certbot (Agent: Ensure Domain points to Server IP first!)
sudo certbot --nginx -d <TARGET_DOMAIN> --non-interactive --agree-tos -m admin@<TARGET_DOMAIN>
```

---

## 🛑 Post-Deployment
After executing Step 7, the Agent must inform the user:
1. Deployment is complete.
2. The site is live at `https://<TARGET_DOMAIN>`.
3. Provide the PM2 logs command (`pm2 logs mantra-forge`) for debugging.

## Co-hosting Hermes Agent (optional)

If the same VPS also runs [Hermes Agent](https://github.com/NousResearch/hermes-agent) for personal automation (Telegram, MCP tools, Uteke memory), **do not** install Hermes under `/opt/mantra-forge`. Use a dedicated `hermes` OS user and keep stacks isolated.

**Full runbook:** [`docs/ops/VPS_HERMES_RUNBOOK.md`](../../docs/ops/VPS_HERMES_RUNBOOK.md) — gateway systemd, Uteke Docker bind fix, dual-layer memory, Crawl4AI scripts.
