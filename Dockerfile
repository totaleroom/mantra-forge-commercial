# ═══════════════════════════════════════════════════════════
# Mantra Forge v3.0 — 3-Stage Production Dockerfile (Bun 1.4)
# ═══════════════════════════════════════════════════════════

# ── Stage 1: Builder ─────────────────────────────────────────
FROM oven/bun:1-slim AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

RUN bun run build
RUN bun -e "const fs = require('fs'); const path = require('path'); const clientCss = fs.readdirSync('dist/client/assets').filter((f) => f.endsWith('.css')); if (clientCss.length === 0) { console.error('Missing built CSS in dist/client/assets'); process.exit(1); } for (const f of clientCss) { if (fs.statSync(path.join('dist/client/assets', f)).size === 0) { console.error('Empty CSS asset:', f); process.exit(1); } } const serverAssetsDir = 'dist/server/assets'; if (fs.existsSync(serverAssetsDir)) { for (const f of fs.readdirSync(serverAssetsDir)) { if (!f.endsWith('.js')) continue; const content = fs.readFileSync(path.join(serverAssetsDir, f), 'utf8'); const matches = content.match(/\/assets\/[^\s\"'\`]+\.css/g) || []; for (const m of matches) { const target = path.join('dist/client', m); if (!fs.existsSync(target) || fs.statSync(target).size === 0) { console.error('Missing/empty referenced CSS asset:', m, 'from', f); process.exit(1); } } } } console.log('CSS parity verified:', clientCss);"

# ── Stage 2: Production Dependencies ───────────────────────────
FROM oven/bun:1-slim AS prod-deps

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# ── Stage 3: Production Runtime ────────────────────────────────
FROM oven/bun:1-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_URL="file:/app/data/mantra.db"
ENV AUTO_BOOTSTRAP_ADMIN="false"

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/lib ./src/lib
COPY --from=builder /app/src/data ./src/data
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/config ./config

RUN mkdir -p /app/data /app/public/reports && \
  chown -R bun:bun /app/data /app/config /app/public

USER bun

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD bun -e "fetch('http://127.0.0.1:3000/api/health').then((r) => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1));"

EXPOSE 3000

CMD ["bun", "server.ts"]
