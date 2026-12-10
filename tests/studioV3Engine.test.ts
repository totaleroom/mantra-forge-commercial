import { describe, expect, it } from 'vitest';
import {
  DEMO_SCENARIOS,
  STACK_OPTIONS,
  applyDemoPatch,
  buildMcpConfigJson,
  generateDemoProject,
  pickSynergisticStack,
  scoreContextPack,
} from '../src/lib/studioV3Engine.js';

describe('Studio V3 Pure Logic Engine', () => {
  it('provides 3 distinct demo scenarios with complete entities and endpoints', () => {
    expect(DEMO_SCENARIOS.length).toBeGreaterThanOrEqual(3);
    for (const s of DEMO_SCENARIOS) {
      expect(s.id).toBeTruthy();
      expect(s.entities.length).toBeGreaterThanOrEqual(3);
      expect(s.endpoints.length).toBeGreaterThanOrEqual(3);
      expect(s.socraticQuestions.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('picks 2026 Golden Stack defaults matching product intent keywords', () => {
    const shopStack = pickSynergisticStack('Toko online e-commerce dengan keranjang dan checkout');
    expect(shopStack.frontend).toContain('Astro');
    expect(shopStack.database).toContain('Drizzle');

    const aiStack = pickSynergisticStack('AI knowledge copilot RAG untuk dokumen internal');
    expect(aiStack.backend).toContain('Hono');
    expect(aiStack.database).toContain('Drizzle');

    const crmStack = pickSynergisticStack('Sistem CRM manajemen pipeline sales B2B');
    expect(crmStack.frontend).toContain('TanStack Start');
    expect(crmStack.auth).toContain('Better-Auth');
    expect(STACK_OPTIONS.frontend).toContain(crmStack.frontend);
  });

  it('generates a complete validated demo project with score 100, Drizzle schema, and cross-builder pack', () => {
    const project = generateDemoProject({ scenarioId: 'saas-crm' });
    expect(project.isDemo).toBe(true);
    expect(project.projectName).toBe('KarsaFlow CRM');
    expect(project.files.length).toBeGreaterThanOrEqual(15);
    expect(project.validation.score).toBe(100);
    expect(project.floorplan.nodes.length).toBe(4);
    expect(project.mockupHtml).toContain('<!doctype html>');
    expect(project.mockupHtml).toContain('KarsaFlow CRM');

    const paths = project.files.map((f) => f.path);
    expect(paths).toContain('SPEC.md');
    expect(paths).toContain('DESIGN.md');
    expect(paths).toContain('HANDOFF.md');
    expect(paths).toContain('server/db/schema.ts');
    expect(paths).toContain('preview/index.html');
  });

  it('escapes HTML safely in generated mockup HTML', () => {
    const project = generateDemoProject({
      scenarioId: 'ai-copilot',
      projectName: '<script>alert(1)</script> SafeApp',
    });
    expect(project.mockupHtml).not.toContain('<script>alert(1)</script>');
    expect(project.mockupHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('penalizes context pack score when placeholders or missing files exist', () => {
    const project = generateDemoProject({ scenarioId: 'ecommerce-store' });
    const degraded = project.files.map((f) =>
      f.path === 'PRD.md' ? { ...f, content: 'Short [TODO]' } : f
    );
    const result = scoreContextPack(degraded, project.stack, project.contract.entities);
    expect(result.score).toBeLessThan(100);
    expect(result.passedCount).toBeLessThan(result.totalCount);
  });

  it('applies deterministic demo patches cleanly to target file', () => {
    const project = generateDemoProject({ scenarioId: 'saas-crm' });
    const patched = applyDemoPatch(
      project.files,
      'Tambahkan filter status arsip pada deal',
      'PRD.md'
    );
    const prd = patched.updatedFiles.find((f) => f.path === 'PRD.md');
    expect(prd?.content).toContain('Tambahkan filter status arsip pada deal');
    expect(patched.targetPath).toBe('PRD.md');
  });

  it('builds valid MCP JSON config pointing to /mcp', () => {
    const raw = buildMcpConfigJson('KarsaFlow CRM', 'https://forge.example.com/');
    const parsed = JSON.parse(raw);
    expect(parsed.mcpServers['mantra-forge'].url).toBe('https://forge.example.com/mcp');
    expect(parsed.mcpServers['mantra-forge'].project).toBe('karsaflow-crm');
  });

  it('analyzes complex Project Management + Gantt + Mobile prompt cleanly with Drizzle schema', () => {
    const complexPrompt = `# BUILD A PREMIUM PROJECT MANAGEMENT & TRACKING APPLICATION

## 1. ROLE & MISSION
Combine Asana, Monday.com, Microsoft Project Gantt scheduling, Notion Calendar, and Meta Astryx visual language.
Support Android, iOS Live Activities, Dynamic Island, tablet, and desktop.

## 2. CORE FUNCTIONALITIES
- Hierarchical Project -> Phase -> Activity -> Subtask
- Predecessor & Dependency Engine (FS, SS, FF, SF) with critical path and circular dependency guard
- Interactive Gantt Chart with baseline vs actual
- Microsoft Project .mpp, .xml, .xlsx, .csv import preview
- Time Tracking with countdown and single active timer

## 3. VISUAL DESIGN DIRECTION
White theme, monochrome palette, halftone accents, ASCII motion, anti-AI-slop standard.

## 4. DEVELOPMENT PLAN
Phase 1 to Phase 6 delivery roadmap.`;

    const stack = pickSynergisticStack(complexPrompt);
    expect(stack.frontend).toBe('React Native (Expo) + Web');
    expect(stack.database).toContain('Drizzle');

    const project = generateDemoProject({
      scenarioId: 'saas-crm',
      projectName: 'KarsaFlow CRM',
      idea: complexPrompt,
    });

    expect(project.projectName).toBe('Project Management & Tracking');
    expect(project.detectedDomain).toBe('project-management');
    expect(project.validation.score).toBe(100);

    const entityNames = project.contract.entities.map((e) => e.name);
    expect(entityNames).toContain('TaskDependency');
    expect(entityNames).toContain('TimeEntry');
    expect(entityNames).toContain('ImportJob');
    expect(entityNames).not.toContain('Deal');

    const filePaths = project.files.map((f) => f.path);
    expect(filePaths).toContain('DESIGN.md');
    expect(filePaths).toContain('HANDOFF.md');
    expect(filePaths).toContain('server/db/schema.ts');
    expect(filePaths).toContain('BUILD_ORDER.md');

    expect(project.mockupHtml).toContain('Gantt &amp; Critical Path');
    expect(project.mockupHtml).toContain('timer-readout');
    expect(project.mockupHtml).not.toContain('KarsaFlow CRM');
  });
});
