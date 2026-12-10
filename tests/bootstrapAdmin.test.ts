import { afterEach, describe, expect, it, vi } from 'vitest';
import { ensureSqliteSchemaReady } from '../server/db/index.js';
import { ensureSuperadminBootstrapped } from '../server/lib/bootstrapAdmin.js';

describe('ensureSuperadminBootstrapped', () => {
  const originalAuto = process.env.AUTO_BOOTSTRAP_ADMIN;
  const originalBypass = process.env.ADMIN_BYPASS_KEY;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalAuto === undefined) delete process.env.AUTO_BOOTSTRAP_ADMIN;
    else process.env.AUTO_BOOTSTRAP_ADMIN = originalAuto;
    if (originalBypass === undefined) delete process.env.ADMIN_BYPASS_KEY;
    else process.env.ADMIN_BYPASS_KEY = originalBypass;
  });

  it('does not perform network fetches or create accounts when AUTO_BOOTSTRAP_ADMIN is unset', async () => {
    ensureSqliteSchemaReady();
    delete process.env.AUTO_BOOTSTRAP_ADMIN;
    process.env.ADMIN_BYPASS_KEY = 'SomePass123!';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await ensureSuperadminBootstrapped();

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
