import { Hono } from 'hono';
import { isSuperAdminUser } from '../../lib/superadmin.js';
import { authMiddleware } from '../../middleware/auth.js';
import {
  AdminServiceError,
  deleteAdminUser,
  deleteAdminWorkspace,
  listAdminUsers,
  listAdminWorkspaces,
  setRequireAdminActivation,
  updateAdminUser,
} from '../../services/adminService.js';

export const adminUsersRouter = new Hono<{ Variables: { user: any } }>();

function handleAdminError(c: any, err: unknown, fallback = 'Operation failed') {
  if (err instanceof AdminServiceError) {
    return c.json({ error: err.message }, err.status);
  }
  const msg = err instanceof Error ? err.message : fallback;
  return c.json({ error: msg || fallback }, 500);
}

adminUsersRouter.get('/api/admin/users', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const result = await listAdminUsers();
    return c.json({ success: true, ...result });
  } catch (err: unknown) {
    return handleAdminError(c, err);
  }
});

adminUsersRouter.put('/api/admin/users/:id', authMiddleware, async (c) => {
  const actor = c.get('user');
  if (!isSuperAdminUser(actor)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const userId = c.req.param('id');
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const updatedUser = await updateAdminUser(actor, userId, body, `/api/admin/users/${userId}`);
    return c.json({ success: true, user: updatedUser });
  } catch (err: unknown) {
    return handleAdminError(c, err, 'Failed to update user');
  }
});

adminUsersRouter.post('/api/admin/users/:id/activate', authMiddleware, async (c) => {
  const actor = c.get('user');
  if (!isSuperAdminUser(actor)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const userId = c.req.param('id');
    const updated = await updateAdminUser(
      actor,
      userId,
      { accountStatus: 'active', emailVerified: true },
      `/api/admin/users/${userId}/activate`
    );
    return c.json({ success: true, user: updated });
  } catch (err: unknown) {
    return handleAdminError(c, err, 'Failed to activate user');
  }
});

adminUsersRouter.post('/api/admin/users/:id/deactivate', authMiddleware, async (c) => {
  const actor = c.get('user');
  if (!isSuperAdminUser(actor)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const userId = c.req.param('id');
    const updated = await updateAdminUser(
      actor,
      userId,
      { accountStatus: 'suspended' },
      `/api/admin/users/${userId}/deactivate`
    );
    return c.json({ success: true, user: updated });
  } catch (err: unknown) {
    return handleAdminError(c, err, 'Failed to deactivate user');
  }
});

adminUsersRouter.patch('/api/admin/settings/activation', authMiddleware, async (c) => {
  const actor = c.get('user');
  if (!isSuperAdminUser(actor)) return c.json({ error: 'Forbidden' }, 403);
  try {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const requireAdminActivation = setRequireAdminActivation(Boolean(body?.requireAdminActivation));
    return c.json({ success: true, requireAdminActivation });
  } catch (err: unknown) {
    return handleAdminError(c, err, 'Failed to update activation policy');
  }
});

adminUsersRouter.delete('/api/admin/users/:id', authMiddleware, async (c) => {
  const actor = c.get('user');
  if (!isSuperAdminUser(actor)) return c.json({ error: 'Forbidden' }, 403);
  try {
    await deleteAdminUser(actor, c.req.param('id'));
    return c.json({ success: true });
  } catch (err: unknown) {
    return handleAdminError(c, err, 'Failed to delete user');
  }
});

adminUsersRouter.get('/api/admin/workspaces', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    const workspaces = listAdminWorkspaces();
    return c.json({ success: true, workspaces });
  } catch (err: unknown) {
    return handleAdminError(c, err);
  }
});

adminUsersRouter.delete('/api/admin/workspaces/:id', authMiddleware, async (c) => {
  if (!isSuperAdminUser(c.get('user'))) return c.json({ error: 'Forbidden' }, 403);
  try {
    await deleteAdminWorkspace(c.req.param('id'));
    return c.json({ success: true });
  } catch (err: unknown) {
    return handleAdminError(c, err);
  }
});
