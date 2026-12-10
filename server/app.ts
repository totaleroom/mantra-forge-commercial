import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { auth, resolveTrustedOriginsForRequest } from './auth.js';
import { handleIndexNowMiddleware, handleRobots, handleSitemap } from './lib/seo.js';
import { generateOpenApiSpec, rpcHandler, type SessionUserContext } from './orpc.js';
import { acpRouter } from './routes/acp.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { billingRouter } from './routes/billing.js';
import { byokRouter } from './routes/byok.js';
import { docsRouter } from './routes/docs.js';
import { eventsRouter } from './routes/events.js';
import { mcpRouter } from './routes/mcp-sse.js';
import { mcpStreamableRouter } from './routes/mcp-streamable.js';
import { packsRouter } from './routes/packs.js';
import { previewsRouter } from './routes/previews.js';
import { studioHarnessRouter } from './routes/studioHarness.js';
import { systemRouter } from './routes/system.js';
import { webhooksRouter } from './routes/webhooks.js';

export const apiApp = new Hono();

apiApp.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      if (!origin) return origin;
      const trusted = resolveTrustedOriginsForRequest(c.req.raw);
      return trusted.includes(origin) ? origin : '';
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'x-mcp-token', 'x-workspace-id'],
  })
);

apiApp.use(
  '/rpc/*',
  cors({
    origin: (origin, c) => {
      if (!origin) return origin;
      const trusted = resolveTrustedOriginsForRequest(c.req.raw);
      return trusted.includes(origin) ? origin : '';
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'x-workspace-id'],
  })
);

apiApp.get('/robots.txt', handleRobots);
apiApp.get('/sitemap.xml', handleSitemap);
apiApp.use('*', handleIndexNowMiddleware);

apiApp.get('/api/health', (c) =>
  c.json({
    status: 'ok',
    version: '3.0.0',
    app: 'Mantra Forge',
    stack: 'bun+hono+orpc+tanstack-start+drizzle-sqlite',
    timestamp: new Date().toISOString(),
  })
);

apiApp.get('/api/openapi.json', async (c) => {
  const spec = await generateOpenApiSpec();
  return c.json(spec);
});

apiApp.all('/rpc/*', async (c) => {
  let user: SessionUserContext | null = null;
  try {
    const session = await (auth as any).api.getSession({ headers: c.req.raw.headers });
    if (session?.user) {
      user = session.user as SessionUserContext;
    }
  } catch {
    // Public or unauthenticated call
  }

  const { matched, response } = await rpcHandler.handle(c.req.raw, {
    prefix: '/rpc',
    context: { user, requestUrl: c.req.url },
  });
  if (matched) return response;
  return c.json({ error: 'Not found' }, 404);
});

apiApp.route('/', systemRouter);
apiApp.route('/', authRouter);
apiApp.route('/', byokRouter);
apiApp.route('/', packsRouter);
apiApp.route('/', previewsRouter);
apiApp.route('/', studioHarnessRouter);
apiApp.route('/', docsRouter);
apiApp.route('/', eventsRouter);
apiApp.route('/', billingRouter);
apiApp.route('/', webhooksRouter);
apiApp.route('/', adminRouter);
apiApp.route('/', mcpRouter);
apiApp.route('/', mcpStreamableRouter);
apiApp.route('/', acpRouter);

apiApp.all('/api/*', (c) => c.json({ error: 'API route not found' }, 404));
