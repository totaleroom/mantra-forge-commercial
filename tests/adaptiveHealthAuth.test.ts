import { describe, it, expect } from "vitest";
import {
  collectPublicAdaptiveHealth,
  detectOsDistro,
  getPaymentGatewayReadiness,
  systemRouter,
} from "../server/routes/system.js";
import { eventsRouter } from "../server/routes/events.js";
import { authRouter } from "../server/routes/auth.js";
import { getBugTrapSummary, getRecentRingEvents } from "../server/lib/systemLogger.js";

describe("Adaptive Healthcheck, Auth Diagnostics & Bug Trap", () => {
  it("detects Linux/OS distribution string safely", () => {
    const distro = detectOsDistro();
    expect(typeof distro).toBe("string");
    expect(distro.length).toBeGreaterThan(2);
  });

  it("collectPublicAdaptiveHealth adapts to proxy/TLS headers and returns 6 probes", async () => {
    const result = await collectPublicAdaptiveHealth({
      host: "127.0.0.1:3000",
      forwardedHost: "forge.example.com",
      forwardedProto: "https",
      forwardedFor: "203.0.113.10",
    });

    expect([200, 503]).toContain(result.httpStatus);
    expect(result.body.tlsActive).toBe(true);
    expect(result.body.proxyDetected).toBe(true);
    expect(typeof result.body.distro).toBe("string");
    expect(typeof result.body.platform).toBe("string");
    expect(result.body.probes.length).toBe(6);

    const probeNames = result.body.probes.map((p) => p.name);
    expect(probeNames).toEqual(
      expect.arrayContaining(["database", "storage", "memory", "auth", "paymentGateway", "bugTrap"]),
    );
    expect(result.body.checks.database).toBe("ok");
    expect(result.body.checks.storage).toBe("ok");
  });

  it("reports payment gateway readiness accurately", () => {
    const gw = getPaymentGatewayReadiness();
    expect(["mayar", "polar", "sandbox"]).toContain(gw.activeProvider);
    expect(["IDR", "USD"]).toContain(gw.currency);
    expect(typeof gw.mayar.configured).toBe("boolean");
    expect(typeof gw.polar.configured).toBe("boolean");
  });

  it("serves public-safe diagnostics at GET /api/system/diagnostics without exposing DB filePath to guests", async () => {
    const res = await systemRouter.request("/api/system/diagnostics", {
      headers: {
        host: "localhost:3000",
        "x-forwarded-proto": "https",
      },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.isAdmin).toBe(false);
    expect(Array.isArray(data.probes)).toBe(true);
    expect(Array.isArray(data.recentEvents)).toBe(true);
    expect(data.database.filePath).toBeUndefined();
    expect(data.request.tlsActive).toBe(true);
  });

  it("serves safe non-secret auth readiness at GET /api/auth/diagnostics", async () => {
    const res = await authRouter.request("/api/auth/diagnostics", {
      headers: { "x-forwarded-proto": "https" },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.emailPasswordEnabled).toBe(true);
    expect(typeof data.secretConfigured).toBe("boolean");
    expect(typeof data.smtpConfigured).toBe("boolean");
    expect(typeof data.canClaimFirstAdmin).toBe("boolean");
    expect(data.tlsActive).toBe(true);
  });

  it("ingests client Bug Trap diagnostic event into server ring buffer", async () => {
    const marker = `Vitest Bug Trap Marker ${Date.now()}`;
    const res = await eventsRouter.request("/api/events/client", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level: "warn",
        source: "client",
        message: marker,
        path: "/studio",
        metadata: { diagnostic: true },
      }),
    });

    expect(res.status).toBe(200);
    const payload = await res.json();
    expect(payload.success).toBe(true);

    const ring = getRecentRingEvents(20);
    expect(ring.some((e) => e.message.includes(marker))).toBe(true);

    const summary = getBugTrapSummary();
    expect(summary.active).toBe(true);
    expect(summary.ringBufferSize).toBeGreaterThan(0);
  });
});
