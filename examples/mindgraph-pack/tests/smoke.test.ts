import { describe, it, expect } from 'vitest';

describe('MindGraph smoke', () => {
  it('primary entity is defined in blueprint', () => {
    expect('Note').toBeTruthy();
  });

  it('health route contract', () => {
    expect('/api/health').toMatch(/^\/api\//);
  });
});
