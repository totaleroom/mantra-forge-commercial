/**
 * Deterministic vertical slice: one entity CRUD (Hono route + API client + React list page).
 */
import { getPrimaryEntity, toPascal, toCamel, toSnake } from './prismaCodegen.js';
import { buildProjectIR, getPrimaryEntityFromIR } from './projectIR.js';

function pickPrimaryScalarField(meta, tags) {
  const ir = meta?.projectIR || buildProjectIR(meta, tags);
  const primary = getPrimaryEntityFromIR(ir);
  const scalar = primary.fields.find(
    (f) =>
      (f.prismaType === 'String' || f.prismaType === 'Int' || f.prismaType === 'Boolean') &&
      !f.isRelationId &&
      !['userId', 'workspaceId', 'id'].includes(f.name),
  );
  return scalar?.name || 'name';
}

function zodForField(fieldName, prismaType) {
  if (prismaType === 'Int' || prismaType === 'Float') return `${fieldName}: z.number().optional()`;
  if (prismaType === 'Boolean') return `${fieldName}: z.boolean().optional()`;
  return `${fieldName}: z.string().min(1).optional()`;
}

export function buildVerticalSlice(meta, tags = {}) {
  const entity = meta?.projectIR
    ? getPrimaryEntityFromIR(meta.projectIR)
    : getPrimaryEntity(meta);
  const Model = toPascal(entity.name || entity.modelName);
  const model = toCamel(entity.name || entity.modelName);
  const routePath = toSnake(entity.name || entity.modelName);
  const projectName = meta.projectName || 'App';
  const orm = /drizzle/i.test(tags?.database?.[0] || meta?.techStack?.database || '') ? 'drizzle' : 'prisma';
  const primaryField = pickPrimaryScalarField(meta, tags);
  const ir = meta?.projectIR || buildProjectIR(meta, tags);
  const primaryIr = getPrimaryEntityFromIR(ir);
  const fieldDef = primaryIr.fields.find((f) => f.name === primaryField);
  const zodLine = zodForField(primaryField, fieldDef?.prismaType || 'String');

  const apiClient = `const API_BASE = import.meta.env.VITE_API_URL || '';

export interface ${Model} {
  id: string;
  ${primaryField}?: string;
  createdAt?: string;
  updatedAt?: string;
}

export async function list${Model}s(): Promise<${Model}[]> {
  const res = await fetch(\`\${API_BASE}/api/${routePath}\`);
  if (!res.ok) throw new Error(\`Failed to load ${routePath}\`);
  const data = await res.json();
  return data.items || [];
}

export async function create${Model}(body: Partial<${Model}>): Promise<${Model}> {
  const res = await fetch(\`\${API_BASE}/api/${routePath}\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(\`Failed to create ${routePath}\`);
  return res.json();
}
`;

  const serverRoute = orm === 'drizzle'
    ? `import { Hono } from 'hono';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../lib/db.js';
import { ${model} as ${Model}Table } from '../lib/schema.js';

const ${model}Router = new Hono();

const ${model}Schema = z.object({
  ${zodLine},
});

${model}Router.get('/', async (c) => {
  const items = await db.select().from(${Model}Table).orderBy(desc(${Model}Table.createdAt)).limit(100);
  return c.json({ items });
});

${model}Router.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = ${model}Schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const [item] = await db.insert(${Model}Table).values(parsed.data).returning();
  return c.json(item, 201);
});

${model}Router.get('/:id', async (c) => {
  const id = c.req.param('id');
  const [item] = await db.select().from(${Model}Table).where(eq(${Model}Table.id, id));
  if (!item) return c.json({ error: 'Not found' }, 404);
  return c.json(item);
});

export { ${model}Router };
`
    : `import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

const ${model}Router = new Hono();

const ${model}Schema = z.object({
  ${zodLine},
});

${model}Router.get('/', async (c) => {
  const items = await prisma.${model}.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  return c.json({ items });
});

${model}Router.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = ${model}Schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const item = await prisma.${model}.create({ data: parsed.data });
  return c.json(item, 201);
});

${model}Router.get('/:id', async (c) => {
  const id = c.req.param('id');
  const item = await prisma.${model}.findUnique({ where: { id } });
  if (!item) return c.json({ error: 'Not found' }, 404);
  return c.json(item);
});

export { ${model}Router };
`;

  const listPage = `import React, { useEffect, useState } from 'react';
import { list${Model}s, type ${Model} } from '../lib/api';

export default function ${Model}ListPage() {
  const [items, setItems] = useState<${Model}[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    list${Model}s()
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ padding: 24 }}>Loading ${routePath}…</div>;
  if (error) return <div style={{ padding: 24, color: '#c00' }}>{error}</div>;

  return (
    <div style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ marginBottom: 16 }}>${projectName} — ${Model} list</h1>
      {items.length === 0 ? (
        <p style={{ color: '#666' }}>No records yet. Wire create flow or seed the database.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: 8 }}>ID</th>
              <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: 8 }}>${primaryField}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id}>
                <td style={{ padding: 8, borderBottom: '1px solid #eee', fontSize: 12 }}>{row.id}</td>
                <td style={{ padding: 8, borderBottom: '1px solid #eee' }}>{row.${primaryField} || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
`;

  return {
    api_client: apiClient,
    server_routes_resource: serverRoute,
    src_resource_list: listPage,
    resourceModel: Model,
    resourceRoute: routePath,
  };
}
