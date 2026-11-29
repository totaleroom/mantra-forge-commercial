import { describe, it, expect } from 'vitest';
import { isFileAllowedForTier, FREE_FILE_KEYS } from '../src/lib/tierFileGate.js';

describe('tierFileGate', () => {
  it('allows admin all files', () => {
    expect(isFileAllowedForTier('schema_ts', 'admin')).toBe(true);
    expect(isFileAllowedForTier('anything', 'admin')).toBe(true);
  });

  it('restricts free tier to FREE_FILE_KEYS', () => {
    for (const key of FREE_FILE_KEYS) {
      expect(isFileAllowedForTier(key, 'free')).toBe(true);
    }
    expect(isFileAllowedForTier('schema_ts', 'free')).toBe(false);
    expect(isFileAllowedForTier('cursorrules', 'free')).toBe(false);
  });

  it('allows team more than free', () => {
    expect(isFileAllowedForTier('prd', 'team')).toBe(true);
    expect(isFileAllowedForTier('schema_md', 'team')).toBe(true);
  });

  it('treats legacy pro like a paid tier', () => {
    expect(isFileAllowedForTier('prd', 'pro')).toBe(true);
  });
});
