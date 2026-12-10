import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { schema } from './schema.js';

export function resolveSqlitePath(rawUrl?: string): string {
  const value = (rawUrl || './data/mantra.db').trim();
  if (value === ':memory:' || value.startsWith('file::memory:')) return ':memory:';
  const stripped = value.replace(/^file:/, '').replace(/\?.*$/, '');
  if (!stripped) return './data/mantra.db';
  return stripped;
}

const BOOTSTRAP_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS "user" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "emailVerified" INTEGER NOT NULL DEFAULT 0,
    "image" TEXT,
    "role" TEXT NOT NULL DEFAULT 'member',
    "accountStatus" TEXT NOT NULL DEFAULT 'active',
    "subscriptionTier" TEXT NOT NULL DEFAULT 'free',
    "subscriptionStatus" TEXT NOT NULL DEFAULT 'active',
    "memberType" TEXT NOT NULL DEFAULT 'free',
    "mcpToken" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "expiresAt" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "account" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" INTEGER,
    "refreshTokenExpiresAt" INTEGER,
    "scope" TEXT,
    "password" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "verification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" INTEGER NOT NULL,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "workspace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "subscriptionTier" TEXT NOT NULL DEFAULT 'free',
    "subscriptionStatus" TEXT NOT NULL DEFAULT 'active',
    "memberType" TEXT NOT NULL DEFAULT 'free',
    "polarCustomerId" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "joinedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "member_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "context_pack" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "oneLiner" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "idea" TEXT NOT NULL,
    "preferences" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "expiresAt" INTEGER,
    CONSTRAINT "context_pack_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "generated_file" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "packId" TEXT NOT NULL,
    "branch" TEXT NOT NULL DEFAULT 'main',
    "key" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "generated_file_packId_fkey" FOREIGN KEY ("packId") REFERENCES "context_pack" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "preset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'app',
    "tags" TEXT NOT NULL,
    "monorepo" TEXT NOT NULL DEFAULT 'no',
    "vpsRam" TEXT NOT NULL DEFAULT '',
    "extApis" TEXT NOT NULL DEFAULT '',
    "userId" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "preset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "learning_feedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectName" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "rating" INTEGER,
    "userEdits" TEXT,
    "validationErrors" TEXT,
    "success" INTEGER NOT NULL DEFAULT 1,
    "workspaceId" TEXT,
    "userId" TEXT,
    "comment" TEXT,
    "source" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "user_intent_profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT,
    "persona" TEXT NOT NULL,
    "answers" TEXT NOT NULL,
    "goals" TEXT,
    "completedAt" INTEGER,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "user_intent_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "handover_session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'drafting',
    "leaverAnswers" TEXT NOT NULL,
    "receiverNotes" TEXT,
    "codeSnapshot" TEXT,
    "docSnapshot" TEXT,
    "verifyReport" TEXT,
    "packLocalId" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "generation_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "idea" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "tags" TEXT NOT NULL,
    "rawResponse" TEXT,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "latencyMs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "doc_page" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "content" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "changelog_entry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "version" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'release',
    "publishedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "system_event" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "level" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "path" TEXT,
    "userId" TEXT,
    "workspaceId" TEXT,
    "fingerprint" TEXT,
    "metadata" TEXT,
    "userAgent" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "whatsapp_tenant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "siteUrl" TEXT NOT NULL,
    "brandName" TEXT,
    "gowaDeviceId" TEXT,
    "webhookForwardUrl" TEXT,
    "webhookSecret" TEXT,
    "obsidianVaultPath" TEXT,
    "screeningConfigPath" TEXT,
    "active" INTEGER NOT NULL DEFAULT 1,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS "whatsapp_contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "userId" TEXT,
    "phone" TEXT NOT NULL,
    "jid" TEXT,
    "displayName" TEXT,
    "notifyPayments" INTEGER NOT NULL DEFAULT 1,
    "notifyTierChanges" INTEGER NOT NULL DEFAULT 1,
    "optedIn" INTEGER NOT NULL DEFAULT 0,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "whatsapp_contact_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "whatsapp_tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "whatsapp_contact_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "whatsapp_inbound" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tenantId" TEXT,
    "workspaceId" TEXT,
    "jid" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "scheduledAt" INTEGER,
    "obsidianPath" TEXT,
    "metadata" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "updatedAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    CONSTRAINT "whatsapp_inbound_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "whatsapp_tenant" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "preview_deployment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT,
    "sessionKey" TEXT,
    "projectName" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "port" INTEGER NOT NULL DEFAULT 0,
    "previewUrl" TEXT NOT NULL,
    "transport" TEXT NOT NULL DEFAULT 'hosted',
    "sizeBytes" INTEGER NOT NULL,
    "htmlContent" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "errorMessage" TEXT,
    "createdAt" INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    "expiresAt" INTEGER NOT NULL,
    "stoppedAt" INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account"("userId")`,
  `CREATE INDEX IF NOT EXISTS "changelog_entry_publishedAt_idx" ON "changelog_entry"("publishedAt")`,
  `CREATE INDEX IF NOT EXISTS "context_pack_expiresAt_idx" ON "context_pack"("expiresAt")`,
  `CREATE INDEX IF NOT EXISTS "context_pack_workspaceId_createdAt_idx" ON "context_pack"("workspaceId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "context_pack_workspaceId_idx" ON "context_pack"("workspaceId")`,
  `CREATE INDEX IF NOT EXISTS "doc_page_category_published_idx" ON "doc_page"("category", "published")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "doc_page_slug_key" ON "doc_page"("slug")`,
  `CREATE INDEX IF NOT EXISTS "generated_file_packId_branch_idx" ON "generated_file"("packId", "branch")`,
  `CREATE INDEX IF NOT EXISTS "generation_log_createdAt_idx" ON "generation_log"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "handover_session_createdByUserId_idx" ON "handover_session"("createdByUserId")`,
  `CREATE INDEX IF NOT EXISTS "handover_session_workspaceId_createdAt_idx" ON "handover_session"("workspaceId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "learning_feedback_fileKey_createdAt_idx" ON "learning_feedback"("fileKey", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "learning_feedback_source_createdAt_idx" ON "learning_feedback"("source", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "learning_feedback_userId_createdAt_idx" ON "learning_feedback"("userId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "learning_feedback_workspaceId_fileKey_createdAt_idx" ON "learning_feedback"("workspaceId", "fileKey", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "member_userId_workspaceId_idx" ON "member"("userId", "workspaceId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "member_userId_workspaceId_key" ON "member"("userId", "workspaceId")`,
  `CREATE INDEX IF NOT EXISTS "preset_userId_idx" ON "preset"("userId")`,
  `CREATE INDEX IF NOT EXISTS "session_expiresAt_idx" ON "session"("expiresAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "session_token_key" ON "session"("token")`,
  `CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session"("userId")`,
  `CREATE INDEX IF NOT EXISTS "system_event_createdAt_idx" ON "system_event"("createdAt")`,
  `CREATE INDEX IF NOT EXISTS "system_event_fingerprint_createdAt_idx" ON "system_event"("fingerprint", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "system_event_level_createdAt_idx" ON "system_event"("level", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "system_event_source_createdAt_idx" ON "system_event"("source", "createdAt")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "user_email_key" ON "user"("email")`,
  `CREATE INDEX IF NOT EXISTS "user_intent_profile_persona_idx" ON "user_intent_profile"("persona")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "user_intent_profile_userId_key" ON "user_intent_profile"("userId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "user_mcpToken_key" ON "user"("mcpToken")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_contact_phone_idx" ON "whatsapp_contact"("phone")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_contact_tenantId_idx" ON "whatsapp_contact"("tenantId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_contact_tenantId_workspaceId_phone_key" ON "whatsapp_contact"("tenantId", "workspaceId", "phone")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_contact_workspaceId_idx" ON "whatsapp_contact"("workspaceId")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_inbound_jid_createdAt_idx" ON "whatsapp_inbound"("jid", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_inbound_tenantId_status_idx" ON "whatsapp_inbound"("tenantId", "status")`,
  `CREATE INDEX IF NOT EXISTS "whatsapp_inbound_workspaceId_status_idx" ON "whatsapp_inbound"("workspaceId", "status")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "whatsapp_tenant_slug_key" ON "whatsapp_tenant"("slug")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "preview_deployment_slug_key" ON "preview_deployment"("slug")`,
  `CREATE INDEX IF NOT EXISTS "preview_deployment_workspaceId_createdAt_idx" ON "preview_deployment"("workspaceId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "preview_deployment_sessionKey_createdAt_idx" ON "preview_deployment"("sessionKey", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "preview_deployment_status_expiresAt_idx" ON "preview_deployment"("status", "expiresAt")`,
];

function ensureColumnExists(
  client: Database,
  table: string,
  column: string,
  alterSql: string
): void {
  const cols = client.query(`PRAGMA table_info("${table}")`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    client.run(alterSql);
  }
}

export function ensureSchema(client: Database): void {
  client.run('PRAGMA busy_timeout = 5000');
  client.run('PRAGMA journal_mode = WAL');
  client.run('PRAGMA foreign_keys = ON');
  for (const stmt of BOOTSTRAP_STATEMENTS) {
    client.run(stmt);
  }
  ensureColumnExists(
    client,
    'user',
    'accountStatus',
    'ALTER TABLE "user" ADD COLUMN "accountStatus" TEXT NOT NULL DEFAULT \'active\''
  );
  ensureColumnExists(
    client,
    'preview_deployment',
    'htmlContent',
    'ALTER TABLE "preview_deployment" ADD COLUMN "htmlContent" TEXT'
  );
}

export async function ensureSqliteSchemaReady(): Promise<void> {
  ensureSchema(sqlite);
}

if (!process.env.VITEST) {
  dotenv.config({ quiet: true });
}

const dbPath = process.env.VITEST ? ':memory:' : resolveSqlitePath(process.env.DATABASE_URL);
if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
}

export const sqlite = new Database(dbPath, { create: true });
ensureSchema(sqlite);

export const db = drizzle(sqlite, { schema });

let sqlitePragmasApplied = false;
export async function applySqlitePragmas(): Promise<void> {
  if (sqlitePragmasApplied) return;
  sqlitePragmasApplied = true;
  try {
    sqlite.run('PRAGMA busy_timeout = 5000');
    sqlite.run('PRAGMA journal_mode = WAL');
    sqlite.run('PRAGMA foreign_keys = ON');
  } catch (err: unknown) {
    sqlitePragmasApplied = false;
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[DB] SQLite pragma setup skipped: ${msg}`);
  }
}

export * from './schema.js';
