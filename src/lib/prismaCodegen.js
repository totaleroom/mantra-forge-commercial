/**
 * Deterministic Prisma schema from Phase 1 blueprint entities.
 */
import { buildProjectIR, emitPrismaSchema } from './projectIR.js';

function toPascal(name) {
  return String(name || 'Item')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('') || 'Item';
}

function toCamel(name) {
  const p = toPascal(name);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

function toSnake(name) {
  return String(name || 'item')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/^_+|_+$/g, '') || 'item';
}

function inferFieldType(field) {
  if (!field || typeof field !== 'object') return { prismaType: 'String', optional: true };
  const t = String(field.type || field.kind || 'string').toLowerCase();
  if (t.includes('bool')) return { prismaType: 'Boolean', optional: !!field.optional, default: 'false' };
  if (t.includes('int') || t.includes('number')) return { prismaType: 'Int', optional: !!field.optional };
  if (t.includes('float') || t.includes('decimal')) return { prismaType: 'Float', optional: !!field.optional };
  if (t.includes('date')) return { prismaType: 'DateTime', optional: !!field.optional };
  if (t.includes('json')) return { prismaType: 'Json', optional: !!field.optional };
  if (field.relation) return { prismaType: 'String', optional: !!field.optional };
  return { prismaType: 'String', optional: field.optional !== false };
}

function normalizeEntities(meta) {
  const raw = meta?.entities || [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ name: 'User', fields: [{ name: 'email', type: 'string' }, { name: 'name', type: 'string', optional: true }] }];
  }
  return raw.map((e) => {
    if (typeof e === 'string') {
      return { name: e, fields: [{ name: 'name', type: 'string' }] };
    }
    return {
      name: e.name || 'Entity',
      fields: Array.isArray(e.fields) && e.fields.length > 0
        ? e.fields
        : [{ name: 'name', type: 'string' }],
    };
  });
}

export function getPrimaryEntity(meta) {
  const entities = normalizeEntities(meta);
  const nonUser = entities.find((e) => !/^user$/i.test(e.name));
  return nonUser || entities[0];
}

export function buildPrismaFromEntities(meta, tags = {}) {
  const ir = meta?.projectIR || buildProjectIR(meta, tags);
  return emitPrismaSchema(ir);
}

// ── Drizzle ORM variant ──────────────────────────────────────────────
// Mirrors buildPrismaFromEntities but emits a Drizzle TS schema (sqlite-core or pg-core).
function drizzleCol(field, isSqlite) {
  const t = String(field.type || field.kind || 'string').toLowerCase();
  const col = toSnake(field.name || 'name');
  if (field.relation) return { expr: `text('${col}')`, imp: 'text' };
  if (t.includes('bool')) return { expr: isSqlite ? `integer('${col}', { mode: 'boolean' })` : `boolean('${col}')`, imp: isSqlite ? 'integer' : 'boolean' };
  if (t.includes('int') || t.includes('number')) return { expr: `integer('${col}')`, imp: 'integer' };
  if (t.includes('float') || t.includes('decimal')) return { expr: isSqlite ? `real('${col}')` : `numeric('${col}')`, imp: isSqlite ? 'real' : 'numeric' };
  if (t.includes('date')) return { expr: isSqlite ? `integer('${col}', { mode: 'timestamp_ms' })` : `timestamp('${col}')`, imp: isSqlite ? 'integer' : 'timestamp' };
  if (t.includes('json')) return { expr: isSqlite ? `text('${col}', { mode: 'json' })` : `jsonb('${col}')`, imp: isSqlite ? 'text' : 'jsonb' };
  return { expr: `text('${col}')`, imp: 'text' };
}

export function buildDrizzleFromEntities(meta, tags = {}) {
  const isSqlite = /sqlite/i.test(tags?.database?.[0] || meta?.techStack?.database || 'SQLite');
  const entities = normalizeEntities(meta);
  const core = isSqlite ? 'sqlite-core' : 'pg-core';
  const tableFn = isSqlite ? 'sqliteTable' : 'pgTable';
  const imps = new Set([tableFn, 'text']);

  const tables = entities.map((entity) => {
    const tableName = toSnake(entity.name);
    const varName = toCamel(entity.name);
    const cols = [`  id: text('id').primaryKey()`];
    const seen = new Set(['id']);
    for (const field of entity.fields) {
      const fname = toCamel(field.name || 'name');
      if (seen.has(fname)) continue;
      seen.add(fname);
      const { expr, imp } = drizzleCol(field, isSqlite);
      imps.add(imp);
      const required = field.optional === false;
      const boolDefault = String(field.type || '').toLowerCase().includes('bool') ? '.default(false)' : '';
      cols.push(`  ${fname}: ${expr}${required ? '.notNull()' : ''}${boolDefault}`);
    }
    if (!seen.has('createdAt')) {
      cols.push(isSqlite
        ? `  createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
        : `  createdAt: timestamp('created_at').defaultNow()`);
      imps.add(isSqlite ? 'integer' : 'timestamp');
    }
    if (!seen.has('updatedAt')) {
      cols.push(isSqlite
        ? `  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
        : `  updatedAt: timestamp('updated_at').defaultNow()`);
      imps.add(isSqlite ? 'integer' : 'timestamp');
    }
    const isTenant = /workspace|tenant|org/i.test(entity.name) || meta?.isMultiTenant;
    let indexArg = '';
    if (isTenant && !seen.has('workspaceId')) {
      cols.push(`  workspaceId: text('workspace_id')`);
      imps.add('index');
      indexArg = `, (t) => ({ wsIdx: index('${tableName}_workspace_id_idx').on(t.workspaceId) })`;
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

export { toPascal, toCamel, toSnake, normalizeEntities };
