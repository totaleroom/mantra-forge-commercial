import { OpenAPIGenerator } from '@orpc/openapi';
import { ORPCError, onError, os } from '@orpc/server';
import { RPCHandler } from '@orpc/server/fetch';
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4';
import { z } from 'zod';
import { isSuperAdminUser } from './lib/superadmin.js';
import {
  AdminServiceError,
  clearOldBugTraps,
  deleteAdminUser,
  getAdminTelemetry,
  getSystemDag,
  listAdminUsers,
  listBugTraps,
  updateAdminUser,
} from './services/adminService.js';
import {
  DocsServiceError,
  getDocPageBySlug,
  listChangelogEntries,
  listDocPages,
} from './services/docsService.js';
import {
  deletePackForUser,
  getPackForUser,
  listPacksForUser,
  PacksServiceError,
  savePackForUser,
  syncPackToMcpStore,
} from './services/packsService.js';
import {
  listHostedPreviews,
  PreviewsServiceError,
  publishHostedPreview,
  stopHostedPreview,
} from './services/previewsService.js';

export interface SessionUserContext {
  id: string;
  email?: string | null;
  name?: string | null;
  role?: string | null;
  accountStatus?: string | null;
  subscriptionTier?: string | null;
  memberType?: string | null;
}

export interface OrpcContext {
  user: SessionUserContext | null;
  requestUrl: string;
}

const base = os.$context<OrpcContext>();
const publicProcedure = base;

const authedProcedure = base.use(async ({ context, next }) => {
  if (!context.user?.id) {
    throw new ORPCError('UNAUTHORIZED', { message: 'Authentication required.' });
  }
  const status = String(context.user.accountStatus || 'active').toLowerCase();
  if (!isSuperAdminUser(context.user) && status !== 'active') {
    throw new ORPCError('FORBIDDEN', {
      message: 'Account is pending activation or suspended.',
    });
  }
  return next({ context: { ...context, user: context.user } });
});

const adminProcedure = authedProcedure.use(async ({ context, next }) => {
  if (!isSuperAdminUser(context.user)) {
    throw new ORPCError('FORBIDDEN', { message: 'Superadmin role required.' });
  }
  return next({ context });
});

export const orpcRouter = {
  health: {
    get: publicProcedure.route({ method: 'GET', path: '/health' }).handler(() => ({
      status: 'ok' as const,
      version: '3.0.0',
      app: 'Mantra Forge',
      stack: 'bun+hono+orpc+tanstack-start+drizzle-sqlite',
      timestamp: new Date().toISOString(),
    })),
  },

  packs: {
    list: publicProcedure
      .route({ method: 'GET', path: '/packs' })
      .input(z.object({ workspaceId: z.string().optional() }).optional())
      .handler(({ context, input }) => {
        if (!context.user?.id) return { packs: [] };
        const status = String(context.user.accountStatus || 'active').toLowerCase();
        if (!isSuperAdminUser(context.user) && status !== 'active') {
          throw new ORPCError('FORBIDDEN', { message: 'Account not active.' });
        }
        return { packs: listPacksForUser(context.user.id, input?.workspaceId || '') };
      }),

    get: authedProcedure
      .route({ method: 'GET', path: '/packs/{id}' })
      .input(z.object({ id: z.string().min(1) }))
      .handler(({ context, input }) => {
        try {
          return { pack: getPackForUser(context.user.id, input.id) };
        } catch (err) {
          if (err instanceof PacksServiceError) {
            throw new ORPCError('FORBIDDEN', { message: err.message });
          }
          throw err;
        }
      }),

    save: authedProcedure
      .route({ method: 'POST', path: '/packs' })
      .input(
        z.object({
          workspaceId: z.string().optional(),
          projectName: z.string().optional(),
          oneLiner: z.string().optional(),
          mode: z.string().optional(),
          idea: z.string().optional(),
          preferences: z.string().optional(),
          branch: z.string().optional(),
          files: z.record(z.string(), z.unknown()).optional(),
        })
      )
      .handler(async ({ context, input }) => {
        try {
          const pack = await savePackForUser(context.user, input);
          return { pack };
        } catch (err) {
          if (err instanceof PacksServiceError) {
            throw new ORPCError('FORBIDDEN', { message: err.message });
          }
          throw err;
        }
      }),

    delete: authedProcedure
      .route({ method: 'DELETE', path: '/packs/{id}' })
      .input(z.object({ id: z.string().min(1) }))
      .handler(async ({ context, input }) => {
        try {
          await deletePackForUser(context.user.id, input.id);
          return { success: true };
        } catch (err) {
          if (err instanceof PacksServiceError) {
            throw new ORPCError('FORBIDDEN', { message: err.message });
          }
          throw err;
        }
      }),

    syncMcp: authedProcedure
      .route({ method: 'POST', path: '/packs/sync-mcp' })
      .input(
        z.object({
          packId: z.string().optional(),
          projectName: z.string().optional(),
          files: z.record(z.string(), z.string()).optional(),
          meta: z.record(z.string(), z.unknown()).optional(),
        })
      )
      .handler(({ context, input }) => {
        try {
          return syncPackToMcpStore(context.user.id, input);
        } catch (err) {
          if (err instanceof PacksServiceError) {
            throw new ORPCError('FORBIDDEN', { message: err.message });
          }
          throw err;
        }
      }),
  },

  previews: {
    publish: publicProcedure
      .route({ method: 'POST', path: '/previews/publish' })
      .input(
        z.object({
          projectName: z.string().optional(),
          htmlContent: z.string().min(30),
          slug: z.string().optional(),
          workspaceId: z.string().optional(),
        })
      )
      .handler(async ({ context, input }) => {
        try {
          let origin = '';
          try {
            origin = new URL(context.requestUrl).origin;
          } catch {
            origin = '';
          }
          const preview = await publishHostedPreview({
            projectName: input.projectName,
            htmlContent: input.htmlContent,
            slug: input.slug,
            workspaceId: input.workspaceId || null,
            sessionKey: context.user?.id || 'guest-demo',
            origin,
          });
          return { ok: true, preview };
        } catch (err) {
          if (err instanceof PreviewsServiceError) {
            throw new ORPCError('BAD_REQUEST', { message: err.message });
          }
          throw err;
        }
      }),

    list: publicProcedure
      .route({ method: 'GET', path: '/previews' })
      .input(z.object({ workspaceId: z.string().optional() }).optional())
      .handler(({ input }) => ({
        ok: true,
        previews: listHostedPreviews(input?.workspaceId || null),
      })),

    stop: publicProcedure
      .route({ method: 'DELETE', path: '/previews/{slug}' })
      .input(z.object({ slug: z.string().min(1) }))
      .handler(async ({ input }) => {
        try {
          return await stopHostedPreview(input.slug);
        } catch (err) {
          if (err instanceof PreviewsServiceError) {
            throw new ORPCError('NOT_FOUND', { message: err.message });
          }
          throw err;
        }
      }),
  },

  docs: {
    list: publicProcedure
      .route({ method: 'GET', path: '/docs/pages' })
      .input(
        z.object({ category: z.string().optional(), search: z.string().optional() }).optional()
      )
      .handler(async ({ context, input }) =>
        listDocPages({ user: context.user, category: input?.category, search: input?.search })
      ),

    bySlug: publicProcedure
      .route({ method: 'GET', path: '/docs/pages/{slug}' })
      .input(z.object({ slug: z.string().min(1) }))
      .handler(async ({ context, input }) => {
        try {
          const page = await getDocPageBySlug({ user: context.user, slug: input.slug });
          return { page };
        } catch (err) {
          if (err instanceof DocsServiceError) {
            throw new ORPCError(err.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', {
              message: err.message,
            });
          }
          throw err;
        }
      }),

    changelog: publicProcedure
      .route({ method: 'GET', path: '/docs/changelog' })
      .handler(async () => ({ entries: await listChangelogEntries() })),
  },

  admin: {
    stats: adminProcedure
      .route({ method: 'GET', path: '/admin/telemetry' })
      .handler(() => ({ telemetry: getAdminTelemetry() })),

    users: adminProcedure
      .route({ method: 'GET', path: '/admin/users' })
      .handler(async () => ({ success: true, ...(await listAdminUsers()) })),

    updateUserStatus: adminProcedure
      .route({ method: 'PUT', path: '/admin/users/{id}' })
      .input(
        z.object({
          id: z.string().min(1),
          role: z.enum(['member', 'admin']).optional(),
          subscriptionTier: z.enum(['free', 'pro', 'team']).optional(),
          accountStatus: z.enum(['active', 'pending', 'suspended']).optional(),
          emailVerified: z.boolean().optional(),
        })
      )
      .handler(async ({ context, input }) => {
        try {
          const user = await updateAdminUser(
            { id: context.user.id, email: context.user.email || undefined },
            input.id,
            input
          );
          return { success: true, user };
        } catch (err) {
          if (err instanceof AdminServiceError) {
            throw new ORPCError(err.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', {
              message: err.message,
            });
          }
          throw err;
        }
      }),

    deleteUser: adminProcedure
      .route({ method: 'DELETE', path: '/admin/users/{id}' })
      .input(z.object({ id: z.string().min(1) }))
      .handler(async ({ context, input }) => {
        try {
          await deleteAdminUser({ id: context.user.id }, input.id);
          return { success: true };
        } catch (err) {
          if (err instanceof AdminServiceError) {
            throw new ORPCError(err.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', {
              message: err.message,
            });
          }
          throw err;
        }
      }),

    systemDag: adminProcedure
      .route({ method: 'GET', path: '/admin/system-dag' })
      .handler(() => ({ success: true, ...getSystemDag() })),

    events: adminProcedure
      .route({ method: 'GET', path: '/admin/bug-traps' })
      .input(
        z
          .object({
            limit: z.number().int().positive().max(200).optional(),
            level: z.string().optional(),
            source: z.string().optional(),
            clearOld: z.boolean().optional(),
          })
          .optional()
      )
      .handler(async ({ input }) => {
        if (input?.clearOld) {
          await clearOldBugTraps(24);
        }
        return { success: true, ...listBugTraps(input) };
      }),
  },
};

export type AppRouter = typeof orpcRouter;

export const rpcHandler = new RPCHandler(orpcRouter, {
  interceptors: [
    onError((error) => {
      console.error('[oRPC error]', error);
    }),
  ],
});

const openApiGenerator = new OpenAPIGenerator({
  schemaConverters: [new ZodToJsonSchemaConverter()],
});

export async function generateOpenApiSpec() {
  const publicUrl = process.env.BETTER_AUTH_URL?.trim() || 'https://mantraroom.my.id';
  return openApiGenerator.generate(orpcRouter, {
    info: {
      title: 'Mantra Forge v3 API',
      version: '3.0.0',
    },
    servers: [{ url: `${publicUrl.replace(/\/+$/, '')}/rpc` }],
  });
}
