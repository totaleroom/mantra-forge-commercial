---
type: DATABASE_SPEC
project: Aura Desk
database: PostgreSQL
generated: project-ir
---

# Aura Desk — Database Schema Specification

> **IR-generated spec.** Physical source of truth: `prisma/schema.prisma`. Edit blueprint → regenerate; do not drift manually.

**Tenancy:** `workspaceId` on workspace-owned rows

## Tenant

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `name` | `String` | — |
| `slug` | `String` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## User

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `email` | `String` | — |
| `role` | `String` | — |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Contact

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `phone` | `String` | — |
| `name` | `String` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Conversation

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `status` | `String` | — |
| `unreadCount` | `Int` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Message

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `body` | `String` | — |
| `fromMe` | `Boolean` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Knowledgedocument

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `title` | `String` | — |
| `status` | `String` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Botconfig

| Column | Prisma type | Notes |
|--------|-------------|-------|
| `id` | `String` | `@id @default(cuid())` |
| `persona` | `String` | — |
| `active` | `Boolean` | — |
| `workspaceId` | `String` | Multi-tenant boundary |
| `createdAt` | `DateTime` | — |
| `updatedAt` | `DateTime` | — |

## Agent rules

- Filter queries by tenancy key (`workspaceId` or `userId`)
- Use `prisma.$transaction` for writes on SQLite
