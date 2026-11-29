import { exec } from 'child_process';
import util from 'util';

const execPromise = util.promisify(exec);

/**
 * Classifies if a SQL command contains schema-mutating statements (DDL).
 */
export function doesSqlMutateSchema(sql: string): boolean {
  const normalized = sql.toUpperCase();
  const mutationKeywords = [
    'CREATE TABLE',
    'ALTER TABLE',
    'DROP TABLE',
    'CREATE INDEX',
    'DROP INDEX',
    'CREATE VIEW',
    'DROP VIEW',
    'RENAME TABLE',
    'RENAME COLUMN',
    'ADD COLUMN',
    'DROP COLUMN'
  ];

  return mutationKeywords.some(keyword => normalized.includes(keyword));
}

/**
 * Runs automatic database synchronization (Prisma DB Push) if a schema file is mutated.
 */
export async function runPrismaAutoMigration(workspacePath: string): Promise<{ success: boolean; output?: string; error?: string }> {
  try {
    console.log(`[Auto-Migration] Running prisma db push inside workspace: ${workspacePath}`);
    
    // Execute prisma db push without interactive prompts
    const { stdout, stderr } = await execPromise('npx prisma db push --accept-data-loss', {
      cwd: workspacePath,
      env: { ...process.env, PRISMA_HIDE_UPDATE_MESSAGE: 'true' }
    });

    console.log(`[Auto-Migration] Prisma sync completed successfully.`);
    return {
      success: true,
      output: stdout + (stderr ? `\nStderr: ${stderr}` : '')
    };
  } catch (err: any) {
    console.error(`[Auto-Migration] Prisma sync failed:`, err.message || err);
    return {
      success: false,
      error: err.message || String(err)
    };
  }
}
