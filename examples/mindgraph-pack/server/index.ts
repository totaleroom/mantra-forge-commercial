import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { noteRouter } from './routes/note.js';

const app = new Hono();
app.use('*', cors());

app.get('/api/health', (c) => c.json({ ok: true, project: "MindGraph" }));

app.route('/api/note', noteRouter);

const port = Number(process.env.PORT) || 3000;
console.log(`API server listening on http://localhost:${port}`);
serve({ fetch: app.fetch, port });
