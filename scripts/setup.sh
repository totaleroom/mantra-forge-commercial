#!/bin/bash
# ═══════════════════════════════════════════════════════════
# Mantra Forge — First-time Setup Script (macOS/Linux)
# ═══════════════════════════════════════════════════════════

set -e

echo ""
echo "🔥 Mantra Forge — Setup"
echo "═══════════════════════════════════════"
echo ""

# 1. Check Node.js version
NODE_VERSION=$(node -v 2>/dev/null || echo "none")
if [ "$NODE_VERSION" = "none" ]; then
  echo "❌ Node.js is not installed. Please install Node.js 20+ first."
  exit 1
fi
echo "✅ Node.js: $NODE_VERSION"

# 2. Copy environment file if missing
if [ ! -f .env ]; then
  if [ -f .env.production.example ]; then
    cp .env.production.example .env
    echo "✅ Created .env from production template"
    echo "   ⚠️  Please edit .env with your real credentials before starting."
  else
    cp .env.example .env
    echo "✅ Created .env from example template"
  fi
else
  echo "✅ .env already exists"
fi

# 3. Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm ci --legacy-peer-deps
echo "✅ Dependencies installed"

# 4. Generate Prisma client
echo ""
echo "🗄️  Generating Prisma client..."
npx prisma generate
echo "✅ Prisma client generated"

# 5. Push database schema (development only)
if grep -q "file:./dev.db" .env 2>/dev/null; then
  echo ""
  echo "🗄️  Pushing schema to local SQLite..."
  npx prisma db push
  echo "✅ Database schema synced"
else
  echo ""
  echo "ℹ️  Using remote database. Run 'npm run db:migrate' to deploy migrations."
fi

echo ""
echo "═══════════════════════════════════════"
echo "✅ Setup complete!"
echo ""
echo "Available commands:"
echo "  npm run dev          — Start both frontend & backend (development)"
echo "  npm run dev:client   — Start Vite frontend only"
echo "  npm run dev:server   — Start Hono backend only"
echo "  npm run build        — Build both client & server for production"
echo "  npm run start        — Run production server"
echo "  npm run db:studio    — Open Prisma Studio (database browser)"
echo ""
