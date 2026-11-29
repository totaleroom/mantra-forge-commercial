---
name: clone-publish
description: "Publish a Pipeline B Vite clone on the Mantra Forge domain via nginx — public compare URL + QA gallery."
version: 1.0.0
author: Mantra Forge
license: MIT
platforms: [linux]
metadata:
  hermes:
    tags: [web, clone, publish, nginx, public, qa, compare, url]
    category: research
    requires_toolsets: [terminal]
    related_skills: [clone-pipeline, clone-verify]
prerequisites:
  commands: [bash, nginx, python3, npm]
---

# Clone Publish — Public URL for Side-by-Side Compare

After **Pipeline B** built `site-clones/<slug>/vite-run/app`, expose it on HTTPS so the user can open original vs clone in two browser tabs.

## Prerequisites

1. Pipeline B completed (`vite-run/app/dist/` exists)
2. Root/sudo for nginx (Hermes agent: ask operator or use `sudo` via approved channel)
3. Mantra Forge nginx site exists (e.g. `mantraroom.my.id`)

## One command

```bash
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh \
  <slug> \
  <domain> \
  <original-url>

# Example (linear.app):
sudo bash /opt/mantra-forge/scripts/publish-hermes-clone.sh \
  linear-app \
  mantraroom.my.id \
  https://linear.app
```

## What it does

1. Patches `vite.config.js`: `base: "/clone/<slug>/"` + `preview.allowedHosts` (fixes Vite 403 on public host)
2. `npm run build` + `vite preview` on `127.0.0.1:3230`
3. Writes QA gallery at `/var/www/clone-qa/<slug>/` with verification screenshots
4. Adds nginx `location /clone/<slug>/` proxy + `/clone/qa/<slug>/` static
5. `nginx -t && systemctl reload nginx`

## URLs to give user

| Page | URL pattern |
|------|-------------|
| **Clone** | `https://<domain>/clone/<slug>/` |
| **QA report** | `https://<domain>/clone/qa/<slug>/` |
| **Original** | user-provided source URL |

Live example:
- https://mantraroom.my.id/clone/linear/
- https://mantraroom.my.id/clone/qa/linear-app/

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `403 Blocked request. This host is not allowed` | Add `preview.allowedHosts: ["<domain>"]` in vite.config |
| Assets 404 under subpath | Rebuild with correct `base: "/clone/<slug>/"` |
| 502 Bad Gateway | Preview not running — `fuser -k 3230/tcp` and re-run publish |
| Preview dies on reboot | Pin with PM2: `pm2 start npm --name clone-<slug> --cwd <app> -- run preview -- --host 127.0.0.1 --port 3230` |

## Persistence (optional)

Preview via `nohup` does not survive reboot. For durable public URL:

```bash
su - hermes -c "pm2 start npm --name clone-linear --cwd ~/projects/site-clones/linear-app/vite-run/app -- run preview -- --host 127.0.0.1 --port 3230"
pm2 save
```

## Security

- Clone previews are **public** — no auth. Use only for non-sensitive marketing clones.
- Do not publish admin dashboards or apps with private data.
