import { describe, expect, it } from 'vitest';
import { getFreePreviewStack, resolveStack } from '../src/lib/stackResolver.js';

describe('stackResolver', () => {
  it('returns a stack object for app mode', () => {
    const stack = resolveStack(
      'app',
      { frontend: ['TanStack Start'], database: ['SQLite (Drizzle)'] },
      'todo app'
    );
    expect(stack).toBeTruthy();
    expect(typeof stack).toBe('object');
  });

  it('getFreePreviewStack returns a usable preview', () => {
    const preview = getFreePreviewStack('saas dashboard');
    expect(preview).toBeTruthy();
  });
});
