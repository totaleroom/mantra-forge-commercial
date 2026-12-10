import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './drizzle',
  dialect: 'sqlite',
  dbCredentials: {
    url: (process.env.DATABASE_URL || './data/mantra.db')
      .replace(/^file:/, '')
      .replace(/\?.*$/, ''),
  },
});
