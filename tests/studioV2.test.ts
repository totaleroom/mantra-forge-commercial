import { describe, it, expect } from 'vitest';
import {
  STUDIO_MODELS,
  SLASH_COMMANDS,
  INTENT_TAGS,
  REFERENCE_SHELF_ITEMS,
  PIPELINE_STEPS,
  INITIAL_DEMO_BLUEPRINT,
} from '../src/data/studioV2Constants.js';

import StudioV2Layout from '../src/components/studio/StudioV2Layout.jsx';
import AgentTreeStatus from '../src/components/studio/AgentTreeStatus.jsx';
import ArchitectureGraphView from '../src/components/studio/ArchitectureGraphView.jsx';
import SandboxFrame from '../src/components/studio/SandboxFrame.jsx';
import ReferenceShelf from '../src/components/studio/ReferenceShelf.jsx';

describe('Studio V2 Constants & Data Contracts', () => {
  it('defines valid inference models with providers and badges', () => {
    expect(STUDIO_MODELS.length).toBeGreaterThanOrEqual(3);
    for (const model of STUDIO_MODELS) {
      expect(model.id).toBeDefined();
      expect(model.name).toBeDefined();
      expect(model.provider).toBeDefined();
      expect(model.badge).toBeDefined();
    }
  });

  it('defines slash commands with executable tokens', () => {
    expect(SLASH_COMMANDS.length).toBeGreaterThanOrEqual(4);
    const scaffoldCmd = SLASH_COMMANDS.find((c) => c.command === '/scaffold');
    expect(scaffoldCmd).toBeDefined();
    expect(scaffoldCmd?.token).toContain('--scaffold');
  });

  it('defines reference shelf items with parameterized prompt tokens', () => {
    expect(REFERENCE_SHELF_ITEMS.length).toBeGreaterThanOrEqual(4);
    const bentoItem = REFERENCE_SHELF_ITEMS.find((i) => i.id === 'bento-grid');
    expect(bentoItem).toBeDefined();
    expect(bentoItem?.token).toContain('bento');
  });

  it('defines multi-step pipeline sequence in logical order', () => {
    const keys = PIPELINE_STEPS.map((s) => s.key);
    expect(keys).toEqual(['planning', 'scaffolding', 'verifying', 'running']);
  });

  it('maintains valid Floorplan and Contract schemas in demo blueprint', () => {
    const { floorplan, contract } = INITIAL_DEMO_BLUEPRINT;
    expect(floorplan.nodes.length).toBeGreaterThan(0);
    expect(floorplan.edges.length).toBeGreaterThan(0);

    // Nodes must have required properties
    for (const node of floorplan.nodes) {
      expect(node.id).toBeDefined();
      expect(node.type).toBeDefined();
      expect(node.label).toBeDefined();
      expect(node.tech).toBeDefined();
    }

    // Edges must reference existing nodes
    const nodeIds = new Set(floorplan.nodes.map((n) => n.id));
    for (const edge of floorplan.edges) {
      expect(nodeIds.has(edge.source)).toBe(true);
      expect(nodeIds.has(edge.target)).toBe(true);
      expect(edge.type).toBeDefined();
    }

    // Contract must contain entities & endpoints
    expect(contract.entities.length).toBeGreaterThan(0);
    expect(contract.endpoints.length).toBeGreaterThan(0);
  });
});

describe('Studio V2 Component Suite Exports', () => {
  it('exports all 5 required studio components', () => {
    expect(StudioV2Layout).toBeDefined();
    expect(typeof StudioV2Layout).toBe('function');

    expect(AgentTreeStatus).toBeDefined();
    expect(typeof AgentTreeStatus).toBe('function');

    expect(ArchitectureGraphView).toBeDefined();
    expect(typeof ArchitectureGraphView).toBe('function');

    expect(SandboxFrame).toBeDefined();
    expect(typeof SandboxFrame).toBe('function');

    expect(ReferenceShelf).toBeDefined();
    expect(typeof ReferenceShelf).toBe('function');
  });
});
