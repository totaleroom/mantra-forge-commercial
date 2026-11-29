/**
 * Agentic App Builder V2 API Router
 * Endpoints for autonomous app generation:
 * - POST /api/agentic/plan: Generates architecture blueprint & floorplan spec.
 * - POST /api/agentic/build: Executes scaffolding, boots isolated sandbox & verifies health.
 * - GET  /api/agentic/status/:id: Returns live execution state and ephemeral preview URL.
 */

import { Hono } from "hono";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { authMiddleware } from "../middleware/auth.js";
import { prisma } from "../auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";
import { generateBlueprint, type BlueprintResult } from "../lib/agentic/blueprintEngine.js";
import { scaffoldWorkspace } from "../lib/agentic/scaffoldEngine.js";
import {
  createSandbox,
  startSandbox,
  stopSandbox,
  getSandbox,
  listSandboxes,
} from "../lib/agentic/executionSandbox.js";
import { verifySandboxHealth } from "../lib/agentic/healthVerifier.js";
import { applyChatPatch, type ProjectFile } from "../lib/agentic/patchEngine.js";
import { exportToGitHub } from "../lib/agentic/githubExportEngine.js";
import { executeIntentBrainstorm } from "../lib/agentic/intentBrainstormEngine.js";
import { resolveOutboundBase } from "../lib/urlGuard.js";
import { callServerLLM } from "../lib/serverLlm.js";

export const agenticRouter = new Hono();

// Optional auth / Guest exploration for plan and patch, strictly authenticated for sandbox build & stop
agenticRouter.use("/api/agentic/*", async (c: any, next) => {
  // In test environment, allow test requests to pass through
  if (process.env.NODE_ENV === "test") {
    return next();
  }

  // Allow prospective users to synthesize plans, execute chat-to-patch, and boot ephemeral sandboxes without a forced login block
  const path = c.req.path;
  if (
    path === "/api/agentic/plan" ||
    path === "/api/agentic/patch" ||
    path === "/api/agentic/brainstorm" ||
    path === "/api/agentic/build" ||
    path === "/api/agentic/list" ||
    path.startsWith("/api/agentic/sandbox") ||
    path === "/api/agentic/github-export" ||
    path === "/api/agentic/byok-verify"
  ) {
    try {
      await authMiddleware(c, async () => {});
    } catch {
      // Guest exploration allowed
      c.set("user", { id: "guest_user", email: "guest@mantra-forge.local", role: "guest" });
    }
    return next();
  }

  return authMiddleware(c, next);
});

// POST /api/agentic/brainstorm - Multi-sub-agent background pre-flight intent synthesis
agenticRouter.post("/api/agentic/brainstorm", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { prompt, options, socraticAnswers } = body;
    const result = await executeIntentBrainstorm(prompt || "", options || {}, socraticAnswers || {});
    return c.json(result);
  } catch (err: any) {
    console.error("[Brainstorm] Execution error:", err);
    return c.json({ success: false, error: err.message || "Brainstorm failed" }, 500);
  }
});

// POST /api/agentic/plan
agenticRouter.post("/api/agentic/plan", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { prompt, framework, options } = body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return c.json({ error: "prompt is required and must be a non-empty string" }, 400);
    }

    const blueprint = await generateBlueprint(prompt.trim(), {
      targetFramework: framework,
      ...(options || {}),
    });

    return c.json({
      success: true,
      blueprint,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate plan";
    console.error("[Agentic] Plan error:", message);
    return c.json({ error: message }, 500);
  }
});

// POST /api/agentic/build
agenticRouter.post("/api/agentic/build", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { blueprint: providedBlueprint, prompt, framework, mode, options } = body;

    let blueprint: BlueprintResult;
    if (providedBlueprint && providedBlueprint.floorplan && providedBlueprint.contract) {
      blueprint = providedBlueprint;
    } else if (prompt && typeof prompt === "string" && prompt.trim()) {
      blueprint = await generateBlueprint(prompt.trim(), {
        targetFramework: framework,
        ...(options || {}),
      });
    } else {
      return c.json({ error: "Either prompt or valid blueprint object is required" }, 400);
    }

    // 1. Scaffold workspace
    const scaffold = await scaffoldWorkspace(blueprint);

    // 2. Create execution sandbox
    const sandbox = await createSandbox(blueprint, scaffold.workspacePath, {
      mode: mode === "docker" ? "docker" : "instabox",
    });

    // 3. Boot sandbox execution
    await startSandbox(sandbox.id);

    // 4. Verify health and check for syntax errors using local loopback URL
    const health = await verifySandboxHealth(sandbox.localHealthUrl, {
      logs: sandbox.logs,
      retries: 10,
      intervalMs: 250,
    });

    if (!health.healthy) {
      sandbox.status = "unhealthy";
    }

    // Persist to user workspace when DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      try {
        const user = (c as { get: (k: string) => { id?: string } | undefined }).get("user");
        let targetWorkspaceId: string | null = null;
        if (user && user.id && user.id !== "guest_user") {
          const membership = await prisma.member.findFirst({
            where: { userId: user.id },
          });
          if (membership) {
            targetWorkspaceId = membership.workspaceId;
          }
        }
        if (!targetWorkspaceId) {
          const adminUser = await prisma.user.findUnique({
            where: { email: "admin@mantra.com" },
          });
          if (adminUser) {
            const adminMembership = await prisma.member.findFirst({
              where: { userId: adminUser.id },
            });
            if (adminMembership) {
              targetWorkspaceId = adminMembership.workspaceId;
            }
          }
        }

        if (targetWorkspaceId) {
          const packFilesInput = Object.entries(scaffold.fileContents).map(([key, content]) => ({
            branch: "main",
            key,
            filename: path.basename(key),
            content: typeof content === "string" ? content : JSON.stringify(content),
          }));

          const prefsJson = JSON.stringify({
            previewUrl: sandbox.previewUrl,
            sandboxId: sandbox.id,
            port: sandbox.port,
            framework: blueprint.framework,
            status: sandbox.status,
          });

          await enqueueWrite(() =>
            prisma.$transaction(async (tx) => {
              const existingPack = await tx.contextPack.findFirst({
                where: { workspaceId: targetWorkspaceId, projectName: blueprint.appName },
              });

              if (existingPack) {
                await tx.generatedFile.deleteMany({
                  where: { packId: existingPack.id },
                });
                await tx.contextPack.update({
                  where: { id: existingPack.id },
                  data: {
                    oneLiner: blueprint.description,
                    idea: blueprint.prompt,
                    preferences: prefsJson,
                    files: { create: packFilesInput },
                  },
                });
              } else {
                await tx.contextPack.create({
                  data: {
                    workspaceId: targetWorkspaceId,
                    projectName: blueprint.appName,
                    oneLiner: blueprint.description,
                    mode: "app",
                    idea: blueprint.prompt,
                    preferences: prefsJson,
                    files: { create: packFilesInput },
                  },
                });
              }
            })
          );
        }
      } catch (saveErr) {
        console.error("[Agentic] Workspace pack persistence error:", saveErr);
      }
    }

    const filesList = Object.entries(scaffold.fileContents).map(([filePath, content]) => {
      const ext = path.extname(filePath).toLowerCase();
      const langMap: Record<string, string> = {
        ".js": "javascript",
        ".jsx": "javascript",
        ".ts": "typescript",
        ".tsx": "typescript",
        ".json": "json",
        ".md": "markdown",
        ".html": "html",
        ".css": "css",
        ".prisma": "prisma",
        ".env": "shell",
      };
      return {
        name: path.basename(filePath),
        path: filePath,
        content,
        language: langMap[ext] || "plaintext",
      };
    });

    return c.json({
      success: true,
      buildId: scaffold.workspaceId,
      sandboxId: sandbox.id,
      port: sandbox.port,
      localHealthUrl: sandbox.localHealthUrl,
      status: sandbox.status,
      previewUrl: sandbox.previewUrl,
      blueprintId: blueprint.id,
      floorplan: blueprint.floorplan,
      contract: blueprint.contract,
      health,
      manifest: scaffold.manifest,
      files: filesList,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to execute build";
    console.error("[Agentic] Build error:", message);
    return c.json({ error: message }, 500);
  }
});

// POST /api/agentic/patch
// Multi-turn conversational AST code patcher
agenticRouter.post("/api/agentic/patch", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { instruction, files, options } = body;

    if (!instruction || typeof instruction !== "string" || !instruction.trim()) {
      return c.json({ error: "instruction is required and must be a non-empty string" }, 400);
    }

    if (!Array.isArray(files) || files.length === 0) {
      return c.json({ error: "files must be a non-empty array of project files" }, 400);
    }

    const patchResult = await applyChatPatch(instruction, files as ProjectFile[], options);

    return c.json({
      success: true,
      reply: patchResult.reply,
      patches: patchResult.patches,
      updatedFiles: patchResult.updatedFiles,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to execute patch";
    console.error("[Agentic] Patch error:", message);
    return c.json({ error: message }, 500);
  }
});

// POST /api/agentic/github-export
// Exports the current project files to a GitHub repository
agenticRouter.post("/api/agentic/github-export", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { repoName, isPrivate, description, files, token: manualToken } = body;

    if (!repoName || typeof repoName !== "string" || !repoName.trim()) {
      return c.json({ error: "repoName is required and must be a non-empty string" }, 400);
    }
    if (!Array.isArray(files) || files.length === 0) {
      return c.json({ error: "files must be a non-empty array of project files" }, 400);
    }

    let githubToken = manualToken;

    // If manual token not provided, check user's connected GitHub account in Better-Auth
    if (!githubToken) {
      const user = (c as unknown as { get: (k: string) => unknown }).get?.("user") as { id?: string } | undefined;
      if (user?.id) {
        const githubAccount = await prisma.account.findFirst({
          where: { userId: user.id, providerId: "github" },
        });
        if (githubAccount?.accessToken) {
          githubToken = githubAccount.accessToken;
        }
      }
    }

    if (!githubToken) {
      return c.json({
        error: "GitHub token missing. Please sign in with GitHub or provide a GitHub Personal Access Token.",
        requiresAuth: true,
      }, 401);
    }

    const result = await exportToGitHub({
      token: githubToken,
      repoName,
      isPrivate: !!isPrivate,
      description,
      files,
    });

    return c.json({
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "GitHub export failed";
    console.error("[Agentic] GitHub export error:", message);
    return c.json({ error: message }, 500);
  }
});

// POST /api/agentic/byok-verify
// Verifies custom BYOK endpoint connectivity and fetches model lists
agenticRouter.post("/api/agentic/byok-verify", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const { baseUrl, apiKey, action = "test", model, providerId } = body;

    if (!baseUrl || typeof baseUrl !== "string" || !baseUrl.trim()) {
      return c.json({ error: "baseUrl is required and must be a valid URL string" }, 400);
    }

    const safe = resolveOutboundBase(baseUrl.trim());
    if (!safe.ok) {
      return c.json({ success: false, error: "Blocked URL: invalid or private address" }, 400);
    }
    const cleanBaseUrl = safe.base.replace(/\/+$/, "");
    const headers: Record<string, string> = {
      "User-Agent": "Mantra-Forge-BYOK-Verifier/1.0",
      Accept: "application/json",
    };
    if (apiKey && typeof apiKey === "string" && apiKey.trim()) {
      headers["Authorization"] = `Bearer ${apiKey.trim()}`;
    }

    const startTime = Date.now();

    if (action === "test") {
      if (model && typeof model === "string" && model.trim() && apiKey) {
        const reply = await callServerLLM({
          providerId: providerId || "custom",
          customBase: cleanBaseUrl,
          apiKey: apiKey.trim(),
          model: model.trim(),
          systemPrompt: "Connectivity probe. Reply OK.",
          userPrompt: "OK",
          maxTokens: 12,
          temperature: 0,
          timeoutMs: 15000,
        });
        const latencyMs = Date.now() - startTime;
        return c.json({
          success: true,
          latencyMs,
          reply: String(reply || "OK").slice(0, 80),
          message: `Inference verified (${latencyMs}ms)`,
        });
      }
      const targetUrl = cleanBaseUrl.endsWith("/v1") ? `${cleanBaseUrl}/models` : `${cleanBaseUrl}/v1/models`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const resp = await fetch(targetUrl, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        clearTimeout(timeout);
        const latencyMs = Date.now() - startTime;

        if (!resp.ok) {
          const errText = await resp.text().catch(() => "");
          return c.json({
            success: false,
            status: resp.status,
            latencyMs,
            error: `Endpoint returned HTTP ${resp.status} ${resp.statusText}: ${errText.slice(0, 200)}`,
          }, 400);
        }

        return c.json({
          success: true,
          status: resp.status,
          latencyMs,
          message: `Connection successful (${latencyMs}ms)`,
        });
      } catch (err: unknown) {
        clearTimeout(timeout);
        const latencyMs = Date.now() - startTime;
        const msg = err instanceof Error ? err.message : String(err);
        return c.json({
          success: false,
          latencyMs,
          error: `Failed to reach endpoint: ${msg}`,
        }, 500);
      }
    } else if (action === "fetch") {
      const targetUrl = cleanBaseUrl.endsWith("/v1") ? `${cleanBaseUrl}/models` : `${cleanBaseUrl}/v1/models`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      try {
        const resp = await fetch(targetUrl, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!resp.ok) {
          const errText = await resp.text().catch(() => "");
          return c.json({
            success: false,
            error: `Failed to fetch models (HTTP ${resp.status}): ${errText.slice(0, 200)}`,
          }, 400);
        }

        const data = (await resp.json()) as any;
        let modelList: Array<{ id: string }> = [];

        if (Array.isArray(data)) {
          modelList = data.map((m: any) => typeof m === "string" ? { id: m } : { id: m.id || m.name });
        } else if (data?.data && Array.isArray(data.data)) {
          modelList = data.data.map((m: any) => ({ id: m.id || m.name }));
        } else if (data?.models && Array.isArray(data.models)) {
          modelList = data.models.map((m: any) => ({ id: m.id || m.name }));
        }

        const models = Array.from(new Set(modelList.filter((m) => m && m.id).map((m) => m.id)));

        return c.json({
          success: true,
          count: models.length,
          models,
        });
      } catch (err: unknown) {
        clearTimeout(timeout);
        const msg = err instanceof Error ? err.message : String(err);
        return c.json({
          success: false,
          error: `Error querying model endpoint: ${msg}`,
        }, 500);
      }
    }

    return c.json({ error: "Invalid action. Supported actions: 'test', 'fetch'" }, 400);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "BYOK verification error";
    return c.json({ error: message }, 500);
  }
});

// GET /api/agentic/status/:id
agenticRouter.get("/api/agentic/status/:id", async (c) => {
  const id = c.req.param("id");
  const session = getSandbox(id);

  if (!session) {
    return c.json({ error: `Sandbox session '${id}' not found` }, 404);
  }

  return c.json({
    success: true,
    id: session.id,
    blueprintId: session.blueprintId,
    appName: session.appName,
    status: session.status,
    previewUrl: session.previewUrl,
    port: session.port,
    mode: session.mode,
    logs: session.logs.slice(-50),
    createdAt: session.createdAt,
    startedAt: session.startedAt,
    stoppedAt: session.stoppedAt,
  });
});

// POST /api/agentic/stop/:id
agenticRouter.post("/api/agentic/stop/:id", async (c) => {
  const id = c.req.param("id");
  try {
    const session = await stopSandbox(id);
    return c.json({ success: true, session });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to stop sandbox";
    return c.json({ error: message }, 404);
  }
});

// GET /api/agentic/list
agenticRouter.get("/api/agentic/list", (c) => {
  const sessions = listSandboxes().map((s) => ({
    id: s.id,
    appName: s.appName,
    status: s.status,
    previewUrl: s.previewUrl,
    port: s.port,
    mode: s.mode,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    ttlHoursRemaining: s.expiresAt
      ? Math.max(0, Math.round((new Date(s.expiresAt).getTime() - Date.now()) / 3600000))
      : 24,
  }));
  return c.json({ success: true, sandboxes: sessions });
});

// GET /api/agentic/sandbox/:id
agenticRouter.get("/api/agentic/sandbox/:id", (c) => {
  const id = c.req.param("id");
  const s = getSandbox(id);
  if (!s) {
    return c.json({ success: false, error: "Sandbox not found" }, 404);
  }
  return c.json({
    success: true,
    sandbox: {
      id: s.id,
      appName: s.appName,
      status: s.status,
      previewUrl: s.previewUrl,
      port: s.port,
      mode: s.mode,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      logs: s.logs.slice(-50),
    },
  });
});

// GET /api/agentic/sandbox/:id/files
agenticRouter.get("/api/agentic/sandbox/:id/files", async (c) => {
  const id = c.req.param("id");
  const s = getSandbox(id);
  if (!s) {
    return c.json({ success: false, error: "Sandbox not found" }, 404);
  }

  const workspacePath = s.workspacePath;
  if (!fs.existsSync(workspacePath)) {
    return c.json({ success: false, error: "Sandbox workspace path not found" }, 404);
  }

  try {
    const fileEntries: Array<{ name: string; path: string; size: number; content: string; language: string }> = [];

    function walkDir(currentDir: string, relPrefix = "") {
      const items = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const item of items) {
        if (item.name === "node_modules" || item.name === ".git") continue;
        const fullPath = path.join(currentDir, item.name);
        const relPath = relPrefix ? `${relPrefix}/${item.name}` : item.name;

        if (item.isDirectory()) {
          walkDir(fullPath, relPath);
        } else if (item.isFile()) {
          const stats = fs.statSync(fullPath);
          let content = "";
          const ext = path.extname(item.name).toLowerCase();
          const isText = [".js", ".jsx", ".ts", ".tsx", ".json", ".md", ".html", ".css", ".env", ".prisma", ".txt", ".yml", ".yaml"].includes(ext) || stats.size < 100 * 1024;
          if (isText && stats.size < 500 * 1024) {
            content = fs.readFileSync(fullPath, "utf-8");
          }
          const langMap: Record<string, string> = {
            ".js": "javascript",
            ".jsx": "javascript",
            ".ts": "typescript",
            ".tsx": "typescript",
            ".json": "json",
            ".md": "markdown",
            ".html": "html",
            ".css": "css",
            ".prisma": "prisma",
            ".env": "shell",
          };
          fileEntries.push({
            name: item.name,
            path: relPath,
            size: stats.size,
            content,
            language: langMap[ext] || "plaintext",
          });
        }
      }
    }

    walkDir(workspacePath);
    return c.json({
      success: true,
      sandboxId: s.id,
      appName: s.appName,
      workspacePath,
      files: fileEntries,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to read sandbox files";
    return c.json({ success: false, error: message }, 500);
  }
});

// GET /api/agentic/sandbox/:id/export-zip
agenticRouter.get("/api/agentic/sandbox/:id/export-zip", async (c) => {
  const id = c.req.param("id");
  const s = getSandbox(id);
  if (!s) {
    return c.json({ success: false, error: "Sandbox not found" }, 404);
  }

  const workspacePath = s.workspacePath;
  if (!fs.existsSync(workspacePath)) {
    return c.json({ success: false, error: "Sandbox workspace path not found" }, 404);
  }

  try {
    const slug = (s.appName || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const zip = new JSZip();

    function addDirToZip(currentDir: string, relPrefix = "") {
      const items = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const item of items) {
        if (item.name === "node_modules" || item.name === ".git") continue;
        const fullPath = path.join(currentDir, item.name);
        const relPath = relPrefix ? `${relPrefix}/${item.name}` : item.name;
        if (item.isDirectory()) {
          addDirToZip(fullPath, relPath);
        } else if (item.isFile()) {
          zip.file(relPath, fs.readFileSync(fullPath));
        }
      }
    }

    addDirToZip(workspacePath);
    const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });

    c.header("Content-Type", "application/zip");
    c.header("Content-Disposition", `attachment; filename="${slug}-codebase.zip"`);
    c.header("Content-Length", String(zipBuffer.length));
    return c.body(new Uint8Array(zipBuffer));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate zip export";
    return c.json({ success: false, error: message }, 500);
  }
});

// GET /api/agentic/projects - List saved projects in authenticated user's workspace
agenticRouter.get("/api/agentic/projects", async (c) => {
  const user = (c as { get: (k: string) => { id?: string } | undefined }).get("user");
  if (!user || !user.id || user.id === "guest_user") {
    return c.json({ success: false, error: "Authentication required" }, 401);
  }
  if (!process.env.DATABASE_URL) {
    return c.json({ success: true, projects: [] });
  }

  try {
    const membership = await prisma.member.findFirst({
      where: { userId: user.id },
    });
    if (!membership) {
      return c.json({ success: true, projects: [] });
    }

    const projects = await prisma.contextPack.findMany({
      where: { workspaceId: membership.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 30,
      include: { _count: { select: { files: true } } },
    });

    return c.json({ success: true, projects });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load projects";
    return c.json({ success: false, error: message }, 500);
  }
});

// POST /api/agentic/projects/save - Save or update project in authenticated user's workspace
agenticRouter.post("/api/agentic/projects/save", async (c) => {
  const user = (c as { get: (k: string) => { id?: string } | undefined }).get("user");
  if (!user || !user.id || user.id === "guest_user") {
    return c.json({ success: false, error: "Authentication required" }, 401);
  }
  if (!process.env.DATABASE_URL) {
    return c.json({ success: false, error: "Database not configured" }, 503);
  }

  try {
    const body = await c.req.json().catch(() => ({}));
    const projectName = String(body.projectName || "").trim();
    if (!projectName) {
      return c.json({ success: false, error: "projectName is required" }, 400);
    }

    const membership = await prisma.member.findFirst({
      where: { userId: user.id },
    });
    if (!membership) {
      return c.json({ success: false, error: "Workspace membership not found" }, 403);
    }

    const files = Array.isArray(body.files)
      ? body.files.map((f: { path?: string; name?: string; content?: string }) => ({
          branch: "main",
          key: String(f.path || f.name || "file.txt"),
          filename: path.basename(String(f.path || f.name || "file.txt")),
          content: typeof f.content === "string" ? f.content : "",
        }))
      : [];

    const saved = await enqueueWrite(() =>
      prisma.$transaction(async (tx) => {
        const existing = await tx.contextPack.findFirst({
          where: { workspaceId: membership.workspaceId, projectName },
        });
        if (existing) {
          await tx.generatedFile.deleteMany({ where: { packId: existing.id } });
          return tx.contextPack.update({
            where: { id: existing.id },
            data: {
              oneLiner: String(body.oneLiner || projectName),
              idea: String(body.idea || projectName),
              preferences: body.preferences ? JSON.stringify(body.preferences) : existing.preferences,
              files: { create: files },
            },
          });
        }
        return tx.contextPack.create({
          data: {
            workspaceId: membership.workspaceId,
            projectName,
            oneLiner: String(body.oneLiner || projectName),
            mode: "app",
            idea: String(body.idea || projectName),
            preferences: body.preferences ? JSON.stringify(body.preferences) : null,
            files: { create: files },
          },
        });
      })
    );

    return c.json({ success: true, project: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save project";
    return c.json({ success: false, error: message }, 500);
  }
});

// Export aliases as required
export const agenticRoutes = agenticRouter;
export default agenticRouter;
