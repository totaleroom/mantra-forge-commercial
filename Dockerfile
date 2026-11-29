# ═══════════════════════════════════════════════════════════
# Mantra Forge — Multi-stage Production Dockerfile
# ═══════════════════════════════════════════════════════════

# ── Stage 1: Build ─────────────────────────────────────────
FROM node:20-alpine AS builder

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl libssl1.1 || apk add --no-cache openssl libssl3 || apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install --legacy-peer-deps --ignore-scripts

COPY . .

# Generate Prisma client & build both client and server
RUN npx prisma generate
RUN npm run build:client
RUN npm run build:server

# ── Stage 2: Production Runtime ────────────────────────────
FROM node:20-alpine AS runner

# Install OpenSSL for Prisma
RUN apk add --no-cache openssl libssl1.1 || apk add --no-cache openssl libssl3 || apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Install only production dependencies
COPY package*.json ./
RUN npm install --omit=dev --legacy-peer-deps --ignore-scripts

# Copy built artifacts, Prisma CLI + client, and required config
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

# Health check for Docker & orchestration platforms
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

EXPOSE 3000

# Initialize SQLite schema and run compiled JavaScript server
ENTRYPOINT ["/app/scripts/docker-entrypoint.sh"]
