import { spawnSync } from "child_process";
import path from "path";
import { prisma } from "../auth.js";

let schemaReadyPromise: Promise<boolean> | null = null;
let schemaVerified = false;

async function hasCoreTables(): Promise<boolean> {
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('user', 'session', 'account', 'preview_deployment')",
    );
    const names = new Set((rows || []).map((r) => r.name));
    if (!names.has("user") || !names.has("session") || !names.has("account") || !names.has("preview_deployment")) {
      return false;
    }
    const cols = await prisma.$queryRawUnsafe<Array<{ name: string }>>("PRAGMA table_info('user')");
    return (cols || []).some((col) => col.name === "accountStatus");
  } catch {
    return false;
  }
}

/**
 * Self-healing SQLite schema bootstrapper.
 * On fresh containers (AI Studio preview, Cloud Run, fresh Dokploy volume),
 * prisma/dev.db may start empty (0 tables). Running prisma db push once on boot
 * guarantees auth, sessions, packs, and previews work immediately without 500s.
 */
export async function ensureSqliteSchemaReady(): Promise<boolean> {
  if (schemaVerified) return true;
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    try {
      if (await hasCoreTables()) {
        schemaVerified = true;
        return true;
      }

      const dbUrl =
        process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith("file:")
          ? process.env.DATABASE_URL
          : "file:./dev.db";

      const prismaCli = path.resolve(process.cwd(), "node_modules/prisma/build/index.js");
      console.warn(`[DB] Core SQLite tables missing — auto-initializing schema (${dbUrl})...`);

      const res = spawnSync(
        process.execPath,
        [prismaCli, "db", "push", "--skip-generate", "--accept-data-loss"],
        {
          cwd: process.cwd(),
          env: { ...process.env, DATABASE_URL: dbUrl },
          encoding: "utf8",
          timeout: 30000,
        },
      );

      if (res.status !== 0) {
        console.error("[DB] Auto prisma db push failed:", res.stderr || res.stdout);
        return false;
      }

      const ok = await hasCoreTables();
      if (ok) {
        schemaVerified = true;
        console.log("[DB] SQLite schema initialized successfully.");
      }
      return ok;
    } catch (err) {
      console.error("[DB] ensureSqliteSchemaReady error:", err);
      return false;
    } finally {
      schemaReadyPromise = null;
    }
  })();

  return schemaReadyPromise;
}
