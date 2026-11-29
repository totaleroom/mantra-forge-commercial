import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

const { callServerLLMMock } = vi.hoisted(() => ({
  callServerLLMMock: vi.fn(async () => "OK"),
}));

vi.mock("../server/lib/serverLlm.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/lib/serverLlm.js")>();
  return {
    ...actual,
    callServerLLM: callServerLLMMock,
  };
});

import { byokRouter } from "../server/routes/byok.js";

describe("BYOK Verification Routes (/api/byok/test & /api/byok/models)", () => {
  const app = new Hono();
  app.route("/", byokRouter);

  beforeEach(() => {
    vi.restoreAllMocks();
    callServerLLMMock.mockReset();
    callServerLLMMock.mockResolvedValue("OK");
  });

  it("rejects missing apiKey or model with 400", async () => {
    const resNoKey = await app.request("/api/byok/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId: "openai", model: "gpt-4o-mini" }),
    });
    expect(resNoKey.status).toBe(400);
    const jsonNoKey = await resNoKey.json();
    expect(jsonNoKey.ok).toBe(false);

    const resNoModel = await app.request("/api/byok/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ providerId: "openai", apiKey: "sk-test" }),
    });
    expect(resNoModel.status).toBe(400);
  });

  it("blocks SSRF private baseUrl on /api/byok/test and /api/byok/models", async () => {
    const resTest = await app.request("/api/byok/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "custom",
        baseUrl: "http://127.0.0.1:8080/v1",
        apiKey: "sk-test",
        model: "llama3",
      }),
    });
    expect(resTest.status).toBe(400);

    const resModels = await app.request("/api/byok/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "custom",
        baseUrl: "http://169.254.169.254/latest",
        apiKey: "sk-test",
      }),
    });
    expect(resModels.status).toBe(400);
  });

  it("executes real inference check and returns verified metadata", async () => {
    const res = await app.request("/api/byok/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "openai",
        apiKey: "sk-live-test",
        model: "gpt-4o-mini",
      }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.model).toBe("gpt-4o-mini");
    expect(json.reply).toBe("OK");
    expect(callServerLLMMock).toHaveBeenCalledTimes(1);
  });

  it("maps upstream 401 authentication failures accurately", async () => {
    callServerLLMMock.mockRejectedValueOnce(new Error("LLM HTTP 401 Invalid API key"));
    const res = await app.request("/api/byok/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "openai",
        apiKey: "sk-bad",
        model: "gpt-4o-mini",
      }),
    });
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toContain("401");
  });

  it("fetches remote model catalog for OpenAI-compatible providers", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [{ id: "gpt-4o-mini" }, { id: "gpt-4o" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await app.request("/api/byok/models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: "openai",
        apiKey: "sk-test",
      }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.models).toEqual(["gpt-4o-mini", "gpt-4o"]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
