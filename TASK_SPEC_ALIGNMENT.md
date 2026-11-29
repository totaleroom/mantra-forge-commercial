# TASK_SPEC_ALIGNMENT — Autonomous Agentic App Forge Overhaul

## Goal
Implement Phase 1 & Phase 2 of the Mantra Forge Alignment Roadmap:
1. Update `server/lib/agentic/intentBrainstormEngine.ts` to include the **Enterprise Project Tracker & CPM Timeline** archetype (WBS, Predecessor FS/SS/FF/SF, Velocity, Resend Alert), plus generic enhancement logic that converts raw prompts into production-grade enterprise specifications.
2. Update `server/lib/agentic/blueprintEngine.ts` to intelligently detect multi-entity domain schemas for Project Management (`Project`, `Task` with WBS and CPM fields, `Member` with velocity metrics, and `AlertLog`), along with domain-specific endpoints (`/api/cpm/calculate`, `/api/alerts/simulate`).
3. Update `server/lib/agentic/scaffoldEngine.ts` to generate an **interactive, domain-tailored UI**:
   - For Project Tracker: Render a visual Timeline/Gantt component with WBS hierarchy, status badges, velocity indicators, and critical path highlight bars.
   - Inject realistic mock seed data so the sandbox feels like a finished, live prototype immediately upon launch.
4. Add endpoint `GET /api/agentic/sandbox/:id/files` to return the sandbox file tree and file contents, and `GET /api/agentic/sandbox/:id/export-zip` to download the entire codebase as a `.zip` archive.
5. In `src/components/studio/StudioV2Layout.jsx`, add a **Code & File Tree tab** alongside the Preview tab, and connect the codebase ZIP download.

## Verification
- Unit test and TypeScript build must pass (`npm run build:server` and `npm run build:client`).
- Vitest test suite (`npm run test:agentic` or `npx vitest run`) must pass.
