/**
 * Schema Reflector Utility
 * Parses Drizzle schemas (.ts), Prisma schemas (.prisma), and SQL schemas (.sql).
 */

export interface ReflectedField {
  name: string;
  type: string;
  isId: boolean;
  isRelation: boolean;
}

export interface ReflectedEntity {
  name: string;
  fields: ReflectedField[];
}

export interface ReflectedRelation {
  from: string;
  to: string;
  type: 'one-to-many' | 'many-to-one';
  fields?: string[];
  references?: string[];
}

export interface ReflectedSchema {
  database: string | null;
  entities: ReflectedEntity[];
  relations: ReflectedRelation[];
}

function toPascal(raw: string): string {
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function parseSchema(content: string): ReflectedSchema {
  const result: ReflectedSchema = {
    database: null,
    entities: [],
    relations: [],
  };

  if (!content) return result;

  // 1. Detect provider / database type
  const providerMatch = content.match(/provider\s*=\s*["']([^"']+)["']/i);
  if (providerMatch) {
    const provider = providerMatch[1].toLowerCase();
    if (provider === 'sqlite') result.database = 'SQLite';
    else if (provider === 'postgresql' || provider === 'postgres') result.database = 'PostgreSQL';
    else if (provider === 'mongodb') result.database = 'MongoDB / Redis';
    else if (provider === 'mysql') result.database = 'PostgreSQL';
  } else {
    const lowerContent = content.toLowerCase();
    if (lowerContent.includes('drizzle-orm/sqlite-core') || lowerContent.includes('sqlitetable')) {
      result.database = 'SQLite';
    } else if (lowerContent.includes('drizzle-orm/pg-core') || lowerContent.includes('pgtable')) {
      result.database = 'PostgreSQL';
    } else if (
      lowerContent.includes('postgresql') ||
      lowerContent.includes('serial primary key') ||
      lowerContent.includes('varchar')
    ) {
      result.database = 'PostgreSQL';
    } else if (lowerContent.includes('sqlite') || lowerContent.includes('autoincrement')) {
      result.database = 'SQLite';
    }
  }

  // 2. Parse Drizzle sqliteTable / pgTable blocks
  const drizzleTableRegex =
    /(?:export\s+const\s+\w+\s*=\s*)?(?:sqliteTable|pgTable)\s*\(\s*['"](\w+)['"]\s*,\s*\{([\s\S]*?)\}/g;
  let drizzleMatch: RegExpExecArray | null;
  while ((drizzleMatch = drizzleTableRegex.exec(content)) !== null) {
    const rawTableName = drizzleMatch[1];
    const entityName = rawTableName
      .split('_')
      .map((part) => toPascal(part))
      .join('');
    const body = drizzleMatch[2];
    const fields: ReflectedField[] = [];
    for (const line of body.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//')) continue;
      const fm = trimmed.match(/^(\w+)\s*:\s*(\w+)\s*\(/);
      if (!fm) continue;
      const fieldName = fm[1];
      const fieldType = fm[2];
      const isId = trimmed.includes('.primaryKey()') || fieldName === 'id';
      const refMatch = trimmed.match(/\.references\s*\(\s*\(\)\s*=>\s*(\w+)\./);
      fields.push({
        name: fieldName,
        type: fieldType,
        isId,
        isRelation: Boolean(refMatch),
      });
      if (refMatch) {
        result.relations.push({
          from: entityName,
          to: toPascal(refMatch[1]),
          type: 'many-to-one',
          fields: [fieldName],
          references: ['id'],
        });
      }
    }
    result.entities.push({ name: entityName, fields });
  }

  // 3. Parse Prisma Models
  const prismaModelRegex = /model\s+(\w+)\s*\{([^}]+)\}/gi;
  let prismaMatch: RegExpExecArray | null;
  while ((prismaMatch = prismaModelRegex.exec(content)) !== null) {
    const modelName = prismaMatch[1];
    const fields: ReflectedField[] = [];
    const modelBody = prismaMatch[2];

    for (const line of modelBody.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('@@') || trimmed.startsWith('//') || !trimmed) continue;

      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        const fieldName = parts[0];
        const fieldType = parts[1];
        const cleanType = fieldType.replace('[]', '').replace('?', '');
        const isId = trimmed.includes('@id');
        const isRelation = trimmed.includes('@relation') || content.includes(`model ${cleanType}`);

        fields.push({ name: fieldName, type: fieldType, isId, isRelation });

        if (trimmed.includes('@relation')) {
          const fieldsMatch = trimmed.match(/fields:\s*\[([^\]]+)\]/i);
          const referencesMatch = trimmed.match(/references:\s*\[([^\]]+)\]/i);

          result.relations.push({
            from: modelName,
            to: cleanType,
            type: fieldType.endsWith('[]') ? 'one-to-many' : 'many-to-one',
            fields: fieldsMatch ? fieldsMatch[1].split(',').map((f) => f.trim()) : [fieldName],
            references: referencesMatch
              ? referencesMatch[1].split(',').map((f) => f.trim())
              : ['id'],
          });
        }
      }
    }

    result.entities.push({ name: modelName, fields });
  }

  // 4. Parse SQL Tables
  const sqlTableRegex = /create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)\s*\(([^;]+)\)/gi;
  let sqlMatch: RegExpExecArray | null;
  while ((sqlMatch = sqlTableRegex.exec(content)) !== null) {
    const tableName = sqlMatch[1];
    const entityName = toPascal(tableName);
    const fields: ReflectedField[] = [];

    for (const line of sqlMatch[2].split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('--') || trimmed.startsWith('/*')) continue;

      const lowerTrimmed = trimmed.toLowerCase();
      if (
        lowerTrimmed.startsWith('foreign key') ||
        lowerTrimmed.startsWith('constraint') ||
        lowerTrimmed.startsWith('primary key') ||
        lowerTrimmed.startsWith('unique') ||
        lowerTrimmed.startsWith('index')
      ) {
        if (lowerTrimmed.includes('foreign key') && lowerTrimmed.includes('references')) {
          const refMatch = trimmed.match(/references\s+(\w+)\s*\(([^)]+)\)/i);
          if (refMatch) {
            result.relations.push({
              from: entityName,
              to: toPascal(refMatch[1]),
              type: 'many-to-one',
            });
          }
        }
        continue;
      }

      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        const fieldName = parts[0].replace(/['"`]/g, '');
        const fieldType = parts[1].replace(/,$/, '');
        fields.push({
          name: fieldName,
          type: fieldType,
          isId: lowerTrimmed.includes('primary key'),
          isRelation: false,
        });
      }
    }

    result.entities.push({ name: entityName, fields });
  }

  const seen = new Set<string>();
  result.entities = result.entities.filter((ent) => {
    if (seen.has(ent.name)) return false;
    seen.add(ent.name);
    return true;
  });

  return result;
}
