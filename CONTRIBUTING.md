# Contributing to Mantra Forge

First, thank you for your interest in contributing to **Mantra Forge**! 🎉

Even though Mantra Forge operates under a **Proprietary License** to prevent unauthorized commercial SaaS reselling, we **actively welcome and encourage community contributions**. Whether you are fixing a bug, adding a new framework preset, or improving the deployment scripts, your PRs help make the vibecoding ecosystem better for everyone!

---

## 💡 How Can I Contribute?

### 🐛 Bug Reports
If you find a bug, please open an Issue and include:
- A clear description of the problem.
- Steps to reproduce the bug.
- Your OS, Node.js version, and environment context.

### ✨ Feature Requests
Have an idea for a new AI framework preset, a new parameter tag, or a better deployment script? Open an Issue and tag it as `enhancement`. We review these regularly!

### 🛠️ Pull Requests (PRs)
You are welcome to submit Pull Requests. By submitting a PR, you agree that your contributions will be licensed under the project's overarching proprietary license and you grant the maintainers the irrevocable right to use, modify, and distribute your contributions as part of Mantra Forge.

**Steps to Submit a PR:**
1. **Fork** the repository and create your feature branch from `main` (`git checkout -b feature/amazing-feature`).
2. Run `npm install` and ensure your code works locally.
3. Commit your changes with clear, descriptive commit messages (`git commit -m 'feat: Add LangGraph AI Preset'`).
4. Push to the branch (`git push origin feature/amazing-feature`).
5. Open a Pull Request and describe what you changed!

---

## 💻 Local Development Setup

To get your local environment ready for contribution:

```bash
# 1. Clone your fork
git clone https://github.com/<your-username>/Mantra-Forge.git
cd Mantra-Forge

# 2. Install Dependencies
npm install

# 3. Setup Database (SQLite)
npx prisma db push

# 4. Start the Application
npm run dev
```

> **Note on `npm run dev`:** it uses `concurrently` to start the Vite frontend (`:5173`) and the Hono backend (`:3000`) together. On some Windows shells `concurrently` can hang; if so, run them in two separate terminals: `npm run dev:client` and `npm run dev:server`. The backend can also be started without watch via `npm run start`.

---

## 🏗️ Engineering Conventions (Non-Negotiable)

These keep Mantra Forge multi-tenant-safe, concurrency-safe, and agent-accurate. A PR that violates them will be requested for changes.

### Commits & verification
- **Conventional Commits** only: `feat(...)`, `fix(...)`, `docs(...)`, `refactor(...)`, `chore(...)`.
- Before pushing, run `npm run build` (client + server `tsc`) and `npm run lint`. Both must pass.
- Never commit `.env`, `prisma/dev.db`, `dist/`, or `dist-server/` — they're in `.gitignore`.

### Multi-tenant safety
- Every DB query touching workspace data **must** filter by `workspaceId`. Cross-workspace leakage is a critical security bug.
- The LRU `SessionCache` only replays a validated session; `workspaceId` is still re-resolved per query inside the route, so caching never bypasses tenant isolation.

### Database & concurrency
- SQLite is single-writer. Route **all** writes through `enqueueWrite(() => prisma.$transaction(...))` from `server/lib/concurrency/writeQueue.ts` (in-process FIFO serializer with `SQLITE_BUSY` / Prisma `P2034` / `P2024` retry + backoff). Don't issue parallel writes.
- WAL mode + `busy_timeout=5000` are applied at boot in `server/auth.ts` via `prisma.$queryRawUnsafe`. **Do not "correct" this to `$executeRawUnsafe`** — `PRAGMA journal_mode=WAL` returns a row, which `$executeRawUnsafe` rejects in SQLite.
- `connection_limit=8` (in `.env.example` and `docker-compose.yml`) allows concurrent readers; writes still serialize via the queue. Keep `socket_timeout=10000`.
- Per-user/per-IP rate limiting, session cache, and the per-user MCP generation semaphore live in `server/lib/concurrency/`. Each module exposes `getStats()`, aggregated at `GET /api/admin/concurrency` (superadmin only). When adding a new shared concern, add it behind the same interface so it can be externalized to Redis later.

### Auth & API security
- Session cookies must be HMAC-SHA256 signed as `<token>.<signature>` using `BETTER_AUTH_SECRET`. Plaintext tokens are rejected.
- `admin@mantra.com` is superadmin — never gate it behind tier checks.
- Use `crypto.timingSafeEqual` for all webhook/signature verifications. Return 500 if a required secret is unset; 400 if a signature is empty.

### Code quality
- No large static arrays/objects inside JSX/TSX — move configuration data to `src/data/`.
- Zero hallucination: only use packages listed in `package.json`.

### Generation engine (when extending the engine itself)
- **Stack-aware scaffolding:** new ORM/auth/database variants must branch through `src/lib/scaffoldEngine.js` (`pickStack` returns `orm` + `authVariant`; update `buildPackageJson`, `buildEnvExample`, `buildPrismaSchema`/`buildDrizzleFromEntities`, `buildServerLibPrisma`, `buildAuthFiles`, `getScaffoldFilePath`, and `verticalSliceCodegen.js`). Always include `@modelcontextprotocol/sdk` in the generated `package.json`.
- **Verification:** add new post-generation checks to `src/lib/validator.js` and surface them via `getValidationSummary` (`score/100` + `gradeLabel`, shown in `ResultView.jsx`).
- **Agent-grounding:** generated build-order phases use machine-checkable exit criteria as `- [ ] Run: … → expect …` checkboxes; the `next_phase` MCP tool reads these to find the next incomplete phase — keep the format stable.
- **Prompts:** `FORGE_PERSONA` is split into `FORGE_ENGINEER_BASE` (all roles) + `FORGE_AESTHETIC` (UI roles only). Don't leak aesthetic rules into non-UI expert prompts.

### Docs
- Keep `AGENT.md`, `AGENTS.md`, and `CLAUDE.md` in sync — they are explicitly mirrors of the master `AGENT.md`.
- Architecture detail lives in `ARCHITECTURE.md` (§10 Concurrency & Scaling, §11 Engine Phases). Status lives in `ROADMAP.md`, `implementation_plan.md`, and `task.md`.

Welcome to the Forge! 🔨
