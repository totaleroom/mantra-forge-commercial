import { describe, it, expect } from 'vitest';
import { verifyHandoverContext } from '../src/lib/handoverVerifier.js';

describe('handoverVerifier', () => {
  it('returns zero score for empty handover doc', () => {
    const result = verifyHandoverContext({ handoverDoc: '' });
    expect(result.score).toBe(0);
    expect(result.missingItems.length).toBeGreaterThan(0);
  });

  it('verifies system names found in code snapshot', () => {
    const handoverDoc = `# Handover

## Systems owned
- billing-api
- user-auth

## Work in progress
- Finish webhook dedup

## Runbooks
- deploy: npm run build && pm2 restart api

## Tribal knowledge
- Always run migrations before deploy
`;

    const result = verifyHandoverContext({
      handoverDoc,
      codeSnapshot: {
        'server/routes/billing.ts': 'export const billingRouter = {}',
        'server/routes/auth.ts': 'export const authRouter = {}',
      },
      packFiles: { prd: 'workspace user invoice tenant' },
    });

    expect(result.percentComplete).toBeGreaterThan(0);
    expect(result.verifiedItems.some((v) => v.includes('billing'))).toBe(true);
    expect(result.verifiedItems.some((v) => v.includes('in-progress'))).toBe(true);
  });

  it('flags missing systems not present in code or docs', () => {
    const handoverDoc = `## Systems owned
- mystery-legacy-cron
`;
    const result = verifyHandoverContext({
      handoverDoc,
      codeSnapshot: {},
      packFiles: {},
    });
    expect(result.missingItems.some((m) => m.includes('mystery-legacy-cron'))).toBe(true);
  });

  it('verifies agent_handoff markdown structure and frontmatter metadata', async () => {
    const { buildDeterministicScaffold } = await import('../src/lib/scaffoldEngine.js');
    const handoff = buildDeterministicScaffold('agent_handoff', {
      projectName: 'TestSaaS',
      entities: ['Invoice', 'Customer'],
    }, {}, 'Build invoicing tool');

    expect(handoff).toContain('handoff_version: "2.0"');
    expect(handoff).toContain('Multi-Agent Execution Roles & Contracts');
    expect(handoff).toContain('Continuous Session Checkpointing');
    expect(handoff).toContain('Invoice');
  });
});
