import { describe, expect, it } from 'vitest';
import { ArchitectureGraph } from '../src/components/studio/ArchitectureGraph.js';
import { SandboxFrame } from '../src/components/studio/SandboxFrame.js';
import { StageBrief } from '../src/components/studio/StageBrief.js';
import { StudioHeader } from '../src/components/studio/StudioHeader.js';
import {
  DEMO_SCENARIOS,
  generateDemoProject,
  scoreContextPack,
} from '../src/lib/studioV3Engine.js';

describe('Studio V3 Unified Architecture & Contracts', () => {
  it('ships complete deterministic demo scenarios with floorplan, PRD, and context files', () => {
    expect(DEMO_SCENARIOS.length).toBeGreaterThanOrEqual(3);
    for (const scenario of DEMO_SCENARIOS) {
      const project = generateDemoProject({ scenarioId: scenario.id });
      expect(project.floorplan.nodes.length).toBeGreaterThan(0);
      expect(project.floorplan.edges.length).toBeGreaterThan(0);

      const nodeIds = new Set(project.floorplan.nodes.map((n: { id: string }) => n.id));
      for (const edge of project.floorplan.edges) {
        expect(nodeIds.has(edge.source)).toBe(true);
        expect(nodeIds.has(edge.target)).toBe(true);
      }

      expect(project.contract.entities.length).toBeGreaterThan(0);
      expect(project.contract.endpoints.length).toBeGreaterThan(0);
      expect(project.files.length).toBeGreaterThanOrEqual(6);

      const score = scoreContextPack(project.files, project.stack, project.contract.entities);
      expect(score.score).toBeGreaterThanOrEqual(80);
    }
  });
});

describe('Studio V3 Pure TypeScript Component Suite Exports', () => {
  it('exports core Studio UI components cleanly', () => {
    expect(typeof StudioHeader).toBe('function');
    expect(typeof StageBrief).toBe('function');
    expect(typeof ArchitectureGraph).toBe('function');
    expect(typeof SandboxFrame).toBe('function');
  });
});
