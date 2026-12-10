import { serveStatic } from '@hono/bun';
import dotenv from 'dotenv';
import { Hono } from 'hono';
import path from 'node:path';
import { apiApp } from './server/app.js';
import { applySqlitePragmas, ensureSqliteSchemaReady } from './server/db/index.js';
import { ensureSuperadminBootstrapped } from './server/lib/bootstrapAdmin.js';
import { warmDocsSeed } from './server/services/docsService.js';

dotenv.config({ quiet: true });

interface StartServerEntry {
  fetch: (request: Request) => Promise<Response> | Response;
}

await applySqlitePragmas();
await ensureSqliteSchemaReady();
warmDocsSeed();
await ensureSuperadminBootstrapped();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const serverEntryPath = path.resolve(import.meta.dir, 'dist/server/server.js');
const startModule = (await import(serverEntryPath)) as { default: StartServerEntry };
const startEntry = startModule.default;

const app = new Hono();

app.route('/', apiApp);

app.use('/assets/*', async (c, next) => {
  await next();
  if (c.res.status === 200) {
    c.res.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }
});

app.use('/*', serveStatic({ root: './dist/client' }));
app.all('/assets/*', (c) => c.text('Asset not found', 404));
app.all('*', (c) => startEntry.fetch(c.req.raw));

Bun.serve({
  port: PORT,
  hostname: '0.0.0.0',
  idleTimeout: 120,
  fetch: app.fetch,
});

console.log(`Mantra Forge v3.0.0 listening on http://0.0.0.0:${PORT}`);
