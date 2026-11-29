/**
 * Deterministic Drizzle ORM schema from Phase 1 blueprint entities.
 * Mirrors the entity→table logic in prismaCodegen.js (reuses its name helpers
 * and normalizeEntities so the two ORMs stay in sync).
 */
import { toPascal, toCamel, toSnake, normalizeEntities } from './prismaCodegen.js';

function isSqliteDialect(meta, tags = {}) {
  return /sqlite/i.test(tags?.database?.[0] || meta?.techStack?.database || 'SQLite');
}

// Map a blueprint field to a drizzle column definition line (no leading indent).
function mapColumn(field, dialect) {
  const t = String(field?.type || field?.kind || 'string').toLowerCase();
  const fname = toCamel(field?.name || 'name');
  const col = toSnake(field?.name || 'name');
  const notNull = field?.optional === false ? '.notNull()' : '';
  if (t.includes('bool')) {
    return dialect === 'sqlite'
      ? `${fname}: integer('${col}', { mode: 'boolean' })${notNull}`
      : `${fname}: boolean('${col}')${notNull}`;
  }
  if (t.includes('date')) {
    return dialect === 'sqlite'
      ? `${fname}: integer('${col}', { mode: 'timestamp' })${notNull}`
      : `${fname}: timestamp('${col}')${notNull}`;
  }
  if (t.includes('int') || t.includes('number')) {
    return `${fname}: integer('${col}')${notNull}`;
  }
  if (t.includes('float') || t.includes('decimal')) {
    return `${fname}: real('${col}')${notNull}`;
  }
  if (t.includes('json')) {
    return dialect === 'sqlite'
      ? `${fname}: text('${col}', { mode: 'json' })${notNull}`
      : `${fname}: json('${col}')${notNull}`;
  }
  return `${fname}: text('${col}')${notNull}`;
}

// Collect the set of drizzle column constructors used, so imports stay minimal.
function usedTypes(entities, dialect) {
  const types = new Set();
  for (const e of entities) {
    for (const f of e.fields) {
      const t = String(f?.type || f?.kind || 'string').toLowerCase();
      if (t.includes('bool')) types.add(dialect === 'sqlite' ? 'integer' : 'boolean');
      else if (t.includes('date')) types.add(dialect === 'sqlite' ? 'integer' : 'timestamp');
      else if (t.includes('int') || t.includes('number')) types.add('integer');
      else if (t.includes('float') || t.includes('decimal')) types.add('real');
      else if (t.includes('json')) types.add(dialect === 'sqlite' ? 'text' : 'json');
      else types.add('text');
    }
  }
  return types;
}

export function buildDrizzleSchemaFromEntities(meta, tags = {}) {
  const dialect = isSqliteDialect(meta, tags) ? 'sqlite' : 'pg';
  const entities = normalizeEntities(meta);
  const types = usedTypes(entities, dialect);
  // id + timestamps always need text (and integer/timestamp for created/updated).
  types.add('text');
  if (dialect === 'sqlite') types.add('integer');
  else types.add('timestamp');

  const tableFn = dialect === 'sqlite' ? 'sqliteTable' : 'pgTable';
  const importModule = dialect === 'sqlite' ? 'drizzle-orm/sqlite-core' : 'drizzle-orm/pg-core';
  const imports = [tableFn, ...Array.from(types).sort()];

  const tableDefs = entities.map((entity) => {
    const varName = toCamel(entity.name);
    const tableName = toSnake(entity.name);
    const Model = toPascal(entity.name);
    const cols = ["  id: text('id').primaryKey()"];
    const seen = new Set(['id']);
    for (const f of entity.fields) {
      const fname = toCamel(f.name || 'name');
      if (seen.has(fname)) continue;
      seen.add(fname);
      cols.push('  ' + mapColumn(f, dialect));
    }
    if (!seen.has('createdAt')) {
      cols.push(
        dialect === 'sqlite'
          ? "  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`)"
          : "  createdAt: timestamp('created_at').defaultNow()",
      );
    }
    if (!seen.has('updatedAt')) {
      cols.push(
        dialect === 'sqlite'
          ? "  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`)"
          : "  updatedAt: timestamp('updated_at').defaultNow()",
      );
    }
    const isTenant = /workspace|tenant|org/i.test(entity.name) || meta?.isMultiTenant;
    if (isTenant && !seen.has('workspaceId')) {
      cols.push("  workspaceId: text('workspace_id').notNull()");
    }
    return `export const ${varName} = ${tableFn}('${tableName}', {
${cols.join(',\n')}
});

export type ${Model} = typeof ${varName}.$inferSelect;
export type New${Model} = typeof ${varName}.$inferInsert;`;
  });

  const needsSql = dialect === 'sqlite';
  const header = `import { ${imports.join(', ')} } from "${importModule}";${
    needsSql ? '\nimport { sql } from "drizzle-orm";' : ''
  }

// Auto-generated from blueprint entities — extend via .agent/data/schema.md`;

  return `${header}

${tableDefs.join('\n\n')}
`;
}
