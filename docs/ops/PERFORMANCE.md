# Performance runbook

## Nginx gzip (production VPS)

Apply `scripts/nginx-gzip-snippet.conf` inside the `server { }` block for `mantraroom.my.id`:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Verify:

```bash
curl -sI -H 'Accept-Encoding: gzip' https://mantraroom.my.id/assets/index-*.js | grep -i content-encoding
```

## Frontend bundle strategy

- Landing loads only `index` + `vendor` chunks (no CodeMirror on first paint).
- `CodeEditor` is lazy-loaded inside `ResultView` when the workspace editor opens.
- Google Fonts: Inter, Hanken Grotesk, JetBrains Mono only — loaded async via `preload` + `onload`.

## Audit

```bash
npx lighthouse https://mantraroom.my.id --only-categories=performance --form-factor=mobile
```

### Latest lab scores (2026-07-02, post gzip + bundle split)

| | Mobile | Desktop |
|---|--------|---------|
| Performance | 66 | 91 |
| LCP | 5.4 s | 1.3 s |
| CLS | 0 | 0.023 |

Session-level perf snapshots: **Settings → Monitoring → Session log → Perf snapshot**.
