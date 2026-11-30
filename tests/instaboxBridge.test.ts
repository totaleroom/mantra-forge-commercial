import { describe, it, expect, vi, beforeEach } from "vitest";
import zlib from "zlib";
import { Hono } from "hono";
import {
  MAX_PREVIEW_GZIP_BYTES,
  buildManualBridgeCommand,
  buildPreviewBundleFiles,
  createPreviewTarGzBuffer,
  isValidPreviewSlug,
  pickAvailablePreviewPort,
  sanitizeTarEntryPath,
  toSafePreviewSlug,
} from "../server/lib/instaboxBridge.js";

vi.mock("../server/auth.js", () => ({
  auth: {
    api: {
      getSession: vi.fn(async () => null),
    },
  },
  prisma: {
    member: { findFirst: vi.fn(async () => null) },
    previewDeployment: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
      updateMany: vi.fn(async () => ({ count: 0 })),
      create: vi.fn(),
      findUnique: vi.fn(async () => null),
      update: vi.fn(),
    },
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: unknown) => Promise<unknown>)({
          previewDeployment: {
            create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "prv_1", ...data })),
            update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "prv_1", ...data })),
          },
        });
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
  },
}));

vi.mock("../server/lib/systemLogger.js", () => ({
  logSystemEvent: vi.fn(async () => undefined),
}));

import { instaboxPreviewRouter } from "../server/routes/instaboxPreview.js";

describe("InstaBox Metal Preview Bridge (tar+gzip, safety & HTTP routes)", () => {
  const app = new Hono();
  app.route("/", instaboxPreviewRouter);

  beforeEach(() => {
    delete process.env.INSTABOX_API_KEY;
    delete process.env.INSTABOX_BIN;
  });

  it("packs valid USTAR tar+gzip archive under 900 KB ceiling", () => {
    const files = buildPreviewBundleFiles({
      projectName: "Totale Tracker",
      slug: "totale-tracker",
      mockupHtml: "<!DOCTYPE html><html><body><h1>Totale Tracker</h1></body></html>",
      stack: { frontend: "React Native + Web", backend: "Hono" },
      fileCount: 24,
    });
    const packed = createPreviewTarGzBuffer(files);
    expect(packed.sizeBytes).toBeGreaterThan(100);
    expect(packed.sizeBytes).toBeLessThanOrEqual(MAX_PREVIEW_GZIP_BYTES);
    // Gzip magic bytes 0x1f 0x8b
    expect(packed.buffer[0]).toBe(0x1f);
    expect(packed.buffer[1]).toBe(0x8b);

    const gunzipped = zlib.gunzipSync(packed.buffer).toString("utf8");
    expect(gunzipped).toContain("index.html");
    expect(gunzipped).toContain("manifest.json");
    expect(gunzipped).toContain("README-PREVIEW.txt");
    expect(gunzipped).toContain("Totale Tracker");
  });

  it("rejects preview bundle exceeding 900 KB gzip cap", async () => {
    const crypto = await import("crypto");
    const randomLike = crypto.randomBytes(4096).toString("base64");
    expect(() =>
      createPreviewTarGzBuffer([{ path: "index.html", content: randomLike }], 1024),
    ).toThrow(/melebihi batas maksimum/i);
  });

  it("blocks path traversal and absolute paths in tar entries", () => {
    expect(() => sanitizeTarEntryPath("../etc/passwd")).toThrow(/Path traversal/i);
    expect(() => sanitizeTarEntryPath("/etc/passwd")).toThrow(/Path absolut/i);
    expect(() => sanitizeTarEntryPath("a/../../b.html")).toThrow(/Path traversal/i);
    expect(sanitizeTarEntryPath("preview/index.html")).toBe("preview/index.html");
  });

  it("validates and sanitizes slugs cleanly", () => {
    const slug = toSafePreviewSlug("Totale Tracker — V2!!", "ab12");
    expect(isValidPreviewSlug(slug)).toBe(true);
    expect(slug).toBe("totale-tracker-v2-ab12");
    expect(isValidPreviewSlug("../bad")).toBe(false);
    expect(buildManualBridgeCommand(slug)).toContain("python3 bridge.py new");
  });

  it("never allocates reserved ports 3000, 3001, 8088", () => {
    const port = pickAvailablePreviewPort([3000, 3001, 8088, 4100]);
    expect(port).toBe(4101);
    expect([3000, 3001, 8088]).not.toContain(port);
  });

  it("serves GET /api/instabox/status and streams POST /api/instabox/tarball", async () => {
    const statusRes = await app.request("/api/instabox/status");
    expect(statusRes.status).toBe(200);
    const statusJson = await statusRes.json();
    expect(statusJson.ok).toBe(true);
    expect(statusJson.reservedPorts).toEqual(expect.arrayContaining([3000, 3001, 8088]));
    expect(statusJson.maxGzipBytes).toBe(MAX_PREVIEW_GZIP_BYTES);

    const tarRes = await app.request("/api/instabox/tarball", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectName: "Totale Tracker",
        mockupHtml: "<!DOCTYPE html><html><body><h1>Totale Tracker Multi-View</h1></body></html>",
      }),
    });
    expect(tarRes.status).toBe(200);
    expect(tarRes.headers.get("Content-Type")).toContain("application/gzip");
    expect(Number(tarRes.headers.get("X-Preview-Gzip-Bytes"))).toBeGreaterThan(80);
  });

  it("returns 422 INSTABOX_UNCONFIGURED with manual bridge.py command when CLI & API key are absent", async () => {
    const deployRes = await app.request("/api/instabox/deploy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectName: "Totale Tracker",
        mockupHtml: "<!DOCTYPE html><html><body><h1>Totale Tracker Preview</h1></body></html>",
      }),
    });
    expect(deployRes.status).toBe(422);
    const json = await deployRes.json();
    expect(json.code).toBe("INSTABOX_UNCONFIGURED");
    expect(json.manualCommand).toContain("bridge.py new");
    expect(json.sizeBytes).toBeGreaterThan(80);
  });
});
