import { describe, it, expect } from 'vitest';
import { SCHEMA_EXPERT_SYS, SECURITY_EXPERT_SYS, buildFilePrompt } from '../src/lib/forgeEngine.js';
import { buildProjectIR, emitPrismaSchema, emitSchemaMarkdown } from '../src/lib/projectIR.js';
import { emitOpenApiSpec } from '../src/lib/openapiCodegen.js';
import { checkIRConsistency } from '../src/lib/irConsistency.js';
import { validateEntityContract } from '../src/lib/contractValidator.js';
import { validatePack } from '../src/lib/validator.js';
import { parseAyuBlueprintJson, validateAyuBlueprint } from '../src/lib/ideaMerge.js';
import { TAG_GROUPS } from '../src/data/configConstants.js';

describe('Phase 3 Core Context Engine & Validators', () => {
  const sampleMeta = {
    projectName: 'TaskPulse',
    oneLiner: 'Team project and invoice tracker',
    isMultiTenant: true,
    tenancy: 'workspace' as const,
    techStack: {
      framework: 'React + Vite',
      database: 'SQLite',
      auth: 'Better Auth',
      apiProto: 'REST',
    },
    entities: [
      {
        name: 'Workspace',
        description: 'Tenant organization',
        fields: [{ name: 'name', type: 'string', isRequired: true }],
      },
      {
        name: 'Project',
        description: 'Tracked project',
        fields: [
          { name: 'title', type: 'string', isRequired: true },
          { name: 'workspaceId', type: 'string', isRequired: true, relation: 'Workspace' },
        ],
      },
      {
        name: 'Task',
        description: 'Work item',
        fields: [
          { name: 'title', type: 'string', isRequired: true },
          { name: 'projectId', type: 'string', isRequired: true, relation: 'Project' },
          { name: 'reviewerId', type: 'string', optional: true, relation: 'Project' },
        ],
      },
      {
        name: 'Category',
        description: 'Task category',
        fields: [{ name: 'label', type: 'string', isRequired: true }],
      },
    ],
    coreFeatures: ['Project tracking', 'Task assignment'],
    keyFlows: ['Create project', 'Assign task'],
  };

  it('hardens forgeEngine prompts without leaked bypasses or [object Object]', () => {
    expect(SECURITY_EXPERT_SYS).not.toContain('admin@mantra.com');
    expect(SECURITY_EXPERT_SYS).toContain('RBAC');
    expect(SCHEMA_EXPERT_SYS).toContain('Drizzle ORM');

    const glossaryPrompt = buildFilePrompt('domain_glossary', sampleMeta, 'Track tasks', {}, null);
    const harnessPrompt = buildFilePrompt('harness_ts', sampleMeta, 'Track tasks', {}, null);
    const schemaPrompt = buildFilePrompt(
      'schema_md',
      { ...sampleMeta, tenancy: 'user', isMultiTenant: false },
      'Track tasks',
      {},
      null
    );
    const cicdPrompt = buildFilePrompt('infra_cicd', sampleMeta, 'Track tasks', {}, null);
    const adrPrompt = buildFilePrompt('adr_001', sampleMeta, 'Track tasks', {}, null);
    const pkgPrompt = buildFilePrompt('package_json', sampleMeta, 'Track tasks', {}, null);

    expect(glossaryPrompt).not.toContain('[object Object]');
    expect(glossaryPrompt).toContain('Workspace, Project, Task, Category');
    expect(harnessPrompt).not.toContain('[object Object]');
    expect(harnessPrompt).toContain('PROJECT: TaskPulse');
    expect(schemaPrompt).toContain('userId foreign key');
    expect(cicdPrompt).toContain('PROJECT: TaskPulse');
    expect(adrPrompt).toContain('PROJECT: TaskPulse');
    expect(pkgPrompt).toContain('PROJECT: TaskPulse');
  });

  it('resolves Prisma @relation edges and disambiguates multiple FKs in Project IR', () => {
    const ir = buildProjectIR(sampleMeta, { database: ['SQLite'] });
    const prisma = emitPrismaSchema(ir);
    const schemaMd = emitSchemaMarkdown(ir);

    expect(prisma).toContain('@relation(');
    expect(prisma).toContain('fields: [workspaceId], references: [id]');
    expect(prisma).toContain('Task_projectId_to_Project');
    expect(prisma).toContain('Task_reviewerId_to_Project');
    expect(schemaMd).toContain('### Relations');
    expect(ir.endpoints.some((e) => e.basePath === '/api/categories')).toBe(true);

    const irConsistency = checkIRConsistency(
      { prisma_schema: prisma },
      { ...sampleMeta, projectIR: ir },
      { database: ['SQLite'] }
    );
    expect(irConsistency.valid).toBe(true);
  });

  it('generates deterministic OpenAPI 3.1.0 YAML aligned to IR entities and tenancy', () => {
    const ir = buildProjectIR(sampleMeta, { database: ['PostgreSQL'] });
    const yaml = emitOpenApiSpec(ir);

    expect(yaml).toContain('openapi: "3.1.0"');
    expect(yaml).toContain('/tasks:');
    expect(yaml).toContain('/categories:');
    expect(yaml).toContain('CreateTaskInput:');
    expect(yaml).toContain('bearerAuth:');
    expect(yaml).toContain('x-workspace-id');
  });

  it('validates Schema <-> API <-> UI contracts strictly with singular/plural matching', () => {
    const ir = buildProjectIR(sampleMeta, { database: ['SQLite'] });
    const prisma = emitPrismaSchema(ir);
    const openapi = emitOpenApiSpec(ir);

    const passing = validateEntityContract(
      {
        prisma_schema: prisma,
        openapi_yaml: openapi,
        src_resource_list: 'fetch("/api/tasks"); export function TaskList() {}',
      },
      sampleMeta
    );
    expect(passing.valid).toBe(true);
    expect(passing.mismatches).toEqual([]);

    const orphanUi = validateEntityContract(
      {
        prisma_schema: prisma,
        openapi_yaml: openapi,
        src_resource_list: 'fetch("/api/ghosts"); export function GhostList() {}',
      },
      sampleMeta
    );
    expect(orphanUi.valid).toBe(false);
    expect(orphanUi.detail).toContain('ghost');

    const packValidation = validatePack(
      {
        prisma_schema: prisma,
        openapi_yaml: openapi,
        src_resource_list:
          'fetch("/api/ghosts"); export function GhostList() {} // padded length over two hundred characters so min length passes without triggering a second failure and only contract check fails.',
      },
      sampleMeta
    );
    expect(packValidation.openapi_yaml.status).toBe('fail');
  });

  it('parses and validates Ayu Architect blueprint JSON across multiple fenced blocks', () => {
    const rawReply = `
Berikut analisis arsitektur.

\`\`\`json
{"question":"Pilih database","options":[{"id":"opt_1","label":"SQLite","description":"Cepat"}]}
\`\`\`

\`\`\`json
{
  "blueprint": "## Master Blueprint\\nSistem manajemen tugas multi-tenant dengan Workspace, Project, dan Task.",
  "entities": ["Workspace", "Project", "Task"],
  "recommendedTags": {
    "database": ["SQLite"],
    "backend": ["Hono"]
  }
}
\`\`\`
`;
    const parsed = parseAyuBlueprintJson(rawReply);
    expect(parsed).not.toBeNull();
    expect(parsed?.entities).toEqual(['Workspace', 'Project', 'Task']);

    const check = validateAyuBlueprint(rawReply, TAG_GROUPS);
    expect(check.valid).toBe(true);
    expect(check.matchedTagCount).toBe(2);

    const invalidCheck = validateAyuBlueprint(
      { blueprintText: 'short', entities: [], recommendedTags: {} },
      TAG_GROUPS
    );
    expect(invalidCheck.valid).toBe(false);
    expect(invalidCheck.errors.length).toBe(2);
  });
});
