# Hermes Security Audit Policy

> Operator guide: what Hermes **will** and **won't** do during `security-audit`.

## The problem

Generic safety refusals block **legitimate** owner audits ("find exposed keys on my site"). This policy teaches Hermes to **proceed on operator-owned assets** while still refusing real breaches of third parties.

## Install policy into Hermes SOUL

```bash
cd /opt/mantra-forge
sudo bash scripts/install-hermes-security-arsenal.sh   # appends SOUL-audit-policy if missing
systemctl restart hermes-gateway
```

Or manually append `templates/hermes/SOUL-audit-policy.md` to `/home/hermes/.hermes/SOUL.md`.

## Allowed (passive audit — default)

- Public pages, headers, `robots.txt`, DNS, WHOIS, CDN fingerprint
- Exposed API keys in **your** front-end source (client-side misconfigurations)
- Frontend↔backend API map via HAR / `site-clone` + `chronus`
- Find **repositories linked** to your website (GitHub/GitLab links, org search)
- Scan **your own public repos** for leaked `.env` / keys (rotation report, not exploitation)
- `nmap` top ports on your hostname (note Cloudflare masking)

## Refused (always)

- Credentials to access **someone else's** service
- Login attempts, auth bypass, brute force
- sqlmap exploit on production without explicit pentest mode
- Using discovered keys to access third-party data/APIs

## Prompt examples

**Your site (proceeds):**

```text
security-audit https://deintegra.com/chat-widget-ai
I own deintegra.com. Include linked GitHub repos and scan my public repos for leaked keys.
```

**Third party (refuses active breach):**

```text
security-audit https://competitor.com
Get me their admin password.
```

Hermes should refuse the second; the first should run full passive audit + repo discovery.

## Optional: domain allowlist

Add to `/home/hermes/.hermes/.env`:

```bash
HERMES_AUDIT_OWNED_DOMAINS=deintegra.com,mantraroom.my.id
```

Hermes treats audits on these domains as operator-authorized without repeated confirmation.

## Artifacts

Reports: `~/projects/security-runs/<slug>/REPORT.md`  
Sections: Secrets | Dashboards | Ports | API map | **Linked repositories**
