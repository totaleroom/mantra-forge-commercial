import { Hono } from 'hono';
import { auth } from '../auth.js';
import { isSuperAdminUser } from '../lib/superadmin.js';
import { authMiddleware } from '../middleware/auth.js';
import {
  deletePackForUser,
  getPackForUser,
  listPacksForUser,
  PacksServiceError,
  savePackForUser,
  syncPackToMcpStore,
} from '../services/packsService.js';

export const packsRouter = new Hono<{ Variables: { user: any } }>();

packsRouter.get('/api/packs', async (c) => {
  let currentUser: any = null;
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    if (session?.user) currentUser = session.user;
  } catch {
    // Unauthenticated returns empty array
  }

  if (!currentUser?.id) {
    return c.json({ packs: [] });
  }

  const accountStatus = String(currentUser.accountStatus || 'active').toLowerCase();
  if (!isSuperAdminUser(currentUser) && accountStatus !== 'active') {
    return c.json(
      {
        error:
          accountStatus === 'pending'
            ? 'Akun Anda sedang menunggu aktivasi oleh Admin.'
            : 'Akun Anda sedang ditangguhkan. Hubungi Admin untuk aktivasi kembali.',
        code: 'ACCOUNT_NOT_ACTIVE',
        accountStatus,
      },
      403
    );
  }

  const requestedWorkspace = c.req.query('workspaceId') || '';
  const packs = listPacksForUser(currentUser.id, requestedWorkspace);
  return c.json({ packs });
});

packsRouter.get('/api/packs/:id', authMiddleware, async (c) => {
  const currentUser = c.get('user');
  try {
    const pack = getPackForUser(currentUser.id, c.req.param('id'));
    return c.json({ pack });
  } catch (err: unknown) {
    if (err instanceof PacksServiceError) {
      return c.json({ error: err.message }, err.status as 403);
    }
    return c.json({ error: 'Forbidden or Not Found' }, 403);
  }
});

packsRouter.post('/api/packs', authMiddleware, async (c) => {
  const currentUser = c.get('user');
  try {
    const body = await c.req.json<Record<string, any>>();
    const pack = await savePackForUser(currentUser, body);
    return c.json({ pack });
  } catch (err: unknown) {
    if (err instanceof PacksServiceError) {
      return c.json({ error: err.message }, err.status as 403);
    }
    return c.json({ error: err instanceof Error ? err.message : 'Failed to save pack' }, 400);
  }
});

packsRouter.post('/api/packs/sync-mcp', authMiddleware, async (c) => {
  const currentUser = c.get('user');
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      packId?: string;
      projectName?: string;
      files?: Record<string, string>;
      meta?: Record<string, unknown>;
    };
    const res = syncPackToMcpStore(currentUser.id, body);
    return c.json(res);
  } catch (err: unknown) {
    if (err instanceof PacksServiceError) {
      return c.json({ error: err.message }, err.status as 403);
    }
    return c.json({ error: err instanceof Error ? err.message : 'Failed to sync MCP pack' }, 400);
  }
});

packsRouter.delete('/api/packs/:id', authMiddleware, async (c) => {
  const currentUser = c.get('user');
  try {
    await deletePackForUser(currentUser.id, c.req.param('id'));
    return c.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof PacksServiceError) {
      return c.json({ error: err.message }, err.status as 403);
    }
    return c.json({ error: 'Forbidden or Not Found' }, 403);
  }
});
