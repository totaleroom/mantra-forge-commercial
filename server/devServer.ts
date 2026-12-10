import dotenv from 'dotenv';
import { apiApp } from './app.js';
import { applySqlitePragmas, ensureSqliteSchemaReady } from './db/index.js';
import { ensureSuperadminBootstrapped } from './lib/bootstrapAdmin.js';
import { warmDocsSeed } from './services/docsService.js';

dotenv.config({ quiet: true });

await applySqlitePragmas();
await ensureSqliteSchemaReady();
warmDocsSeed();
await ensureSuperadminBootstrapped();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);

Bun.serve({
  port: PORT,
  hostname: '0.0.0.0',
  idleTimeout: 120,
  fetch: apiApp.fetch,
});

console.log(`Mantra Forge v3 dev API server listening on http://127.0.0.1:${PORT}`);
