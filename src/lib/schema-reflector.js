/**
 * Schema Reflector Utility
 * Parses Prisma Schema (.prisma) and SQL Schema (.sql) definitions
 * to extract database provider, entities, and relationships.
 */
export function parseSchema(content) {
  const result = {
    database: null,
    entities: [],
    relations: []
  };

  if (!content) return result;

  // 1. Detect provider / database type
  const providerMatch = content.match(/provider\s*=\s*["']([^"']+)["']/i);
  if (providerMatch) {
    const provider = providerMatch[1].toLowerCase();
    if (provider === 'sqlite') result.database = 'SQLite';
    else if (provider === 'postgresql' || provider === 'postgres') result.database = 'PostgreSQL';
    else if (provider === 'mongodb') result.database = 'MongoDB / Redis';
    else if (provider === 'mysql') result.database = 'PostgreSQL'; // Map MySQL to PostgreSQL for options
  } else {
    // Check common SQL dialect hints
    const lowerContent = content.toLowerCase();
    if (lowerContent.includes('postgresql') || lowerContent.includes('serial primary key') || lowerContent.includes('varchar')) {
      result.database = 'PostgreSQL';
    } else if (lowerContent.includes('sqlite') || lowerContent.includes('autoincrement')) {
      result.database = 'SQLite';
    }
  }

  // 2. Parse Prisma Models
  // e.g., model User { ... }
  const prismaModelRegex = /model\s+(\w+)\s*\{([^}]+)\}/gi;
  let prismaMatch;
  while ((prismaMatch = prismaModelRegex.exec(content)) !== null) {
    const modelName = prismaMatch[1];
    const fields = [];
    const modelBody = prismaMatch[2];
    const lines = modelBody.split('\n');
    
    lines.forEach(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith('@@') || trimmed.startsWith('//') || !trimmed) return;

      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        const fieldName = parts[0];
        const fieldType = parts[1];
        const cleanType = fieldType.replace('[]', '').replace('?', '');
        const isId = trimmed.includes('@id');
        const isRelation = trimmed.includes('@relation') || content.includes(`model ${cleanType}`);

        fields.push({
          name: fieldName,
          type: fieldType,
          isId,
          isRelation
        });

        // Check for Prisma relations
        if (trimmed.includes('@relation')) {
          const fieldsMatch = trimmed.match(/fields:\s*\[([^\]]+)\]/i);
          const referencesMatch = trimmed.match(/references:\s*\[([^\]]+)\]/i);
          
          result.relations.push({
            from: modelName,
            to: cleanType,
            type: fieldType.endsWith('[]') ? 'one-to-many' : 'many-to-one',
            fields: fieldsMatch ? fieldsMatch[1].split(',').map(f => f.trim()) : [fieldName],
            references: referencesMatch ? referencesMatch[1].split(',').map(f => f.trim()) : ['id']
          });
        }
      }
    });
    
    result.entities.push({ name: modelName, fields });
  }

  // 3. Parse SQL Tables
  // e.g., CREATE TABLE users ( ... );
  const sqlTableRegex = /create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)\s*\(([^;]+)\)/gi;
  let sqlMatch;
  while ((sqlMatch = sqlTableRegex.exec(content)) !== null) {
    const tableName = sqlMatch[1];
    const entityName = tableName.charAt(0).toUpperCase() + tableName.slice(1);
    const fields = [];
    const tableBody = sqlMatch[2];
    const lines = tableBody.split('\n');
    
    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('--') || trimmed.startsWith('/*')) return;

      const lowerTrimmed = trimmed.toLowerCase();
      // Skip foreign key constraint lines when compiling fields
      if (lowerTrimmed.startsWith('foreign key') || lowerTrimmed.startsWith('constraint') || lowerTrimmed.startsWith('primary key') || lowerTrimmed.startsWith('unique') || lowerTrimmed.startsWith('index')) {
        // Parse foreign key relation
        if (lowerTrimmed.includes('foreign key') && lowerTrimmed.includes('references')) {
          const refMatch = trimmed.match(/references\s+(\w+)\s*\(([^)]+)\)/i);
          if (refMatch) {
            const targetTable = refMatch[1];
            const targetEntity = targetTable.charAt(0).toUpperCase() + targetTable.slice(1);
            result.relations.push({
              from: entityName,
              to: targetEntity,
              type: 'many-to-one'
            });
          }
        }
        return;
      }

      // Parse field line: id INT PRIMARY KEY
      const parts = trimmed.split(/\s+/);
      if (parts.length >= 2) {
        const fieldName = parts[0].replace(/['"`]/g, '');
        const fieldType = parts[1].replace(/,$/, ''); // Remove trailing comma if present
        const isId = lowerTrimmed.includes('primary key');
        
        fields.push({
          name: fieldName,
          type: fieldType,
          isId,
          isRelation: false
        });
      }
    });
    
    result.entities.push({ name: entityName, fields });
  }

  // Deduplicate entities by name
  const seen = new Set();
  result.entities = result.entities.filter(ent => {
    if (seen.has(ent.name)) return false;
    seen.add(ent.name);
    return true;
  });

  return result;
}
