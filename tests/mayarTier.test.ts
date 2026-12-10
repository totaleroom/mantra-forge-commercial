import { describe, expect, it } from 'vitest';
import { deriveTierFromMayarPayload } from '../server/lib/mayar.js';

describe('deriveTierFromMayarPayload', () => {
  it('returns null without product mapping', () => {
    expect(deriveTierFromMayarPayload({})).toBeNull();
  });

  it('maps product name containing team', () => {
    expect(
      deriveTierFromMayarPayload({
        productName: 'Mantra Forge Team Monthly',
      })
    ).toBe('team');
  });

  it('maps extraData.tier', () => {
    expect(deriveTierFromMayarPayload({ extraData: { tier: 'team' } })).toBe('team');
  });
});
