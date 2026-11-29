import fs from "fs";
import path from "path";

export type HealthReportPathResult =
  | { ok: true; filePath: string }
  | { ok: false; reason: string };

/** Resolve and validate the only MCP-readable telemetry path under a project root. */
export function resolveHealthReportPath(projectPath: string): HealthReportPathResult {
  if (!projectPath || typeof projectPath !== "string") {
    return { ok: false, reason: "projectPath is required" };
  }

  const resolvedRoot = path.resolve(projectPath);
  const filePath = path.resolve(resolvedRoot, ".agent", "health-report.json");
  const rel = path.relative(resolvedRoot, filePath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return { ok: false, reason: "path traversal blocked" };
  }
  if (!filePath.endsWith(`${path.sep}.agent${path.sep}health-report.json`)) {
    return { ok: false, reason: "only .agent/health-report.json may be read" };
  }

  return { ok: true, filePath };
}

/** Reject symlinks so a crafted projectPath cannot escape the jail via link targets. */
export function assertHealthReportReadable(filePath: string): { ok: true } | { ok: false; reason: string } {
  try {
    const stat = fs.lstatSync(filePath);
    if (stat.isSymbolicLink()) {
      return { ok: false, reason: "symlinks are not allowed" };
    }
    if (!stat.isFile()) {
      return { ok: false, reason: "health report is not a regular file" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "file not found" };
  }
}
