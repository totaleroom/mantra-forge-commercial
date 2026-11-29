import { describe, it, expect } from 'vitest';
import { isSafeUrl } from '../server/lib/urlGuard.ts';

describe('isSafeUrl', () => {
  it('allows public https URLs', () => {
    expect(isSafeUrl('https://example.com/hook')).toBe(true);
    expect(isSafeUrl('https://api.mayar.id/webhook')).toBe(true);
  });

  it('blocks localhost and private IPs', () => {
    expect(isSafeUrl('http://localhost:3000/hook')).toBe(false);
    expect(isSafeUrl('http://127.0.0.1/hook')).toBe(false);
    expect(isSafeUrl('http://192.168.1.1/hook')).toBe(false);
    expect(isSafeUrl('http://10.0.0.5/hook')).toBe(false);
    expect(isSafeUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
  });

  it('blocks non-http schemes', () => {
    expect(isSafeUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeUrl('ftp://example.com')).toBe(false);
  });
});
