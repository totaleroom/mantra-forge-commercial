import { describe, it, expect } from 'vitest';
import { resolveOutboundBase, isSafeUrl } from '../server/lib/urlGuard.ts';

describe('resolveOutboundBase', () => {
  it('accepts public https URLs', () => {
    const r = resolveOutboundBase('https://api.openai.com/v1');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.base).toBe('https://api.openai.com/v1');
  });

  it('prepends http when scheme omitted', () => {
    const r = resolveOutboundBase('api.example.com');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.base).toBe('http://api.example.com');
  });

  it('rejects localhost', () => {
    expect(resolveOutboundBase('http://localhost:3000').ok).toBe(false);
    expect(isSafeUrl('http://127.0.0.1/')).toBe(false);
    expect(isSafeUrl('http://169.254.169.254/')).toBe(false);
  });
});
