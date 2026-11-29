# Phase 01 — Database

## Goal
Implement schema for **PostgreSQL** entities: Tenant, User, Contact, Conversation, Message, KnowledgeDocument — per `.agent/data/schema.md`.

## Tasks
- [ ] Update `prisma/schema.prisma` from `.agent/data/schema.md`
- [ ] `npx prisma generate` then `npx prisma db push`
- [ ] Add seed script if `.agent/data/seed.md` exists
- [ ] Multi-tenant: ensure workspaceId filter + index on tenant entities

## Exit criteria (machine-checkable)
- [ ] Run: `npx prisma generate` → schema/client generated without error
- [ ] Run: `npx prisma db push` → schema applied to database
- [ ] Run: a one-off query against every blueprint entity → returns rows (empty ok)
- Fallback: ORM client instantiates without throwing