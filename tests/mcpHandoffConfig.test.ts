import { describe, it, expect } from 'vitest';
import { MCP_HARNESSES, buildAgentHandoffConfig } from '../src/lib/mcpHandoffConfig.js';

describe('MCP Agent Handoff Configs', () => {
  it('generates real Streamable HTTP /mcp configs with Bearer auth for every harness', () => {
    for (const harness of MCP_HARNESSES) {
      const cfg = buildAgentHandoffConfig(harness.id, {
        baseUrl: 'https://forge.example.com/',
        mcpToken: 'tok_abc123',
      });

      expect(cfg.streamableUrl).toBe('https://forge.example.com/mcp');
      expect(cfg.snippet).toContain('https://forge.example.com/mcp');
      expect(cfg.snippet).toContain('Bearer tok_abc123');
      expect(cfg.snippet).not.toContain('npx mantra link');

      if (cfg.language === 'json') {
        const parsed = JSON.parse(cfg.snippet);
        expect(parsed).toBeTruthy();
      }
    }
  });
});
