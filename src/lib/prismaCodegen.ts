/**
 * Deterministic ORM entity normalization and naming helpers (Drizzle default + Prisma opt-in).
 */
import { buildProjectIR, emitPrismaSchema } from './projectIR.js';

export interface BlueprintFieldInput {
  name?: string;
  type?: string;
  kind?: string;
  optional?: boolean;
  isRequired?: boolean;
  relation?: string | boolean;
  description?: string;
  validationRules?: string;
}

export interface BlueprintEntityInput {
  name: string;
  description?: string;
  fields: BlueprintFieldInput[];
}

export interface BlueprintMetaInput {
  projectName?: string;
  oneLiner?: string;
  isMultiTenant?: boolean;
  isAgent?: boolean;
  tenancy?: 'workspace' | 'user';
  techStack?: Record<string, string | undefined>;
  entities?: Array<string | Partial<BlueprintEntityInput>>;
  coreFeatures?: string[];
  externalIntegrations?: string[];
  keyFlows?: string[];
  pricingModel?: string;
  handoverAnswers?: Record<string, string>;
  projectIR?: ReturnType<typeof buildProjectIR>;
  tags?: Record<string, string[] | undefined>;
}

export function toPascal(name?: string): string {
  return (
    String(name || 'Item')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('') || 'Item'
  );
}

export function toCamel(name?: string): string {
  const p = toPascal(name);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

export function toSnake(name?: string): string {
  return (
    String(name || 'item')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .toLowerCase()
      .replace(/^_+|_+$/g, '') || 'item'
  );
}

export function normalizeEntities(meta?: BlueprintMetaInput | null): BlueprintEntityInput[] {
  const raw = meta?.entities || [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        name: 'User',
        fields: [
          { name: 'email', type: 'string' },
          { name: 'name', type: 'string', optional: true },
        ],
      },
    ];
  }
  return raw.map((e) => {
    if (typeof e === 'string') {
      return { name: e, fields: [{ name: 'name', type: 'string' }] };
    }
    return {
      name: e.name || 'Entity',
      description: e.description,
      fields:
        Array.isArray(e.fields) && e.fields.length > 0
          ? e.fields
          : [{ name: 'name', type: 'string' }],
    };
  });
}

export function getPrimaryEntity(meta?: BlueprintMetaInput | null): BlueprintEntityInput {
  const entities = normalizeEntities(meta);
  const nonUser = entities.find((e) => !/^user$/i.test(e.name));
  return nonUser || entities[0];
}

export function buildPrismaFromEntities(
  meta?: BlueprintMetaInput | null,
  tags: Record<string, string[] | undefined> = {}
): string {
  const ir = meta?.projectIR || buildProjectIR(meta || {}, tags);
  return emitPrismaSchema(ir);
}

function drizzleCol(field: BlueprintFieldInput, isSqlite: boolean): { expr: string; imp: string } {
  const t = String(field.type || field.kind || 'string').toLowerCase();
  const col = toSnake(field.name || 'name');
  if (field.relation) return { expr: `text('${col}')`, imp: 'text' };
  if (t.includes('bool')) {
    return {
      expr: isSqlite ? `integer('${col}', { mode: 'boolean' })` : `boolean('${col}')`,
      imp: isSqlite ? 'integer' : 'boolean',
    };
  }
  if (t.includes('int') || t.includes('number')) {
    return { expr: `integer('${col}')`, imp: 'integer' };
  }
  if (t.includes('float') || t.includes('decimal')) {
    return {
      expr: isSqlite ? `real('${col}')` : `numeric('${col}')`,
      imp: isSqlite ? 'real' : 'numeric',
    };
  }
  if (t.includes('date')) {
    return {
      expr: isSqlite ? `integer('${col}', { mode: 'timestamp_ms' })` : `timestamp('${col}')`,
      imp: isSqlite ? 'integer' : 'timestamp',
    };
  }
  if (t.includes('json')) {
    return {
      expr: isSqlite ? `text('${col}', { mode: 'json' })` : `jsonb('${col}')`,
      imp: isSqlite ? 'text' : 'jsonb',
    };
  }
  return { expr: `text('${col}')`, imp: 'text' };
}

export function buildDrizzleFromEntities(
  meta?: BlueprintMetaInput | null,
  tags: Record<string, string[] | undefined> = {}
): string {
  const dbTag = tags?.database?.join(' ') || meta?.techStack?.database || 'SQLite';
  const isSqlite = /sqlite|turso|d1/i.test(dbTag) || !/postgres/i.test(dbTag);
  const entities = normalizeEntities(meta);
  const core = isSqlite ? 'sqlite-core' : 'pg-core';
  const tableFn = isSqlite ? 'sqliteTable' : 'pgTable';
  const imps = new Set<string>([tableFn, 'text']);

  const tables = entities.map((entity) => {
    const tableName = toSnake(entity.name);
    const varName = toCamel(entity.name);
    const cols: string[] = [`  id: text('id').primaryKey()`];
    const seen = new Set<string>(['id']);
    for (const field of entity.fields) {
      const fname = toCamel(field.name || 'name');
      if (seen.has(fname)) continue;
      seen.add(fname);
      const { expr, imp } = drizzleCol(field, isSqlite);
      imps.add(imp);
      const required = field.optional === false || field.isRequired === true;
      const boolDefault = String(field.type || '')
        .toLowerCase()
        .includes('bool')
        ? '.default(false)'
        : '';
      cols.push(`  ${fname}: ${expr}${required ? '.notNull()' : ''}${boolDefault}`);
    }
    if (!seen.has('createdAt')) {
      cols.push(
        isSqlite
          ? `  createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
          : `  createdAt: timestamp('created_at').defaultNow()`
      );
      imps.add(isSqlite ? 'integer' : 'timestamp');
    }
    if (!seen.has('updatedAt')) {
      cols.push(
        isSqlite
          ? `  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
          : `  updatedAt: timestamp('updated_at').defaultNow()`
      );
      imps.add(isSqlite ? 'integer' : 'timestamp');
    }
    const isTenant = /workspace|tenant|org/i.test(entity.name) || meta?.isMultiTenant;
    let indexArg = '';
    if (isTenant && !seen.has('workspaceId') && !/^workspace$/i.test(entity.name)) {
      cols.push(`  workspaceId: text('workspace_id').notNull()`);
      imps.add('index');
      indexArg = `, (t) => [index('${tableName}_workspace_id_idx').on(t.workspaceId)]`;
    }
    return `export const ${varName} = ${tableFn}('${tableName}', {\n${cols.join(',\n')}\n}${indexArg});`;
  });

  const sqlImport = isSqlite ? `\nimport { sql } from 'drizzle-orm';` : '';
  const importLine = `import { ${[...imps].sort().join(', ')} } from 'drizzle-orm/${core}';`;
  return `${importLine}${sqlImport}

// Auto-generated from blueprint entities — extend via .agent/data/schema.md

${tables.join('\n\n')}
`;
}
