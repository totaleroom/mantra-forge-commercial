import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

const noteRouter = new Hono();

const noteSchema = z.object({
  name: z.string().min(1).optional(),
});

noteRouter.get('/', async (c) => {
  const items = await prisma.note.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
  return c.json({ items });
});

noteRouter.post('/', async (c) => {
  const body = await c.req.json();
  const parsed = noteSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const item = await prisma.note.create({ data: parsed.data });
  return c.json(item, 201);
});

noteRouter.get('/:id', async (c) => {
  const id = c.req.param('id');
  const item = await prisma.note.findUnique({ where: { id } });
  if (!item) return c.json({ error: 'Not found' }, 404);
  return c.json(item);
});

export { noteRouter };
