import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import type { AddressInfo } from "net";
import fs from "fs";
import path from "path";

vi.mock("../server/auth.js", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { mcpToken?: string } }) => {
        if (where?.mcpToken === "test-mcp-token") {
          return { id: "user-test-1", mcpToken: "test-mcp-token", tier: "team" };
        }
        if (where?.mcpToken === "free-mcp-token") {
          return { id: "user-free-1", mcpToken: "free-mcp-token", tier: "free" };
        }
        return null;
      }),
    },
  },
}));

vi.mock("../server/middleware/auth.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/middleware/auth.js")>();
  return {
    ...actual,
    isMcpEligible: vi.fn((user: { tier?: string } | null) => user?.tier === "team"),
  };
});

vi.mock("../server/lib/serverLlm.js", () => ({
  callServerLLM: vi.fn(async ({ systemPrompt }: { systemPrompt?: string }) => {
    if (String(systemPrompt || "").includes("Lead Software Architect")) {
      return JSON.stringify({
        projectName: "McpFlow",
        oneLiner: "Task and invoice workflow app",
        appType: "SaaS",
        isMultiTenant: true,
        techStack: { framework: "React + Vite", database: "SQLite", auth: "Better Auth" },
        entities: [
          {
            name: "Workspace",
            fields: [{ name: "name", type: "string", isRequired: true }],
          },
          {
            name: "Task",
            fields: [
              { name: "title", type: "string", isRequired: true },
              { name: "workspaceId", type: "string", isRequired: true, relation: "Workspace" },
            ],
          },
        ],
        coreFeatures: ["Task board"],
        keyFlows: ["Create task"],
      });
    }
    return `---
type: SPEC
---

# Generated Spec

Generated deterministic mock specification for McpFlow covering Workspace and Task entities with /api/tasks routes.
`;
  }),
}));

import { mcpStreamableRouter } from "../server/routes/mcp-streamable.js";

async function parseMcpResponse(res: Response) {
  const ct = res.headers.get("content-type") || "";
  const text = await res.text();
  if (ct.includes("application/json")) {
    return JSON.parse(text);
  }
  const dataLines = text
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .filter(Boolean);
  return JSON.parse(dataLines[dataLines.length - 1] || "{}");
}

async function callMcp(baseUrl: string, body: Record<string, unknown>, token = "test-mcp-token") {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ jsonrpc: "2.0", ...body }),
  });
  return { res, json: await parseMcpResponse(res) };
}

describe("MCP Streamable HTTP (/mcp and /api/mcp/http)", () => {
  let server: ReturnType<typeof serve>;
  let baseUrl = "";

  beforeAll(async () => {
    const app = new Hono();
    app.route("/", mcpStreamableRouter);
    server = serve({ fetch: app.fetch, port: 0 });
    await new Promise<void>((resolve) => {
      server.once("listening", () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(path.resolve(process.cwd(), "config", "active-pack.user-test-1.json"), { force: true });
  });

  it("rejects unauthenticated POST /mcp with 401 and free tier with 403", async () => {
    const unauth = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test", version: "1.0.0" },
        },
      }),
    });
    expect(unauth.status).toBe(401);

    const { res: freeRes } = await callMcp(
      baseUrl,
      {
        id: 2,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "free-test", version: "1.0.0" },
        },
      },
      "free-mcp-token",
    );
    expect(freeRes.status).toBe(403);
  });

  it("handles initialize, tools/list, and compress_context + plan_agentic_blueprint", async () => {
    const { res: initRes, json: initJson } = await callMcp(baseUrl, {
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "vitest", version: "1.0.0" },
      },
    });
    expect(initRes.status).toBe(200);
    expect(initJson.result?.serverInfo?.name).toBe("mantra-forge-server");
    expect(initJson.result?.capabilities?.tools).toBeDefined();
    expect(initJson.result?.capabilities?.resources?.listChanged).toBe(true);
    expect(initJson.result?.capabilities?.resources?.subscribe).toBeUndefined();
    expect(initJson.result?.capabilities?.prompts).toBeDefined();

    const listRes = await fetch(`${baseUrl}/api/mcp/http`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "x-mcp-token": "test-mcp-token",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    });
    expect(listRes.status).toBe(200);
    const listJson = await parseMcpResponse(listRes);
    const toolNames = (listJson.result?.tools || []).map((t: { name: string }) => t.name);
    expect(toolNames).toEqual(
      expect.arrayContaining([
        "generate_mantra_pack",
        "compress_context",
        "read_telemetry_health",
        "reflect_schema",
        "inspect_active_pack",
        "plan_agentic_blueprint",
      ]),
    );

    const { json: compressJson } = await callMcp(baseUrl, {
      id: 3,
      method: "tools/call",
      params: {
        name: "compress_context",
        arguments: {
          text: "INFO line 1\nINFO line 1\nError: sample failure\n   at fn (app.ts:10:2)",
        },
      },
    });
    expect(compressJson.result?.isError).not.toBe(true);
    expect(compressJson.result?.content?.[0]?.text).toBeTruthy();

    const { json: planJson } = await callMcp(baseUrl, {
      id: 4,
      method: "tools/call",
      params: {
        name: "plan_agentic_blueprint",
        arguments: { idea: "Build a SaaS subscription analytics dashboard" },
      },
    });
    expect(planJson.result?.isError).not.toBe(true);
    const parsedBp = JSON.parse(planJson.result?.content?.[0]?.text || "{}");
    expect(parsedBp.contract?.entities?.length).toBeGreaterThanOrEqual(4);
    expect(parsedBp.contract?.uiComponents?.length).toBeGreaterThan(0);
  });

  it("generates pack via generate_mantra_pack, populates resources, and serves prompts", async () => {
    const { res: genRes, json: genJson } = await callMcp(baseUrl, {
      id: 10,
      method: "tools/call",
      params: {
        name: "generate_mantra_pack",
        arguments: {
          idea: "Workspace task tracker",
          mode: "agent",
          tags: { database: ["SQLite"] },
        },
      },
    });
    expect(genRes.status).toBe(200);
    expect(genJson.result?.isError).not.toBe(true);
    const genPayload = JSON.parse(genJson.result?.content?.[0]?.text || "{}");
    expect(genPayload.projectName).toBe("McpFlow");
    expect(genPayload.files?.prisma_schema).toContain("model Task");
    expect(genPayload.files?.openapi_yaml).toContain('openapi: "3.1.0"');
    expect(genPayload.validationSummary?.total).toBeGreaterThan(0);

    const { json: inspectJson } = await callMcp(baseUrl, {
      id: 11,
      method: "tools/call",
      params: { name: "inspect_active_pack", arguments: {} },
    });
    const inspected = JSON.parse(inspectJson.result?.content?.[0]?.text || "{}");
    expect(inspected.loaded).toBe(true);
    expect(inspected.projectName).toBe("McpFlow");
    expect(inspected.hasProjectIR).toBe(true);

    const { json: resListJson } = await callMcp(baseUrl, {
      id: 12,
      method: "resources/list",
      params: {},
    });
    const uris = (resListJson.result?.resources || []).map((r: { uri: string }) => r.uri);
    expect(uris).toContain("mantra://project/openapi_yaml");

    const { json: readResJson } = await callMcp(baseUrl, {
      id: 13,
      method: "resources/read",
      params: { uri: "mantra://project/openapi_yaml" },
    });
    expect(readResJson.result?.contents?.[0]?.mimeType).toBe("application/yaml");
    expect(readResJson.result?.contents?.[0]?.text).toContain('openapi: "3.1.0"');

    const { json: promptsListJson } = await callMcp(baseUrl, {
      id: 14,
      method: "prompts/list",
      params: {},
    });
    expect(promptsListJson.result?.prompts?.[0]?.name).toBe("bootstrap_project");

    const { json: promptGetJson } = await callMcp(baseUrl, {
      id: 15,
      method: "prompts/get",
      params: { name: "bootstrap_project", arguments: {} },
    });
    expect(promptGetJson.result?.messages?.[0]?.content?.text).toContain("McpFlow");
  });

  it("handles GET and DELETE on stateless /mcp cleanly without 500", async () => {
    const getRes = await fetch(`${baseUrl}/mcp`, {
      method: "GET",
      headers: { Authorization: "Bearer test-mcp-token" },
    });
    expect(getRes.status).toBeLessThan(500);

    const delRes = await fetch(`${baseUrl}/mcp`, {
      method: "DELETE",
      headers: { Authorization: "Bearer test-mcp-token" },
    });
    expect(delRes.status).toBeLessThan(500);
  });
});
