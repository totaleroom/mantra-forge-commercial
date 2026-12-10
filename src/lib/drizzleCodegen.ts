/**
 * Deterministic Drizzle ORM schema & config generator from Phase 1 blueprint entities.
 */
import {
  normalizeEntities,
  toCamel,
  toPascal,
  toSnake,
  type BlueprintEntityInput,
  type BlueprintFieldInput,
  type BlueprintMetaInput,
} from './prismaCodegen.js';

function isSqliteDialect(
  meta?: BlueprintMetaInput | null,
  tags: Record<string, string[] | undefined> = {}
): boolean {
  const dbText = tags?.database?.join(' ') || meta?.techStack?.database || 'SQLite';
  return /sqlite|turso|d1/i.test(dbText) || !/postgres/i.test(dbText);
}

function mapColumn(field: BlueprintFieldInput, dialect: 'sqlite' | 'pg'): string {
  const t = String(field?.type || field?.kind || 'string').toLowerCase();
  const fname = toCamel(field?.name || 'name');
  const col = toSnake(field?.name || 'name');
  const notNull = field?.optional === false || field?.isRequired === true ? '.notNull()' : '';
  if (t.includes('bool')) {
    return dialect === 'sqlite'
      ? `${fname}: integer('${col}', { mode: 'boolean' })${notNull}`
      : `${fname}: boolean('${col}')${notNull}`;
  }
  if (t.includes('date')) {
    return dialect === 'sqlite'
      ? `${fname}: integer('${col}', { mode: 'timestamp_ms' })${notNull}`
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
      : `${fname}: jsonb('${col}')${notNull}`;
  }
  return `${fname}: text('${col}')${notNull}`;
}

function usedTypes(entities: BlueprintEntityInput[], dialect: 'sqlite' | 'pg'): Set<string> {
  const types = new Set<string>();
  for (const e of entities) {
    for (const f of e.fields) {
      const t = String(f?.type || f?.kind || 'string').toLowerCase();
      if (t.includes('bool')) types.add(dialect === 'sqlite' ? 'integer' : 'boolean');
      else if (t.includes('date')) types.add(dialect === 'sqlite' ? 'integer' : 'timestamp');
      else if (t.includes('int') || t.includes('number')) types.add('integer');
      else if (t.includes('float') || t.includes('decimal')) types.add('real');
      else if (t.includes('json')) types.add(dialect === 'sqlite' ? 'text' : 'jsonb');
      else types.add('text');
    }
  }
  return types;
}

export function buildDrizzleSchemaFromEntities(
  meta?: BlueprintMetaInput | null,
  tags: Record<string, string[] | undefined> = {}
): string {
  const dialect: 'sqlite' | 'pg' = isSqliteDialect(meta, tags) ? 'sqlite' : 'pg';
  const entities = normalizeEntities(meta);
  const types = usedTypes(entities, dialect);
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
    const cols = [`  id: text('id').primaryKey()`];
    const seen = new Set(['id']);
    for (const f of entity.fields) {
      const fname = toCamel(f.name || 'name');
      if (seen.has(fname)) continue;
      seen.add(fname);
      cols.push(`  ${mapColumn(f, dialect)}`);
    }
    if (!seen.has('createdAt')) {
      cols.push(
        dialect === 'sqlite'
          ? `  createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
          : `  createdAt: timestamp('created_at').defaultNow()`
      );
    }
    if (!seen.has('updatedAt')) {
      cols.push(
        dialect === 'sqlite'
          ? `  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).default(sql\`(unixepoch() * 1000)\`)`
          : `  updatedAt: timestamp('updated_at').defaultNow()`
      );
    }
    const isTenant =
      (/workspace|tenant|org/i.test(entity.name) || meta?.isMultiTenant) &&
      !/^workspace$/i.test(entity.name);
    if (isTenant && !seen.has('workspaceId')) {
      cols.push(`  workspaceId: text('workspace_id').notNull()`);
    }
    return `export const ${varName} = ${tableFn}('${tableName}', {\n${cols.join(',\n')}\n});\n\nexport type ${Model} = typeof ${varName}.$inferSelect;\nexport type New${Model} = typeof ${varName}.$inferInsert;`;
  });

  const needsSql = dialect === 'sqlite';
  const header = `import { ${imports.join(', ')} } from "${importModule}";${
    needsSql ? '\nimport { sql } from "drizzle-orm";' : ''
  }\n\n// Auto-generated from blueprint entities — extend via .agent/data/schema.md`;

  return `${header}\n\n${tableDefs.join('\n\n')}\n`;
}

export function buildDrizzleConfig(
  meta?: BlueprintMetaInput | null,
  tags: Record<string, string[] | undefined> = {}
): string {
  const dialect = isSqliteDialect(meta, tags) ? 'sqlite' : 'postgresql';
  return `import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./server/db/schema.ts",
  out: "./drizzle",
  dialect: "${dialect}",
  dbCredentials: {
    url: process.env.DATABASE_URL || "${dialect === 'sqlite' ? './data/app.db' : 'postgresql://postgres:postgres@localhost:5432/app'}",
  },
});
`;
}
