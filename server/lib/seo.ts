import type { Context } from 'hono';

const DEFAULT_SITE_URL = 'https://mantraroom.my.id';

export function getPublicSiteUrl(): string {
  const raw =
    process.env.PUBLIC_SITE_URL ||
    process.env.VITE_SITE_URL ||
    process.env.BETTER_AUTH_URL ||
    DEFAULT_SITE_URL;
  return raw.replace(/\/$/, '');
}

const PUBLIC_PATHS = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/legal/', changefreq: 'monthly', priority: '0.5' },
  { path: '/llms.txt', changefreq: 'monthly', priority: '0.8' },
  { path: '/ai.txt', changefreq: 'monthly', priority: '0.7' },
];

export function buildSitemapXml(siteUrl: string): string {
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = PUBLIC_PATHS.map(
    (p) => `  <url>
    <loc>${siteUrl}${p.path === '/' ? '/' : p.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

export function buildRobotsTxt(siteUrl: string): string {
  return `User-agent: *
Allow: /
Allow: /llms.txt
Allow: /ai.txt
Allow: /legal/

# AI & answer-engine crawlers (GEO / AEO)
User-agent: GPTBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Googlebot
Allow: /
User-agent: Anthropic-ai
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Applebot-Extended
Allow: /
User-agent: cohere-ai
Allow: /
User-agent: Omgili
Allow: /

User-agent: *
Disallow: /api/
Disallow: /admin/
Disallow: /workspace/

Sitemap: ${siteUrl}/sitemap.xml
`;
}

export function handleSitemap(c: Context) {
  const xml = buildSitemapXml(getPublicSiteUrl());
  return c.body(xml, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
}

export function handleRobots(c: Context) {
  const txt = buildRobotsTxt(getPublicSiteUrl());
  return c.body(txt, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
}

/** IndexNow key file — https://www.indexnow.org/documentation */
export async function handleIndexNowMiddleware(c: Context, next: () => Promise<void>) {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (c.req.method === 'GET' && key && c.req.path === `/${key}.txt`) {
    return c.text(key, 200, { 'Content-Type': 'text/plain; charset=utf-8' });
  }
  await next();
}

const INDEXNOW_URLS = ['/', '/legal/', '/llms.txt', '/ai.txt'];

/** Notify Bing/Yandex via IndexNow (Google uses Search Console). */
export async function submitIndexNow(
  siteUrl: string,
  key: string
): Promise<{ ok: boolean; status: number; body: string }> {
  const host = new URL(siteUrl).host;
  const urlList = INDEXNOW_URLS.map((p) => (p === '/' ? `${siteUrl}/` : `${siteUrl}${p}`));
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList }),
  });
  const body = await res.text();
  return { ok: res.ok, status: res.status, body };
}
