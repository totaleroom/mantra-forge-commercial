# ═══════════════════════════════════════════════════════════
# Mantra Forge — Multi-stage Production Dockerfile
# Ready for Debian 13 VPS + Dokploy / Docker Compose
# ═══════════════════════════════════════════════════════════

# ── Stage 1: Build ─────────────────────────────────────────
FROM node:22-bookworm-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
COPY prisma ./prisma/

RUN npm install --legacy-peer-deps --ignore-scripts

COPY . .

RUN npx prisma generate
RUN npm run build:client
RUN npm run build:server

# ── Stage 2: Production Runtime ────────────────────────────
FROM node:22-bookworm-slim AS runner

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package.json ./
RUN npm install --omit=dev --legacy-peer-deps --ignore-scripts

COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/config ./config
COPY --from=builder /app/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh

RUN mkdir -p /app/data && chmod +x /app/scripts/docker-entrypoint.sh

ENV DATABASE_URL="file:/app/data/mantra.db?connection_limit=8&socket_timeout=10000"
ENV AUTO_BOOTSTRAP_ADMIN="false"

# Adaptive healthcheck (returns 200 for healthy/degraded, 503 if DB unreachable)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

EXPOSE 3000

ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
