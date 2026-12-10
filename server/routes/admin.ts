import { Hono } from 'hono';
import { adminTelemetryRouter } from './admin/telemetryRoutes.js';
import { adminOpsRouter } from './admin/opsRoutes.js';
import { adminUsersRouter } from './admin/usersRoutes.js';

export {
  loadPrompts,
  loadDevFlags,
  saveDevFlags,
  recordServerBootEvent,
} from './admin/configStore.js';

export const adminRouter = new Hono<{ Variables: { user: any } }>();

adminRouter.route('/', adminTelemetryRouter);
adminRouter.route('/', adminOpsRouter);
adminRouter.route('/', adminUsersRouter);
