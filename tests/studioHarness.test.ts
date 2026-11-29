import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

const { callServerLLMMock } = vi.hoisted(() => ({
  callServerLLMMock: vi.fn(),
}));

vi.mock("../server/lib/serverLlm.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/lib/serverLlm.js")>();
  return {
    ...actual,
    callServerLLM: callServerLLMMock,
  };
});

vi.mock("../server/auth.js", () => ({
  auth: {
    api: {
      getSession: vi.fn(async () => null),
    },
  },
}));

import { studioHarnessRouter } from "../server/routes/studioHarness.js";

describe("BYOK Documentation & Handoff Harness (/api/studio/*)", () => {
  const app = new Hono();
  app.route("/", studioHarnessRouter);

  const validByok = {
    providerId: "openai",
    apiKey: "sk-harness-test",
    model: "gpt-4o-mini",
  };

  beforeEach(() => {
    callServerLLMMock.mockReset();
  });

  it("enforces BYOK_REQUIRED 400 when API key or model is missing", async () => {
    const res = await app.request("/api/studio/initial-questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea: "Build CRM" }),
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.code).toBe("BYOK_REQUIRED");
  });

  it("generates dynamic initial discovery questions via BYOK model", async () => {
    callServerLLMMock.mockResolvedValueOnce(
      JSON.stringify({
        headline: "Rancang Sistem Manajemen Klinik",
        subheadline: "Lengkapi 4 poin kunci untuk menyusun arsitektur.",
        detectedDomain: "Healthcare SaaS",
        questions: [
          {
            id: "clinic_scope",
            label: "Skala Klinik",
            question: "Apakah sistem dipakai satu klinik atau multi-cabang?",
            placeholder: "Multi-cabang dengan isolasi tenant",
            suggestedAnswers: ["Single Clinic", "Multi-Branch"],
          },
        ],
      }),
    );

    const res = await app.request("/api/studio/initial-questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea: "Aplikasi antrian klinik", byok: validByok }),
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.detectedDomain).toBe("Healthcare SaaS");
    expect(json.questions.length).toBe(1);
    expect(json.model).toBe("gpt-4o-mini");
  });

  it("synthesizes full ProjectIR, OpenAPI 3.1, validation, completeness, and dynamic tasks", async () => {
    callServerLLMMock.mockImplementation(async ({ systemPrompt }: { systemPrompt?: string }) => {
      if (String(systemPrompt || "").includes("Lead Software Architect")) {
        return JSON.stringify({
          projectName: "ClinicFlow",
          oneLiner: "Multi-branch clinic queue and billing platform",
          appType: "Healthcare SaaS",
          tenancy: "workspace",
          isMultiTenant: true,
          entities: [
            { name: "Workspace", fields: [{ name: "name", type: "string", isRequired: true }] },
            {
              name: "Patient",
              fields: [
                { name: "fullName", type: "string", isRequired: true },
                { name: "workspaceId", type: "string", isRequired: true, relation: "Workspace" },
              ],
            },
          ],
          coreFeatures: ["Queue booking", "Medical billing"],
          keyFlows: ["Register patient", "Issue invoice"],
        });
      }
      return `---
type: SPEC
---

# ClinicFlow Specification

Covering Workspace and Patient entities with /api/patients routes and full architectural invariants for the ClinicFlow healthcare platform.
`;
    });

    const res = await app.request("/api/studio/synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: "Aplikasi manajemen antrian klinik dan billing pasien multi-cabang",
        prd: "---\ntype: PRD\n---\n# ClinicFlow PRD\nPatient queue and multi-branch clinic scheduling system specification.",
        byok: validByok,
      }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.projectName).toBe("ClinicFlow");
    expect(json.projectIR.entities.length).toBe(2);
    expect(json.fileMap.openapi_yaml).toContain('openapi: "3.1.0"');
    expect(json.fileMap.prisma_schema).toContain("model Patient");
    expect(json.completeness.score).toBe(100);
    expect(json.blueprint.contract.entities.length).toBe(2);
    expect(json.tasks.length).toBeGreaterThanOrEqual(4);
  });
});
