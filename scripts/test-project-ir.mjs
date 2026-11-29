#!/usr/bin/env node
/** Quick sanity check for Project IR emitters */
import { buildProjectIR, emitPrismaSchema, emitSchemaMarkdown } from '../src/lib/projectIR.js';
import { checkIRConsistency } from '../src/lib/irConsistency.js';

const meta = {
  projectName: 'MindGraph',
  isMultiTenant: true,
  entities: [
    {
      name: 'User',
      fields: [
        { name: 'email', type: 'string', isRequired: true },
        { name: 'focusModeEnabled', type: 'boolean', isRequired: true },
        { name: 'createdAt', type: 'datetime', isRequired: true },
        { name: 'updatedAt', type: 'datetime', isRequired: true },
      ],
    },
    {
      name: 'Note',
      fields: [
        { name: 'body', type: 'string', isRequired: true },
        { name: 'source', type: 'string', isRequired: true },
        { name: 'capturedAt', type: 'datetime', isRequired: true },
      ],
    },
  ],
};

const tags = { database: ['PostgreSQL', 'Prisma'], uiLibrary: ['Shadcn/UI'] };
const ir = buildProjectIR(meta, tags);
const prisma = emitPrismaSchema(ir);
const schemaMd = emitSchemaMarkdown(ir);

if (ir.tenancy !== 'user') {
  console.error('FAIL: expected user tenancy for B2C graph app, got', ir.tenancy);
  process.exit(1);
}
if (/\n\s+createdat\s+/m.test(prisma)) {
  console.error('FAIL: lowercase createdat field in prisma (should be createdAt)');
  process.exit(1);
}
if (!prisma.includes('userId')) {
  console.error('FAIL: Note model should have userId');
  process.exit(1);
}
if (!prisma.includes('workspaceId') || prisma.includes('workspaceId')) {
  // user tenancy — workspaceId should NOT be on Note
  if (/model Note[\s\S]*workspaceId/.test(prisma)) {
    console.error('FAIL: workspaceId should not be on Note for user tenancy');
    process.exit(1);
  }
}

const files = { prisma_schema: prisma, schema_md: schemaMd };
const check = checkIRConsistency(files, { ...meta, projectIR: ir }, tags);
if (!check.valid) {
  console.error('FAIL: IR self-consistency', check.detail);
  process.exit(1);
}

console.log('OK: Project IR', { tenancy: ir.tenancy, entities: ir.entities.length, usePgVector: ir.usePgVector });
