import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { Hono } from "hono";
import fs from "node:fs";
import path from "node:path";

const { callServerLLMMock } = vi.hoisted(() => ({
  callServerLLMMock: vi.fn(async () => "ACP grounded response on Workspace entity."),
}));

vi.mock("../server/lib/serverLlm.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/lib/serverLlm.js")>();
  return {
    ...actual,
    callServerLLM: callServerLLMMock,
  };
});

vi.mock("../server/auth.js", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { mcpToken?: string } }) => {
        if (where?.mcpToken === "acp-token-user-1") {
          return { id: "acp-user-1", email: "user1@example.com", mcpToken: "acp-token-user-1" };
        }
        if (where?.mcpToken === "acp-token-user-2") {
          return { id: "acp-user-2", email: "user2@example.com", mcpToken: "acp-token-user-2" };
        }
        return null;
      }),
    },
  },
  auth: {
    api: {
      getSession: vi.fn(async () => null),
    },
  },
}));

import { acpRouter } from "../server/routes/acp.js";
import { saveActivePackForUser } from "../server/lib/activePackStore.js";

describe("Agent Client Protocol (ACP v1) Routes", () => {
  const app = new Hono();
  app.route("/", acpRouter);

  beforeAll(() => {
    saveActivePackForUser("acp-user-1", {
      projectName: "AcpDemo",
      idea: "Demo project",
      meta: {
        projectName: "AcpDemo",
        projectIR: { tenancy: "user", entities: [{ modelName: "Note" }] },
      },
      files: {
        agent_index: "---\ntype: INDEX\n---\n# AcpDemo Index",
        openapi_yaml: 'openapi: "3.1.0"\ninfo:\n  title: AcpDemo\n  version: "1.0.0"\npaths: {}\ncomponents: {}',
      },
    });
  });

  afterAll(() => {
    fs.rmSync(path.resolve(process.cwd(), "config", "active-pack.acp-user-1.json"), { force: true });
  });

  async function rpc(method: string, params: Record<string, unknown> = {}, token = "acp-token-user-1") {
    const res = await app.request("/api/acp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    return { res, json: await res.json() };
  }

  it("exposes capabilities publicly and rejects unauthenticated POST /api/acp with 401", async () => {
    const capRes = await app.request("/api/acp/capabilities");
    expect(capRes.status).toBe(200);
    const cap = await capRes.json();
    expect(cap.protocolVersion).toBe(1);
    expect(cap.methods).toContain("session/prompt");

    const unauth = await app.request("/api/acp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
    });
    expect(unauth.status).toBe(401);
  });

  it("handles full ACP session lifecycle, /manifest, BYOK prompt, and cross-user isolation", async () => {
    const { json: init } = await rpc("initialize");
    expect(init.result.protocolVersion).toBe(1);

    const { json: created } = await rpc("session/new", {
      cwd: "/workspace/acp-demo",
      byok: { providerId: "openai", apiKey: "sk-acp", model: "gpt-4o-mini" },
    });
    const sessionId = created.result.sessionId;
    expect(sessionId).toMatch(/^acp_/);

    const { json: manifestPrompt } = await rpc("session/prompt", {
      sessionId,
      prompt: "/manifest",
    });
    expect(manifestPrompt.result.stopReason).toBe("end_turn");
    expect(manifestPrompt.result.text).toContain("AcpDemo");

    const { json: llmPrompt } = await rpc("session/prompt", {
      sessionId,
      prompt: "Explain Note entity",
    });
    expect(llmPrompt.result.stopReason).toBe("end_turn");
    expect(llmPrompt.result.text).toContain("ACP grounded response");

    const { json: readPack } = await rpc("pack/read", { key: "openapi_yaml" });
    expect(readPack.result.content).toContain('openapi: "3.1.0"');

    const { json: listed } = await rpc("session/list");
    expect(listed.result.sessions.some((s: { sessionId: string }) => s.sessionId === sessionId)).toBe(true);

    // Cross-user isolation check (user-2 cannot load or stream user-1's session)
    const { res: forbiddenLoad } = await rpc("session/load", { sessionId }, "acp-token-user-2");
    expect(forbiddenLoad.status).toBe(403);

    const sseForbidden = await app.request(`/api/acp/sessions/${sessionId}/events`, {
      headers: { Authorization: "Bearer acp-token-user-2" },
    });
    expect(sseForbidden.status).toBe(403);
  });
});
