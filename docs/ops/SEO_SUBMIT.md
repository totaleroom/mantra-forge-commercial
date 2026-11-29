# SEO submission runbook

Production site: **https://mantraroom.my.id**

## Automated (IndexNow)

1. Set `INDEXNOW_KEY` in production `.env` (generate: `openssl rand -hex 16`).
2. Restart `mantra-forge` — key is served at `https://mantraroom.my.id/{INDEXNOW_KEY}.txt`.
3. Run:

```bash
PUBLIC_SITE_URL=https://mantraroom.my.id INDEXNOW_KEY=your_key ./scripts/seo-submit.sh
```

IndexNow notifies **Bing** and **Yandex**. Google deprecated the sitemap ping endpoint; use Search Console instead.

## Google Search Console

1. Open [Google Search Console](https://search.google.com/search-console).
2. Add property: `https://mantraroom.my.id`
3. Verify via HTML meta tag → set `VITE_GOOGLE_SITE_VERIFICATION` in `.env`, rebuild, deploy.
4. **Sitemaps** → submit: `https://mantraroom.my.id/sitemap.xml`
5. Request indexing for `/` and `/llms.txt` (URL inspection).

## Bing Webmaster Tools

1. Open [Bing Webmaster](https://www.bing.com/webmasters).
2. Add site, verify with `VITE_BING_SITE_VERIFICATION` (same rebuild flow).
3. Submit sitemap: `https://mantraroom.my.id/sitemap.xml`
4. IndexNow (above) accelerates Bing discovery.

## Live checks

```bash
curl -sI https://mantraroom.my.id/sitemap.xml
curl -s https://mantraroom.my.id/robots.txt
curl -s https://mantraroom.my.id/llms.txt | head
```

## Files

| Asset | URL |
|-------|-----|
| Sitemap | `/sitemap.xml` (dynamic) |
| Robots | `/robots.txt` (dynamic) |
| LLM manifest | `/llms.txt` |
| AI manifest | `/ai.txt` |
| Legal | `/legal/` |
