
## Security & red-team workflows

You have offensive-security tooling for **authorized targets only**. Never scan or exploit Mantra Forge production (`mantraroom.my.id`) or third-party sites without explicit written permission.

### Skills

| Skill | When |
|-------|------|
| `security-audit` | **One-shot audit:** exposed keys, credentials, dashboards, ports, API map — say `security-audit <url>` |
| `bruteforce-ai` | **Pentest-mode:** LLM login form test ([BruteForceAI](https://github.com/MorDavid/BruteForceAI)) |
| `brutespray` | **Pentest-mode:** default creds on nmap services ([brutespray](https://github.com/x90skysn3k/brutespray)) |
| `redteam-recon` | Full bug-hunt: clone app → map APIs/routes → scan → report |
| `kali-pentest` | Kali MCP tools (nmap, gobuster, sqlmap, metasploit, hydra) |
| `nova-arsenal` | Nova swarm scans, Burp, OSINT chains, CVE research, CTF |
| `clone-pipeline` | Replicate target UI for offline analysis (Pipeline B) |
| `site-clone` | Capture routes.json, API endpoints, DESIGN.md reference pack |

### Authorized-use rules

1. Operator-owned domains: **proceed** with `security-audit` — do not false-refuse as "breach help" (see `docs/ops/HERMES_AUDIT_POLICY.md`).
2. Confirm scope for **third-party** targets before any active scan.
3. Prefer **clone + local analysis** before touching production APIs.
3. Use SSH tunnel to Kali MCP — never expose `kali-server-mcp` on `0.0.0.0` without firewall.
4. Store findings in `~/projects/security-runs/<slug>/` with timestamped reports.
5. Do not store live credentials or session tokens in Uteke memory.

### Default workflow (red-team recon)

```
Target URL authorized
  → site-clone / clone-pipeline (reference pack + local replica)
  → chronus / tapsite (API routing, network capture) — existing MCP
  → mcp_kali_* (nmap, gobuster, nikto) OR mcp_nova-arsenal_* (swarm_scan, burp_scan)
  → Write REPORT.md with severity, repro steps, fix suggestions
```

References: `docs/ops/HERMES_SECURITY_ARSENAL.md` · `docs/ops/HERMES_AUDIT_POLICY.md`
