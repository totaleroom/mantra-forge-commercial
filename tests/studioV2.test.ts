import { describe, it, expect } from 'vitest';
import {
  DEMO_SCENARIOS,
  generateDemoProject,
  scoreContextPack,
} from '../src/lib/studioV3Engine.js';

import StudioV3Shell from '../src/components/studio-v3/StudioV3Shell.jsx';
import StudioV3Header from '../src/components/studio-v3/StudioV3Header.jsx';
import ArchitectureGraphView from '../src/components/studio/ArchitectureGraphView.jsx';
import SandboxFrame from '../src/components/studio/SandboxFrame.jsx';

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
      expect(project.files.length).toBeGreaterThanOrEqual(5);

      const score = scoreContextPack(project.files, project.stack, project.contract.entities);
      expect(score.score).toBeGreaterThanOrEqual(80);
    }
  });
});

describe('Studio V3 Component Suite Exports', () => {
  it('exports all required Studio V3 & reusable visualization components', () => {
    expect(StudioV3Shell).toBeDefined();
    expect(typeof StudioV3Shell).toBe('function');

    expect(StudioV3Header).toBeDefined();
    expect(typeof StudioV3Header).toBe('function');

    expect(ArchitectureGraphView).toBeDefined();
    expect(typeof ArchitectureGraphView).toBe('function');

    expect(SandboxFrame).toBeDefined();
    expect(typeof SandboxFrame).toBe('function');
  });
});
