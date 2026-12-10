import crypto from 'node:crypto';
import { relations, sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export function newId(): string {
  return `c${crypto.randomBytes(12).toString('hex')}`;
}

const tsNow = () => new Date();

export const user = sqliteTable(
  'user',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    email: text('email').notNull(),
    name: text('name'),
    emailVerified: integer('emailVerified', { mode: 'boolean' }).notNull().default(false),
    image: text('image'),
    role: text('role').notNull().default('member'),
    accountStatus: text('accountStatus').notNull().default('active'),
    subscriptionTier: text('subscriptionTier').notNull().default('free'),
    subscriptionStatus: text('subscriptionStatus').notNull().default('active'),
    memberType: text('memberType').notNull().default('free'),
    mcpToken: text('mcpToken'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('user_email_key').on(t.email),
    uniqueIndex('user_mcpToken_key').on(t.mcpToken),
  ]
);

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull(),
    ipAddress: text('ipAddress'),
    userAgent: text('userAgent'),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('session_token_key').on(t.token),
    index('session_userId_idx').on(t.userId),
    index('session_expiresAt_idx').on(t.expiresAt),
  ]
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    accountId: text('accountId').notNull(),
    providerId: text('providerId').notNull(),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    accessToken: text('accessToken'),
    refreshToken: text('refreshToken'),
    idToken: text('idToken'),
    accessTokenExpiresAt: integer('accessTokenExpiresAt', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refreshTokenExpiresAt', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [index('account_userId_idx').on(t.userId)]
);

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey().$defaultFn(newId),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }).notNull(),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$defaultFn(tsNow),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$defaultFn(tsNow)
    .$onUpdate(tsNow),
});

export const workspace = sqliteTable('workspace', {
  id: text('id').primaryKey().$defaultFn(newId),
  name: text('name').notNull(),
  ownerId: text('ownerId').notNull(),
  subscriptionTier: text('subscriptionTier').notNull().default('free'),
  subscriptionStatus: text('subscriptionStatus').notNull().default('active'),
  memberType: text('memberType').notNull().default('free'),
  polarCustomerId: text('polarCustomerId'),
  createdAt: integer('createdAt', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$defaultFn(tsNow),
  updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$defaultFn(tsNow)
    .$onUpdate(tsNow),
});

export const member = sqliteTable(
  'member',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    workspaceId: text('workspaceId')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    role: text('role').notNull().default('member'),
    joinedAt: integer('joinedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('member_userId_workspaceId_key').on(t.userId, t.workspaceId),
    index('member_userId_workspaceId_idx').on(t.userId, t.workspaceId),
  ]
);

export const contextPack = sqliteTable(
  'context_pack',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    workspaceId: text('workspaceId')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    projectName: text('projectName').notNull(),
    oneLiner: text('oneLiner').notNull(),
    mode: text('mode').notNull(),
    idea: text('idea').notNull(),
    preferences: text('preferences'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
    expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }),
  },
  (t) => [
    index('context_pack_workspaceId_idx').on(t.workspaceId),
    index('context_pack_workspaceId_createdAt_idx').on(t.workspaceId, t.createdAt),
    index('context_pack_expiresAt_idx').on(t.expiresAt),
  ]
);

export const generatedFile = sqliteTable(
  'generated_file',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    packId: text('packId')
      .notNull()
      .references(() => contextPack.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    branch: text('branch').notNull().default('main'),
    key: text('key').notNull(),
    filename: text('filename').notNull(),
    content: text('content').notNull(),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [index('generated_file_packId_branch_idx').on(t.packId, t.branch)]
);

export const preset = sqliteTable(
  'preset',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    name: text('name').notNull(),
    mode: text('mode').notNull().default('app'),
    tags: text('tags').notNull(),
    monorepo: text('monorepo').notNull().default('no'),
    vpsRam: text('vpsRam').notNull().default(''),
    extApis: text('extApis').notNull().default(''),
    userId: text('userId').references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [index('preset_userId_idx').on(t.userId)]
);

export const learningFeedback = sqliteTable(
  'learning_feedback',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    projectName: text('projectName').notNull(),
    fileKey: text('fileKey').notNull(),
    rating: integer('rating'),
    userEdits: text('userEdits'),
    validationErrors: text('validationErrors'),
    success: integer('success', { mode: 'boolean' }).notNull().default(true),
    workspaceId: text('workspaceId'),
    userId: text('userId'),
    comment: text('comment'),
    source: text('source'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
  },
  (t) => [
    index('learning_feedback_fileKey_createdAt_idx').on(t.fileKey, t.createdAt),
    index('learning_feedback_workspaceId_fileKey_createdAt_idx').on(
      t.workspaceId,
      t.fileKey,
      t.createdAt
    ),
    index('learning_feedback_userId_createdAt_idx').on(t.userId, t.createdAt),
    index('learning_feedback_source_createdAt_idx').on(t.source, t.createdAt),
  ]
);

export const userIntentProfile = sqliteTable(
  'user_intent_profile',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    workspaceId: text('workspaceId'),
    persona: text('persona').notNull(),
    answers: text('answers').notNull(),
    goals: text('goals'),
    completedAt: integer('completedAt', { mode: 'timestamp_ms' }),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('user_intent_profile_userId_key').on(t.userId),
    index('user_intent_profile_persona_idx').on(t.persona),
  ]
);

export const handoverSession = sqliteTable(
  'handover_session',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    workspaceId: text('workspaceId').notNull(),
    createdByUserId: text('createdByUserId').notNull(),
    projectName: text('projectName').notNull(),
    role: text('role').notNull(),
    status: text('status').notNull().default('drafting'),
    leaverAnswers: text('leaverAnswers').notNull(),
    receiverNotes: text('receiverNotes'),
    codeSnapshot: text('codeSnapshot'),
    docSnapshot: text('docSnapshot'),
    verifyReport: text('verifyReport'),
    packLocalId: text('packLocalId'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    index('handover_session_workspaceId_createdAt_idx').on(t.workspaceId, t.createdAt),
    index('handover_session_createdByUserId_idx').on(t.createdByUserId),
  ]
);

export const generationLog = sqliteTable(
  'generation_log',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    idea: text('idea').notNull(),
    mode: text('mode').notNull(),
    tags: text('tags').notNull(),
    rawResponse: text('rawResponse'),
    status: text('status').notNull(),
    errorMessage: text('errorMessage'),
    latencyMs: integer('latencyMs').notNull().default(0),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
  },
  (t) => [index('generation_log_createdAt_idx').on(t.createdAt)]
);

export const docPage = sqliteTable(
  'doc_page',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    audience: text('audience').notNull().default('all'),
    content: text('content').notNull(),
    sortOrder: integer('sortOrder').notNull().default(0),
    published: integer('published', { mode: 'boolean' }).notNull().default(true),
    createdBy: text('createdBy'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('doc_page_slug_key').on(t.slug),
    index('doc_page_category_published_idx').on(t.category, t.published),
  ]
);

export const changelogEntry = sqliteTable(
  'changelog_entry',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    version: text('version').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    category: text('category').notNull().default('release'),
    publishedAt: integer('publishedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [index('changelog_entry_publishedAt_idx').on(t.publishedAt)]
);

export const systemEvent = sqliteTable(
  'system_event',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    level: text('level').notNull(),
    source: text('source').notNull(),
    message: text('message').notNull(),
    stack: text('stack'),
    path: text('path'),
    userId: text('userId'),
    workspaceId: text('workspaceId'),
    fingerprint: text('fingerprint'),
    metadata: text('metadata'),
    userAgent: text('userAgent'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
  },
  (t) => [
    index('system_event_createdAt_idx').on(t.createdAt),
    index('system_event_level_createdAt_idx').on(t.level, t.createdAt),
    index('system_event_source_createdAt_idx').on(t.source, t.createdAt),
    index('system_event_fingerprint_createdAt_idx').on(t.fingerprint, t.createdAt),
  ]
);

export const whatsappTenant = sqliteTable(
  'whatsapp_tenant',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    siteUrl: text('siteUrl').notNull(),
    brandName: text('brandName'),
    gowaDeviceId: text('gowaDeviceId'),
    webhookForwardUrl: text('webhookForwardUrl'),
    webhookSecret: text('webhookSecret'),
    obsidianVaultPath: text('obsidianVaultPath'),
    screeningConfigPath: text('screeningConfigPath'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [uniqueIndex('whatsapp_tenant_slug_key').on(t.slug)]
);

export const whatsappContact = sqliteTable(
  'whatsapp_contact',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    tenantId: text('tenantId')
      .notNull()
      .references(() => whatsappTenant.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    workspaceId: text('workspaceId')
      .notNull()
      .references(() => workspace.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    userId: text('userId'),
    phone: text('phone').notNull(),
    jid: text('jid'),
    displayName: text('displayName'),
    notifyPayments: integer('notifyPayments', { mode: 'boolean' }).notNull().default(true),
    notifyTierChanges: integer('notifyTierChanges', { mode: 'boolean' }).notNull().default(true),
    optedIn: integer('optedIn', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    uniqueIndex('whatsapp_contact_tenantId_workspaceId_phone_key').on(
      t.tenantId,
      t.workspaceId,
      t.phone
    ),
    index('whatsapp_contact_tenantId_idx').on(t.tenantId),
    index('whatsapp_contact_workspaceId_idx').on(t.workspaceId),
    index('whatsapp_contact_phone_idx').on(t.phone),
  ]
);

export const whatsappInbound = sqliteTable(
  'whatsapp_inbound',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    tenantId: text('tenantId').references(() => whatsappTenant.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
    workspaceId: text('workspaceId'),
    jid: text('jid').notNull(),
    body: text('body').notNull(),
    status: text('status').notNull().default('pending'),
    scheduledAt: integer('scheduledAt', { mode: 'timestamp_ms' }),
    obsidianPath: text('obsidianPath'),
    metadata: text('metadata'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    updatedAt: integer('updatedAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow)
      .$onUpdate(tsNow),
  },
  (t) => [
    index('whatsapp_inbound_tenantId_status_idx').on(t.tenantId, t.status),
    index('whatsapp_inbound_workspaceId_status_idx').on(t.workspaceId, t.status),
    index('whatsapp_inbound_jid_createdAt_idx').on(t.jid, t.createdAt),
  ]
);

export const userRelations = relations(user, ({ many, one }) => ({
  sessions: many(session),
  accounts: many(account),
  memberships: many(member),
  presets: many(preset),
  intentProfile: one(userIntentProfile, {
    fields: [user.id],
    references: [userIntentProfile.userId],
  }),
}));

export const workspaceRelations = relations(workspace, ({ many }) => ({
  members: many(member),
  packs: many(contextPack),
  whatsappContacts: many(whatsappContact),
}));

export const memberRelations = relations(member, ({ one }) => ({
  user: one(user, { fields: [member.userId], references: [user.id] }),
  workspace: one(workspace, { fields: [member.workspaceId], references: [workspace.id] }),
}));

export const contextPackRelations = relations(contextPack, ({ one, many }) => ({
  workspace: one(workspace, { fields: [contextPack.workspaceId], references: [workspace.id] }),
  files: many(generatedFile),
}));

export const generatedFileRelations = relations(generatedFile, ({ one }) => ({
  pack: one(contextPack, { fields: [generatedFile.packId], references: [contextPack.id] }),
}));

export const whatsappTenantRelations = relations(whatsappTenant, ({ many }) => ({
  contacts: many(whatsappContact),
  inbound: many(whatsappInbound),
}));

export const whatsappContactRelations = relations(whatsappContact, ({ one }) => ({
  tenant: one(whatsappTenant, {
    fields: [whatsappContact.tenantId],
    references: [whatsappTenant.id],
  }),
  workspace: one(workspace, {
    fields: [whatsappContact.workspaceId],
    references: [workspace.id],
  }),
}));

export const whatsappInboundRelations = relations(whatsappInbound, ({ one }) => ({
  tenant: one(whatsappTenant, {
    fields: [whatsappInbound.tenantId],
    references: [whatsappTenant.id],
  }),
}));

export const previewDeployment = sqliteTable(
  'preview_deployment',
  {
    id: text('id').primaryKey().$defaultFn(newId),
    workspaceId: text('workspaceId'),
    sessionKey: text('sessionKey'),
    projectName: text('projectName').notNull(),
    slug: text('slug').notNull(),
    port: integer('port').notNull().default(0),
    previewUrl: text('previewUrl').notNull(),
    transport: text('transport').notNull().default('hosted'),
    sizeBytes: integer('sizeBytes').notNull(),
    htmlContent: text('htmlContent'),
    status: text('status').notNull().default('active'),
    errorMessage: text('errorMessage'),
    createdAt: integer('createdAt', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`)
      .$defaultFn(tsNow),
    expiresAt: integer('expiresAt', { mode: 'timestamp_ms' }).notNull(),
    stoppedAt: integer('stoppedAt', { mode: 'timestamp_ms' }),
  },
  (t) => [
    uniqueIndex('preview_deployment_slug_key').on(t.slug),
    index('preview_deployment_workspaceId_createdAt_idx').on(t.workspaceId, t.createdAt),
    index('preview_deployment_sessionKey_createdAt_idx').on(t.sessionKey, t.createdAt),
    index('preview_deployment_status_expiresAt_idx').on(t.status, t.expiresAt),
  ]
);

export const schema = {
  user,
  session,
  account,
  verification,
  workspace,
  member,
  contextPack,
  generatedFile,
  preset,
  learningFeedback,
  userIntentProfile,
  handoverSession,
  generationLog,
  docPage,
  changelogEntry,
  systemEvent,
  whatsappTenant,
  whatsappContact,
  whatsappInbound,
  previewDeployment,
  userRelations,
  workspaceRelations,
  memberRelations,
  contextPackRelations,
  generatedFileRelations,
  whatsappTenantRelations,
  whatsappContactRelations,
  whatsappInboundRelations,
};
