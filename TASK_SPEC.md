# Task Spec: Phase 1 — Agentic App Builder V2 Execution Engine

## Objective
Upgrade Mantra Forge backend and execution layer to support autonomous agentic app building (Idea -> Blueprint -> Scaffold -> Sandboxed Run -> Health Check).

## Architecture Components to Implement
1. **`server/lib/agentic/blueprintEngine.ts`**:
   - Analyzes user app prompt and generates structured architecture schema compatible with `floorplan` (nodes: services, frontend, database, auth; edges: calls, queries).
   - Generates initial app specification contracts.
2. **`server/lib/agentic/scaffoldEngine.ts`**:
   - Scaffolds modular fullstack apps (FastAPI/Node backend + Vite/React frontend) into sandbox workspace.
3. **`server/lib/agentic/executionSandbox.ts`**:
   - Manages sandboxed execution via Docker / InstaBox isolation.
   - Allocates ephemeral port and binds to preview route.
4. **`server/lib/agentic/healthVerifier.ts`**:
   - Pings newly booted sandboxed app and verifies HTTP 200 / zero uncaught syntax errors.
5. **API Endpoints (`server/routes/agentic.ts`)**:
   - `POST /api/agentic/plan` -> Generates blueprint & floorplan spec.
   - `POST /api/agentic/build` -> Executes scaffolding & triggers sandbox run.
   - `GET /api/agentic/status/:id` -> Returns live execution status & preview URL.

## Operational Constraints for Dirac
- Focus on TypeScript AST/code implementation and server route registration.
- Do NOT spawn headless browser sessions or external Puppeteer runs inside Dirac.
- Keep modules clean, typed, and well-structured following existing Hono backend patterns.
- Register `agenticRoutes` into `server/index.ts`.
