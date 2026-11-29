import { describe, it, expect } from 'vitest';
import path from 'path';
import { resolveHealthReportPath } from '../server/lib/mcpPathJail.ts';

describe('MCP health-report path jail', () => {
  it('resolves a normal project path', () => {
    const r = resolveHealthReportPath('/tmp/my-project');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.filePath).toContain(`${path.sep}.agent${path.sep}health-report.json`);
    }
  });

  it('rejects empty path', () => {
    expect(resolveHealthReportPath('').ok).toBe(false);
  });
});
