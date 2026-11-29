/**
 * Execution Sandbox — Agentic App Builder V2
 * Manages sandboxed execution via Docker / InstaBox isolation.
 * Allocates ephemeral ports, launches isolated workloads, and binds to preview routes.
 */

import net from "node:net";
import { spawn, execSync, type ChildProcess } from "node:child_process";
import path from "node:path";
import type { BlueprintResult } from "./blueprintEngine.js";

export type SandboxState =
  | "pending"
  | "booting"
  | "running"
  | "unhealthy"
  | "stopped"
  | "failed";

export type IsolationMode = "instabox" | "docker";

export interface SandboxSession {
  id: string;
  blueprintId: string;
  appName: string;
  workspacePath: string;
  mode: IsolationMode;
  port: number;
  previewUrl: string;
  localHealthUrl: string;
  status: SandboxState;
  createdAt: string;
  expiresAt: string; // 24h temporary TTL
  startedAt?: string;
  stoppedAt?: string;
  pid?: number;
  containerId?: string;
  logs: string[];
  exitCode?: number | null;
  meta?: Record<string, unknown>;
}

export interface CreateSandboxOptions {
  mode?: IsolationMode;
  preferredPort?: number;
  ttlMs?: number; // Sandbox expiration in milliseconds (default: 24 hours / 1 day)
}

// In-memory registry of active sandboxes
const sandboxRegistry = new Map<string, SandboxSession>();
const activeProcesses = new Map<string, ChildProcess>();
const allocatedPorts = new Set<number>();

/**
 * Checks if Docker CLI daemon is available
 */
export function isDockerAvailable(): boolean {
  try {
    execSync("docker info --format '{{.ServerVersion}}'", {
      stdio: "pipe",
      timeout: 1500,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Allocate an ephemeral port without conflicts
 */
export async function allocateEphemeralPort(preferred?: number): Promise<number> {
  if (preferred && !allocatedPorts.has(preferred)) {
    const isFree = await checkPortAvailable(preferred);
    if (isFree) {
      allocatedPorts.add(preferred);
      return preferred;
    }
  }

  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();

    server.on("error", (err) => {
      reject(new Error(`Failed to allocate ephemeral port: ${err.message}`));
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (addr && typeof addr === "object") {
        const port = addr.port;
        server.close(() => {
          allocatedPorts.add(port);
          resolve(port);
        });
      } else {
        reject(new Error("Unable to obtain port from server.address()"));
      }
    });
  });
}

/**
 * Verify whether a port can be bound
 */
function checkPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, "127.0.0.1");
  });
}

/**
 * Create a new sandbox record
 */
export async function createSandbox(
  blueprint: BlueprintResult,
  workspacePath: string,
  options: CreateSandboxOptions = {}
): Promise<SandboxSession> {
  const id = `sbx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const port = await allocateEphemeralPort(options.preferredPort);

  // If user requested docker but daemon isn't available, gracefully fall back to instabox
  let mode: IsolationMode = options.mode || "instabox";
  if (mode === "docker" && !isDockerAvailable()) {
    mode = "instabox";
  }

  const ttlMs = options.ttlMs || 24 * 60 * 60 * 1000; // Default: 24 Hours / 1 Day TTL
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();

  const localHealthUrl = `http://127.0.0.1:${port}`;
  const publicBase = process.env.SANDBOX_PREVIEW_BASE_URL?.trim().replace(/\/$/, "");
  const previewUrl =
    process.env.NODE_ENV !== "test" && publicBase
      ? `${publicBase}/${port}/`
      : localHealthUrl;

  const session: SandboxSession = {
    id,
    blueprintId: blueprint.id,
    appName: blueprint.appName,
    workspacePath,
    mode,
    port,
    previewUrl,
    localHealthUrl,
    status: "pending",
    createdAt: new Date().toISOString(),
    expiresAt,
    logs: [
      `[${new Date().toISOString()}] Sandbox created in ${mode} mode`,
      `[${new Date().toISOString()}] Ephemeral port allocated: ${port}`,
      `[${new Date().toISOString()}] Workspace: ${workspacePath}`,
      `[${new Date().toISOString()}] Ephemeral TTL: 24 Hours (Expires: ${expiresAt})`,
    ],
  };

  sandboxRegistry.set(id, session);
  return session;
}

/**
 * Boot up sandbox process inside InstaBox or Docker
 */
export async function startSandbox(sandboxId: string): Promise<SandboxSession> {
  const session = sandboxRegistry.get(sandboxId);
  if (!session) {
    throw new Error(`Sandbox session ${sandboxId} not found`);
  }

  if (session.status === "running" || session.status === "booting") {
    return session;
  }

  session.status = "booting";
  session.startedAt = new Date().toISOString();
  session.logs.push(`[${session.startedAt}] Booting sandbox service on port ${session.port}...`);

  try {
    if (session.mode === "docker" && isDockerAvailable()) {
      await startDockerSandbox(session);
    } else {
      await startInstaBoxSandbox(session);
    }
    return session;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    session.status = "failed";
    session.logs.push(`[${new Date().toISOString()}] Boot failure: ${msg}`);
    throw err;
  }
}

/**
 * InstaBox execution — spawns isolated child process
 */
function startInstaBoxSandbox(session: SandboxSession): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const serverScript = path.join(session.workspacePath, "server.js");
      // Strip sensitive secrets from child sandbox environment
      const safeEnv: Record<string, string> = {
        PORT: String(session.port),
        NODE_ENV: "development",
        PATH: process.env.PATH || "",
        HOME: process.env.HOME || "",
      };

      const child = spawn(process.execPath, [serverScript], {
        cwd: session.workspacePath,
        env: safeEnv,
        stdio: ["pipe", "pipe", "pipe"],
      });

      session.pid = child.pid;
      activeProcesses.set(session.id, child);

      const appendLog = (line: string) => {
        const trimmed = line.trim();
        if (trimmed) {
          session.logs.push(trimmed);
          if (session.logs.length > 500) session.logs.shift();
        }
      };

      child.stdout.on("data", (data) => {
        const text = data.toString();
        appendLog(text);
        if (text.includes("Server running on") || text.includes("Health check:")) {
          session.status = "running";
        }
      });

      child.stderr.on("data", (data) => {
        appendLog(`[STDERR] ${data.toString()}`);
      });

      child.on("error", (err) => {
        session.status = "failed";
        appendLog(`[ERROR] Process error: ${err.message}`);
        reject(err);
      });

      child.on("exit", (code, signal) => {
        session.status = "stopped";
        session.stoppedAt = new Date().toISOString();
        session.exitCode = code;
        allocatedPorts.delete(session.port);
        activeProcesses.delete(session.id);
        appendLog(`[EXIT] Process terminated with code=${code} signal=${signal}`);
      });

      // Give process brief moment to initialize
      setTimeout(() => {
        if (session.status !== "failed" && session.status !== "stopped") {
          session.status = "running";
          session.logs.push(`[${new Date().toISOString()}] InstaBox process running (PID: ${child.pid})`);
        }
        resolve();
      }, 300);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Docker execution fallback
 */
function startDockerSandbox(session: SandboxSession): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const containerName = `mantra-sbx-${session.id.toLowerCase()}`;
      const args = [
        "run",
        "-d",
        "--rm",
        "--name", containerName,
        "-p", `${session.port}:${session.port}`,
        "-v", `${session.workspacePath}:/app`,
        "-w", "/app",
        "-e", `PORT=${session.port}`,
        "node:20-alpine",
        "node", "server.js",
      ];

      const child = spawn("docker", args, { stdio: "pipe" });
      let output = "";

      child.stdout.on("data", (d) => { output += d.toString(); });
      child.stderr.on("data", (d) => {
        session.logs.push(`[DOCKER STDERR] ${d.toString()}`);
      });

      child.on("close", (code) => {
        if (code === 0) {
          session.containerId = output.trim();
          session.status = "running";
          session.logs.push(`[DOCKER] Container running: ${session.containerId.slice(0, 12)}`);
          resolve();
        } else {
          session.logs.push(`[DOCKER] Failed to start container, falling back to InstaBox`);
          startInstaBoxSandbox(session).then(resolve).catch(reject);
        }
      });
    } catch {
      startInstaBoxSandbox(session).then(resolve).catch(reject);
    }
  });
}

/**
 * Stop active sandbox session
 */
export async function stopSandbox(sandboxId: string): Promise<SandboxSession> {
  const session = sandboxRegistry.get(sandboxId);
  if (!session) {
    throw new Error(`Sandbox session ${sandboxId} not found`);
  }

  // Release port allocation
  allocatedPorts.delete(session.port);

  // Terminate InstaBox child process
  const child = activeProcesses.get(sandboxId);
  if (child && !child.killed) {
    try {
      child.kill("SIGTERM");
      setTimeout(() => {
        if (!child.killed) child.kill("SIGKILL");
      }, 500);
    } catch {
      // already stopped
    }
    activeProcesses.delete(sandboxId);
  }

  // Terminate Docker container if running
  if (session.containerId) {
    try {
      execSync(`docker stop ${session.containerId}`, { stdio: "ignore", timeout: 2000 });
    } catch {
      // container may have already exited
    }
  }

  session.status = "stopped";
  session.stoppedAt = new Date().toISOString();
  session.logs.push(`[${session.stoppedAt}] Sandbox stopped`);
  return session;
}

/**
 * Lookup sandbox session
 */
export function getSandbox(sandboxId: string): SandboxSession | undefined {
  return sandboxRegistry.get(sandboxId);
}

/**
 * List all sandbox sessions
 */
export function listSandboxes(): SandboxSession[] {
  return Array.from(sandboxRegistry.values());
}

/**
 * Terminate all running sandboxes on shutdown
 */
export async function stopAllSandboxes(): Promise<void> {
  const tasks = Array.from(sandboxRegistry.keys()).map((id) =>
    stopSandbox(id).catch(() => {})
  );
  await Promise.all(tasks);
}

/**
 * Sweep and prune expired sandboxes (24h TTL)
 */
export async function pruneExpiredSandboxes(): Promise<number> {
  const now = Date.now();
  let pruned = 0;
  for (const [id, session] of sandboxRegistry.entries()) {
    if (session.expiresAt && new Date(session.expiresAt).getTime() <= now) {
      try {
        await stopSandbox(id);
        sandboxRegistry.delete(id);
        pruned++;
      } catch (e) {
        console.error(`Failed to prune expired sandbox ${id}:`, e);
      }
    }
  }
  return pruned;
}
