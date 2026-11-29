# ═══════════════════════════════════════════════════════════
# Mantra Forge — First-time Setup Script (Windows PowerShell)
# ═══════════════════════════════════════════════════════════

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "🔥 Mantra Forge — Setup" -ForegroundColor Cyan
Write-Host "═══════════════════════════════════════" -ForegroundColor DarkGray
Write-Host ""

# 1. Check Node.js
try {
    $nodeVersion = node -v
    Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js is not installed. Please install Node.js 20+ first." -ForegroundColor Red
    exit 1
}

# 2. Copy environment file if missing
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.production.example") {
        Copy-Item ".env.production.example" ".env"
        Write-Host "✅ Created .env from production template" -ForegroundColor Green
        Write-Host "   ⚠️  Please edit .env with your real credentials before starting." -ForegroundColor Yellow
    } elseif (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "✅ Created .env from example template" -ForegroundColor Green
    }
} else {
    Write-Host "✅ .env already exists" -ForegroundColor Green
}

# 3. Install dependencies
Write-Host ""
Write-Host "📦 Installing dependencies..." -ForegroundColor Cyan
npm ci --legacy-peer-deps
Write-Host "✅ Dependencies installed" -ForegroundColor Green

# 4. Generate Prisma client
Write-Host ""
Write-Host "🗄️  Generating Prisma client..." -ForegroundColor Cyan
npx prisma generate
Write-Host "✅ Prisma client generated" -ForegroundColor Green

# 5. Database info
$envContent = Get-Content ".env" -ErrorAction SilentlyContinue
if ($envContent -match "file:./dev.db") {
    Write-Host ""
    Write-Host "🗄️  Pushing schema to local SQLite..." -ForegroundColor Cyan
    npx prisma db push
    Write-Host "✅ Database schema synced" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "ℹ️  Using remote database. Run 'npm run db:migrate' to deploy migrations." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "═══════════════════════════════════════" -ForegroundColor DarkGray
Write-Host "✅ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Available commands:" -ForegroundColor Cyan
Write-Host "  npm run dev          — Start both frontend & backend (development)"
Write-Host "  npm run dev:client   — Start Vite frontend only"
Write-Host "  npm run dev:server   — Start Hono backend only"
Write-Host "  npm run build        — Build both client & server for production"
Write-Host "  npm run start        — Run production server"
Write-Host "  npm run db:studio    — Open Prisma Studio (database browser)"
Write-Host ""
