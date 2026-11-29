import { describe, it, expect, afterAll } from "vitest";
import { generateBlueprint } from "../server/lib/agentic/blueprintEngine.js";
import { scaffoldWorkspace } from "../server/lib/agentic/scaffoldEngine.js";
import {
  createSandbox,
  startSandbox,
  stopSandbox,
  allocateEphemeralPort,
  stopAllSandboxes,
} from "../server/lib/agentic/executionSandbox.js";
import {
  verifySandboxHealth,
  detectSyntaxErrors,
} from "../server/lib/agentic/healthVerifier.js";
import { agenticRouter } from "../server/routes/agentic.js";

describe("Agentic App Builder V2 — Backend Engine", () => {
  afterAll(async () => {
    await stopAllSandboxes();
  });

  describe("Blueprint Engine", () => {
    it("generates structured architecture schema compatible with floorplan for a task manager prompt", async () => {
      const blueprint = await generateBlueprint("Build a collaborative task tracker with Kanban boards");

      expect(blueprint).toBeDefined();
      expect(blueprint.id).toMatch(/^bp_/);
      expect(blueprint.appName).toContain("Task");
      expect(blueprint.framework).toBe("node-react");

      // Verify floorplan nodes
      const { nodes, edges } = blueprint.floorplan;
      expect(nodes.length).toBeGreaterThanOrEqual(4);
      expect(nodes.some((n) => n.id === "frontend")).toBe(true);
      expect(nodes.some((n) => n.id === "backend")).toBe(true);
      expect(nodes.some((n) => n.id === "database")).toBe(true);
      expect(nodes.some((n) => n.id === "auth")).toBe(true);

      // Verify floorplan edges
      expect(edges.length).toBeGreaterThanOrEqual(3);
      expect(edges.some((e) => e.source === "frontend" && e.target === "backend")).toBe(true);
      expect(edges.some((e) => e.source === "backend" && e.target === "database")).toBe(true);

      // Verify app contract
      expect(blueprint.contract.entities.length).toBeGreaterThanOrEqual(1);
      const taskEntity = blueprint.contract.entities.find((e) => e.name === "Task");
      expect(taskEntity).toBeDefined();
      expect(blueprint.contract.endpoints.some((ep) => ep.path === "/api/tasks")).toBe(true);
      expect(blueprint.contract.endpoints.some((ep) => ep.path === "/api/health")).toBe(true);
    });

    it("respects python/fastapi detection in prompt", async () => {
      const blueprint = await generateBlueprint("Create a FastAPI real-time chat assistant service");
      expect(blueprint.framework).toBe("fastapi-react");
      const backendNode = blueprint.floorplan.nodes.find((n) => n.id === "backend");
      expect(backendNode?.tech).toContain("FastAPI");
    });
  });

  describe("Scaffold Engine", () => {
    it("scaffolds a complete workspace with manifest and runnable files", async () => {
      const blueprint = await generateBlueprint("Build an inventory product management system");
      const scaffold = await scaffoldWorkspace(blueprint);

      expect(scaffold.workspaceId).toBeDefined();
      expect(scaffold.workspacePath).toBeDefined();
      expect(scaffold.fileCount).toBeGreaterThanOrEqual(5);

      const filePaths = scaffold.files;
      expect(filePaths).toContain("package.json");
      expect(filePaths).toContain("server.js");
      expect(filePaths).toContain("src/App.tsx");
      expect(filePaths).toContain("prisma/schema.prisma");
      expect(filePaths).toContain("README.md");

      // Verify manifest sizes
      expect(scaffold.manifest.length).toBe(scaffold.files.length);
      for (const item of scaffold.manifest) {
        expect(item.size).toBeGreaterThan(0);
      }
    });
  });

  describe("Execution Sandbox & Health Verifier", () => {
    it("allocates ephemeral ports and executes sandbox in InstaBox isolation", async () => {
      const port = await allocateEphemeralPort();
      expect(port).toBeGreaterThan(1024);

      const blueprint = await generateBlueprint("Build a quick note app");
      const scaffold = await scaffoldWorkspace(blueprint);

      const sandbox = await createSandbox(blueprint, scaffold.workspacePath, { mode: "instabox" });
      expect(sandbox.id).toBeDefined();
      expect(sandbox.status).toBe("pending");
      expect(sandbox.port).toBeGreaterThan(1024);
      expect(sandbox.previewUrl).toContain(String(sandbox.port));

      // Boot sandbox
      await startSandbox(sandbox.id);
      expect(sandbox.status).toBe("running");

      // Run health check
      const health = await verifySandboxHealth(sandbox.previewUrl, {
        logs: sandbox.logs,
        retries: 10,
        intervalMs: 200,
      });

      expect(health.healthy).toBe(true);
      expect(health.statusCode).toBe(200);
      expect(health.syntaxErrors.length).toBe(0);

      // Stop sandbox
      const stopped = await stopSandbox(sandbox.id);
      expect(stopped.status).toBe("stopped");
    });

    it("detects fatal syntax errors in logs accurately", () => {
      const cleanLogs = ["[INFO] Booting server", "[INFO] Server running on http://127.0.0.1:32000"];
      expect(detectSyntaxErrors(cleanLogs)).toEqual([]);

      const crashLogs = [
        "[INFO] Booting server",
        "SyntaxError: Unexpected token 'export'",
        "Cannot find module './missing.js'",
      ];
      const errors = detectSyntaxErrors(crashLogs);
      expect(errors.length).toBe(2);
    });
  });

  describe("Agentic API Routes", () => {
    it("POST /api/agentic/plan returns blueprint", async () => {
      const res = await agenticRouter.request("/api/agentic/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Build an invoice tracker" }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.blueprint).toBeDefined();
      expect(data.blueprint.floorplan.nodes.length).toBeGreaterThan(0);
    });

    it("POST /api/agentic/plan validates empty prompt", async () => {
      const res = await agenticRouter.request("/api/agentic/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "" }),
      });

      expect(res.status).toBe(400);
    });

    it("POST /api/agentic/build executes scaffold and sandbox lifecycle", async () => {
      const res = await agenticRouter.request("/api/agentic/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: "Build a minimal contact list app",
          mode: "instabox",
        }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.buildId).toBeDefined();
      expect(data.sandboxId).toBeDefined();
      expect(data.previewUrl).toContain(String(data.port || "36"));
      expect(data.health.healthy).toBe(true);

      // Verify GET /api/agentic/status/:id
      const statusRes = await agenticRouter.request(`/api/agentic/status/${data.sandboxId}`);
      expect(statusRes.status).toBe(200);
      const statusData = await statusRes.json();
      expect(statusData.success).toBe(true);
      expect(statusData.id).toBe(data.sandboxId);
      expect(statusData.status).toBe("running");

      // Cleanup
      await stopSandbox(data.sandboxId);
    });

    it("GET /api/agentic/status/:id returns 404 for unknown sandbox", async () => {
      const res = await agenticRouter.request("/api/agentic/status/unknown_sbx_999");
      expect(res.status).toBe(404);
    });

    it("POST /api/agentic/patch surgically modifies code files based on instruction", async () => {
      const initialFiles = [
        {
          path: "prisma/schema.prisma",
          name: "schema.prisma",
          type: "code",
          content: "datasource db {\n  provider = 'sqlite'\n}\n\nmodel User {\n  id String @id\n}\n",
        },
        {
          path: "src/App.jsx",
          name: "App.jsx",
          type: "javascript",
          content: "export default function App() {\n  return <div className='bg-[#FCF9F8] text-[#1C1B1B]'>Hello</div>;\n}\n",
        },
      ];

      const res = await agenticRouter.request("/api/agentic/patch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: "Tambahkan model WebhookLog di schema.prisma dan ubah dark mode di App.jsx",
          files: initialFiles,
        }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.reply).toBeDefined();
      expect(data.patches.length).toBeGreaterThanOrEqual(1);

      const patchedPrisma = data.updatedFiles.find((f: { path: string; content: string }) => f.path === "prisma/schema.prisma");
      expect(patchedPrisma.content).toContain("model WebhookLog");

      const patchedApp = data.updatedFiles.find((f: { path: string; content: string }) => f.path === "src/App.jsx");
      expect(patchedApp.content).toContain("bg-[#121212]");
    });

    it("POST /api/agentic/github-export returns 401 when token is missing", async () => {
      const res = await agenticRouter.request("/api/agentic/github-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoName: "my-telemetry-app",
          files: [{ path: "README.md", content: "# My Telemetry App" }],
        }),
      });

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.requiresAuth).toBe(true);
      expect(data.error).toContain("GitHub token missing");
    });

    it("POST /api/agentic/github-export rejects invalid payloads", async () => {
      const res = await agenticRouter.request("/api/agentic/github-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoName: "",
          files: [],
        }),
      });

      expect(res.status).toBe(400);
    });

    it("POST /api/agentic/byok-verify validates baseUrl and action", async () => {
      const res1 = await agenticRouter.request("/api/agentic/byok-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res1.status).toBe(400);

      const res2 = await agenticRouter.request("/api/agentic/byok-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: "https://example.com/v1", action: "invalid_action" }),
      });
      expect(res2.status).toBe(400);
    });

    it("generates multi-entity blueprints and uiComponents across SaaS, FinTech, AI, and E-Commerce", async () => {
      const saasBp = await generateBlueprint("Build a multi-tenant SaaS invoice manager");
      expect(saasBp.contract.entities.length).toBeGreaterThanOrEqual(4);
      expect(saasBp.contract.entities.some((e) => e.name === "Invoice")).toBe(true);
      expect(saasBp.contract.uiComponents?.length).toBeGreaterThanOrEqual(2);

      const fintechBp = await generateBlueprint("Build a crypto trading portfolio tracker");
      expect(fintechBp.contract.entities.some((e) => e.name === "Portfolio")).toBe(true);

      const aiBp = await generateBlueprint("Build a RAG knowledge base copilot");
      expect(aiBp.contract.entities.some((e) => e.name === "ChatSession")).toBe(true);

      const ecomBp = await generateBlueprint("Build an ecommerce store with cart and checkout");
      expect(ecomBp.contract.entities.some((e) => e.name === "Order")).toBe(true);
    });

    it("returns real fileContents, serves /files & /export-zip, and runs topological CPM calculation", async () => {
      const buildRes = await agenticRouter.request("/api/agentic/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: "Build a 2-person CPM Gantt project tracker with WBS and predecessors",
          mode: "instabox",
        }),
      });

      expect(buildRes.status).toBe(200);
      const buildData = await buildRes.json();
      expect(buildData.success).toBe(true);
      expect(buildData.port).toBeGreaterThan(1024);
      expect(buildData.health.healthy).toBe(true);
      expect(buildData.files.some((f: { path: string }) => f.path === "server.js")).toBe(true);
      expect(buildData.files.some((f: { path: string }) => f.path === "package.json")).toBe(true);
      expect(buildData.files.every((f: { path: string }) => f.path !== "0")).toBe(true);

      try {
        // Verify /api/agentic/sandbox/:id/files
        const filesRes = await agenticRouter.request(`/api/agentic/sandbox/${buildData.sandboxId}/files`);
        expect(filesRes.status).toBe(200);
        const filesData = await filesRes.json();
        expect(filesData.files.some((f: { path: string }) => f.path === "server.js")).toBe(true);

        // Verify /api/agentic/sandbox/:id/export-zip returns valid ZIP magic bytes
        const zipRes = await agenticRouter.request(`/api/agentic/sandbox/${buildData.sandboxId}/export-zip`);
        expect(zipRes.status).toBe(200);
        const zipBuf = new Uint8Array(await zipRes.arrayBuffer());
        expect(zipBuf[0]).toBe(0x50); // 'P'
        expect(zipBuf[1]).toBe(0x4b); // 'K'

        // Verify topological CPM calculation updates dynamically when adding a longer critical task
        await fetch(`${buildData.localHealthUrl}/api/tasks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wbsCode: "1.9",
            title: "Production Load Test",
            durationDays: 12,
            predecessors: "1.4",
            status: "pending",
          }),
        });
        const cpmRes = await fetch(`${buildData.localHealthUrl}/api/cpm/calculate`, { method: "POST" });
        expect(cpmRes.status).toBe(200);
        const cpmData = await cpmRes.json();
        expect(cpmData.success).toBe(true);
        expect(cpmData.projectDurationDays).toBeGreaterThan(12);
        expect(cpmData.criticalPathNodes).toContain("1.9");
      } finally {
        await stopSandbox(buildData.sandboxId);
      }
    });

    it("GET /api/agentic/projects returns 401 when unauthenticated", async () => {
      const res = await agenticRouter.request("/api/agentic/projects");
      expect(res.status).toBe(401);
    });
  });
});
