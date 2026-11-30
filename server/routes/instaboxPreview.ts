import { Hono } from "hono";
import crypto from "crypto";
import { z } from "zod";
import { auth, prisma } from "../auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";
import { logSystemEvent } from "../lib/systemLogger.js";
import {
  MAX_PREVIEW_GZIP_BYTES,
  PREVIEW_TTL_MS,
  buildManualBridgeCommand,
  buildPreviewBundleFiles,
  createPreviewTarGzBuffer,
  deployPreviewToInstabox,
  detectInstaboxTransport,
  getInstaboxMetalStatus,
  pickAvailablePreviewPort,
  stopInstaboxPreview,
  toSafePreviewSlug,
} from "../lib/instaboxBridge.js";

export const instaboxPreviewRouter = new Hono();

const deploySchema = z.object({
  projectName: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(48).optional(),
  mockupHtml: z.string().min(40).max(2_500_000),
  stack: z.record(z.string(), z.string()).optional(),
  fileCount: z.number().int().min(0).max(500).optional(),
});

async function resolveScope(c: any): Promise<{ workspaceId: string | null; sessionKey: string | null; userId: string | null }> {
  let userId: string | null = null;
  let workspaceId: string | null = null;

  try {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (session?.user?.id) {
      userId = session.user.id;
      const requestedWs = String(c.req.header("x-workspace-id") || "").trim();
      if (requestedWs) {
        const membership = await prisma.member.findFirst({
          where: { userId, workspaceId: requestedWs },
          select: { workspaceId: true },
        });
        workspaceId = membership?.workspaceId ?? null;
      }
      if (!workspaceId) {
        const firstMembership = await prisma.member.findFirst({
          where: { userId },
          select: { workspaceId: true },
        });
        workspaceId = firstMembership?.workspaceId ?? null;
      }
    }
  } catch {
    // Guest scope fallback
  }

  const rawGuestSession = String(c.req.header("x-preview-session") || "").trim();
  const sessionKey = /^[a-zA-Z0-9_-]{8,64}$/.test(rawGuestSession) ? rawGuestSession : null;

  return { workspaceId, sessionKey, userId };
}

async function expireStaleDeployments() {
  const now = new Date();
  await enqueueWrite(() =>
    prisma.$transaction([
      prisma.previewDeployment.updateMany({
        where: {
          status: "active",
          expiresAt: { lt: now },
        },
        data: {
          status: "expired",
        },
      }),
    ]),
  ).catch(() => null);
}

/**
 * GET /api/instabox/status
 * Reports active Hybrid Bridge transport (CLI / API / unconfigured), Metal status, reserved ports, and active previews count.
 */
instaboxPreviewRouter.get("/api/instabox/status", async (c) => {
  await expireStaleDeployments();
  const transport = detectInstaboxTransport();
  const shouldProbeMetal = c.req.query("probe") === "1";

  const metal = shouldProbeMetal
    ? await getInstaboxMetalStatus()
    : {
        transport: transport.mode,
        instanceName: transport.instanceName,
        reachable: transport.mode !== "unconfigured",
        state: transport.mode === "unconfigured" ? "unconfigured" : "ready",
        specs: "4 vCPU · 8 GB RAM · 20 GB Disk (auto-suspend 30m)",
        message:
          transport.mode === "cli"
            ? `CLI lokal terdeteksi (${transport.cliPath}). Siap deploy ke ${transport.instanceName}.`
            : transport.mode === "api"
              ? `Mode API https://api.instabox.sh aktif untuk instance ${transport.instanceName}.`
              : "CLI ~/.local/bin/instabox dan INSTABOX_API_KEY belum terdeteksi di server ini. Gunakan unduh tarball (.tar.gz) + bridge.py.",
      };

  const activeCount = await prisma.previewDeployment.count({
    where: { status: "active", expiresAt: { gt: new Date() } },
  });

  return c.json({
    ok: true,
    transport: transport.mode,
    instanceName: transport.instanceName,
    reservedPorts: transport.reservedPorts,
    maxGzipBytes: MAX_PREVIEW_GZIP_BYTES,
    ttlHours: 24,
    activeCount,
    metal,
  });
});

/**
 * GET /api/instabox/previews
 * Lists temporary preview deployments scoped to the current authenticated workspace or guest preview session.
 */
instaboxPreviewRouter.get("/api/instabox/previews", async (c) => {
  await expireStaleDeployments();
  const scope = await resolveScope(c);

  if (!scope.workspaceId && !scope.sessionKey) {
    return c.json({ ok: true, previews: [] });
  }

  const where = scope.workspaceId
    ? { workspaceId: scope.workspaceId }
    : { sessionKey: scope.sessionKey! };

  const previews = await prisma.previewDeployment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return c.json({
    ok: true,
    previews: previews.map((p) => ({
      ...p,
      remainingMs: Math.max(0, new Date(p.expiresAt).getTime() - Date.now()),
    })),
  });
});

/**
 * POST /api/instabox/tarball
 * Builds and streams a ready-to-deploy preview-<slug>.tar.gz (<= 900 KB) for manual bridge.py usage.
 */
instaboxPreviewRouter.post("/api/instabox/tarball", async (c) => {
  try {
    const raw = await c.req.json().catch(() => ({}));
    const parsed = deploySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ ok: false, error: "Payload preview tidak valid." }, 400);
    }

    const slug = toSafePreviewSlug(parsed.data.slug || parsed.data.projectName);
    const files = buildPreviewBundleFiles({
      projectName: parsed.data.projectName,
      slug,
      mockupHtml: parsed.data.mockupHtml,
      stack: parsed.data.stack,
      fileCount: parsed.data.fileCount,
    });
    const packed = createPreviewTarGzBuffer(files);

    return new Response(new Uint8Array(packed.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/gzip",
        "Content-Disposition": `attachment; filename="preview-${slug}.tar.gz"`,
        "X-Preview-Slug": slug,
        "X-Preview-Gzip-Bytes": String(packed.sizeBytes),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat tarball preview.";
    return c.json({ ok: false, error: message }, 400);
  }
});

/**
 * POST /api/instabox/deploy
 * Packs multi-view HTML preview into <= 900 KB tar+gzip, deploys via Hybrid InstaBox Bridge (CLI or API),
 * and persists a 24h TTL deployment record.
 */
instaboxPreviewRouter.post("/api/instabox/deploy", async (c) => {
  try {
    await expireStaleDeployments();
    const scope = await resolveScope(c);
    const raw = await c.req.json().catch(() => ({}));
    const parsed = deploySchema.safeParse(raw);
    if (!parsed.success) {
      return c.json(
        { ok: false, error: "Data preview tidak lengkap (projectName dan mockupHtml wajib diisi)." },
        400,
      );
    }

    const randomTag = crypto.randomBytes(2).toString("hex");
    const slug = toSafePreviewSlug(parsed.data.slug || parsed.data.projectName, randomTag);
    const bundleFiles = buildPreviewBundleFiles({
      projectName: parsed.data.projectName,
      slug,
      mockupHtml: parsed.data.mockupHtml,
      stack: parsed.data.stack,
      fileCount: parsed.data.fileCount,
    });
    const packed = createPreviewTarGzBuffer(bundleFiles);

    const transportInfo = detectInstaboxTransport();
    if (transportInfo.mode === "unconfigured") {
      return c.json(
        {
          ok: false,
          code: "INSTABOX_UNCONFIGURED",
          error:
            "Host ini belum memiliki CLI ~/.local/bin/instabox maupun INSTABOX_API_KEY. Unduh tarball preview (.tar.gz) lalu jalankan bridge.py di mesin Anda.",
          slug,
          sizeBytes: packed.sizeBytes,
          maxGzipBytes: MAX_PREVIEW_GZIP_BYTES,
          manualCommand: buildManualBridgeCommand(slug),
        },
        422,
      );
    }

    const activeRows = await prisma.previewDeployment.findMany({
      where: { status: "active", expiresAt: { gt: new Date() } },
      select: { port: true },
    });
    const port = pickAvailablePreviewPort(activeRows.map((r) => r.port));

    const deployed = await deployPreviewToInstabox({
      slug,
      port,
      tarGzBuffer: packed.buffer,
    });

    const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS);
    const record = await enqueueWrite(() =>
      prisma.$transaction((tx) =>
        tx.previewDeployment.create({
          data: {
            workspaceId: scope.workspaceId,
            sessionKey: scope.sessionKey,
            projectName: parsed.data.projectName,
            slug: deployed.slug,
            port: deployed.port,
            previewUrl: deployed.previewUrl,
            transport: deployed.transport,
            sizeBytes: deployed.sizeBytes,
            status: "active",
            expiresAt,
          },
        }),
      ),
    );

    void logSystemEvent({
      level: "info",
      source: "api",
      message: `Deployed temporary InstaBox preview "${record.projectName}" (${record.slug}) on port ${record.port}`,
      path: "/api/instabox/deploy",
      userId: scope.userId,
      workspaceId: scope.workspaceId,
      metadata: {
        previewId: record.id,
        port: record.port,
        transport: record.transport,
        sizeBytes: record.sizeBytes,
      },
    });

    return c.json({
      ok: true,
      deployment: {
        ...record,
        remainingMs: PREVIEW_TTL_MS,
      },
      manualCommand: buildManualBridgeCommand(record.slug),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal melakukan deploy preview ke InstaBox.";
    void logSystemEvent({
      level: "error",
      source: "api",
      message: `InstaBox preview deploy failed: ${message}`,
      path: "/api/instabox/deploy",
    });
    return c.json({ ok: false, error: message }, 400);
  }
});

/**
 * POST /api/instabox/stop/:id
 * Stops the remote HTTP server, unpublishes the port on InstaBox Metal, and marks the deployment stopped.
 */
instaboxPreviewRouter.post("/api/instabox/stop/:id", async (c) => {
  try {
    const id = String(c.req.param("id") || "").trim();
    if (!id) return c.json({ ok: false, error: "ID preview tidak valid." }, 400);

    const scope = await resolveScope(c);
    const existing = await prisma.previewDeployment.findUnique({ where: { id } });
    if (!existing) {
      return c.json({ ok: false, error: "Deployment preview tidak ditemukan." }, 404);
    }

    const ownedByWorkspace = Boolean(scope.workspaceId && existing.workspaceId === scope.workspaceId);
    const ownedBySession = Boolean(scope.sessionKey && existing.sessionKey === scope.sessionKey);
    if (!ownedByWorkspace && !ownedBySession) {
      return c.json({ ok: false, error: "Tidak memiliki izin untuk menghentikan preview ini." }, 403);
    }

    const stopResult = await stopInstaboxPreview({ slug: existing.slug, port: existing.port });

    const updated = await enqueueWrite(() =>
      prisma.$transaction((tx) =>
        tx.previewDeployment.update({
          where: { id: existing.id },
          data: {
            status: "stopped",
            stoppedAt: new Date(),
          },
        }),
      ),
    );

    return c.json({
      ok: true,
      message: stopResult.message,
      deployment: updated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menghentikan preview.";
    return c.json({ ok: false, error: message }, 400);
  }
});
