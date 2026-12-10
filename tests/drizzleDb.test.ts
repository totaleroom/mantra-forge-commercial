import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  db,
  ensureSqliteSchemaReady,
  previewDeployment,
  sqlite,
  user,
} from '../server/db/index.js';

describe('Drizzle SQLite Schema & Migrations', () => {
  it('initializes all 20 required tables including user.account_status and preview_deployment', () => {
    ensureSqliteSchemaReady();

    const tables = sqlite
      .query(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all() as Array<{ name: string }>;

    const tableNames = tables.map((t) => t.name);
    expect(tableNames.length).toBeGreaterThanOrEqual(20);
    expect(tableNames).toContain('user');
    expect(tableNames).toContain('session');
    expect(tableNames).toContain('workspace');
    expect(tableNames).toContain('context_pack');
    expect(tableNames).toContain('generated_file');
    expect(tableNames).toContain('preview_deployment');
    expect(tableNames).toContain('doc_page');
    expect(tableNames).toContain('changelog_entry');

    const userCols = sqlite.query('PRAGMA table_info("user")').all() as Array<{ name: string }>;
    expect(userCols.some((c) => c.name === 'accountStatus')).toBe(true);
  });

  it('round-trips previewDeployment and user records cleanly via Drizzle', () => {
    ensureSqliteSchemaReady();
    const uid = `drizzle-user-${Date.now()}`;
    const slug = `drizzle-prev-${Date.now()}`;

    try {
      db.insert(user)
        .values({
          id: uid,
          name: 'Drizzle Test User',
          email: `${uid}@example.com`,
          emailVerified: true,
          role: 'member',
          accountStatus: 'active',
          subscriptionTier: 'free',
          memberType: 'free',
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .run();

      const savedUser = db.select().from(user).where(eq(user.id, uid)).get();
      expect(savedUser?.accountStatus).toBe('active');

      db.insert(previewDeployment)
        .values({
          slug,
          projectName: 'Drizzle Demo',
          workspaceId: null,
          sessionKey: uid,
          port: 0,
          previewUrl: `/p/${slug}`,
          transport: 'hosted-sandbox',
          htmlContent: '<!doctype html><html><body>OK</body></html>',
          sizeBytes: 44,
          status: 'active',
          expiresAt: new Date(Date.now() + 3600_000),
          createdAt: new Date(),
        })
        .run();

      const savedPreview = db
        .select()
        .from(previewDeployment)
        .where(eq(previewDeployment.slug, slug))
        .get();
      expect(savedPreview?.status).toBe('active');
      expect(savedPreview?.projectName).toBe('Drizzle Demo');
    } finally {
      db.delete(previewDeployment).where(eq(previewDeployment.slug, slug)).run();
      db.delete(user).where(eq(user.id, uid)).run();
    }
  });
});
