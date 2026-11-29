#!/usr/bin/env npx tsx
/**
 * Agent harness — session orchestration for MindGraph
 * Run: npm run agent:run
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const AGENT_DIR = join(process.cwd(), '.agent');
const MAX_CONTEXT_CHARS = 100_000;

function loadIndex(): string {
  const p = join(AGENT_DIR, 'INDEX.md');
  return existsSync(p) ? readFileSync(p, 'utf-8') : '';
}

function loadBuildPhase(n: string): string {
  const p = join(AGENT_DIR, 'build-order', n);
  return existsSync(p) ? readFileSync(p, 'utf-8') : '';
}

function prioritizeContext(): string {
  const parts = [
    loadIndex(),
    loadBuildPhase('00-bootstrap.md'),
    loadBuildPhase('01-database.md'),
  ].filter(Boolean);
  let merged = parts.join('\n\n---\n\n');
  if (merged.length > MAX_CONTEXT_CHARS) {
    merged = merged.slice(0, MAX_CONTEXT_CHARS) + '\n\n[context truncated]';
  }
  return merged;
}

function compactLog(text: string): string {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length <= 40) return lines.join('\n');
  return [...lines.slice(0, 15), '... [truncated] ...', ...lines.slice(-15)].join('\n');
}

export interface HarnessState {
  project: string;
  entities: string[];
  context: string;
}

export function bootHarness(): HarnessState {
  return {
    project: "MindGraph",
    entities: ["User","Note","Concept","ConceptLink","Embedding","RecallSession"],
    context: prioritizeContext(),
  };
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  const state = bootHarness();
  console.log('🚀 Harness ready for:', state.project);
  console.log('Entities:', state.entities.join(', ') || '(none)');
  console.log('Context size:', state.context.length, 'chars');
  console.log('\nPaste the context block into your IDE agent or wire this module into your MCP server.');
}
