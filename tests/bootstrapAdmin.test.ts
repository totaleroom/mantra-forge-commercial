import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { findUniqueMock, updateMock } = vi.hoisted(() => ({
  findUniqueMock: vi.fn(async () => null),
  updateMock: vi.fn(async () => null),
}));

vi.mock("../server/auth.js", () => ({
  prisma: {
    user: {
      findUnique: findUniqueMock,
      update: updateMock,
    },
  },
}));

import { ensureSuperadminBootstrapped } from "../server/lib/bootstrapAdmin.js";

describe("ensureSuperadminBootstrapped", () => {
  const originalAuto = process.env.AUTO_BOOTSTRAP_ADMIN;
  const originalBypass = process.env.ADMIN_BYPASS_KEY;

  beforeEach(() => {
    vi.restoreAllMocks();
    findUniqueMock.mockClear();
    updateMock.mockClear();
  });

  afterEach(() => {
    if (originalAuto === undefined) delete process.env.AUTO_BOOTSTRAP_ADMIN;
    else process.env.AUTO_BOOTSTRAP_ADMIN = originalAuto;
    if (originalBypass === undefined) delete process.env.ADMIN_BYPASS_KEY;
    else process.env.ADMIN_BYPASS_KEY = originalBypass;
  });

  it("does not auto-create admin@mantra.com when AUTO_BOOTSTRAP_ADMIN is unset or false", async () => {
    delete process.env.AUTO_BOOTSTRAP_ADMIN;
    process.env.ADMIN_BYPASS_KEY = "SomePass123!";
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await ensureSuperadminBootstrapped();

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
