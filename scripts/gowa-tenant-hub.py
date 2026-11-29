#!/usr/bin/env python3
"""
GOWA multi-tenant webhook hub — routes inbound messages to registered SaaS products.
Reads /etc/gowa/tenants.json. Not tied to mantraroom.my.id only.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("gowa-hub")

HOST = os.environ.get("GOWA_HUB_HOST", "127.0.0.1")
PORT = int(os.environ.get("GOWA_HUB_PORT", "8092"))
CONFIG_PATH = Path(os.environ.get("GOWA_TENANTS_CONFIG", "/etc/gowa/tenants.json"))


def load_config() -> dict[str, Any]:
    if CONFIG_PATH.is_file():
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    return {
        "webhook_secret": os.environ.get("GOWA_WEBHOOK_SECRET", ""),
        "default_webhook_url": "http://127.0.0.1:3000/api/whatsapp/webhook/inbound",
        "tenants": [],
    }


def verify_hmac(body: bytes, signature: str | None, secret: str) -> bool:
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    sig = signature.removeprefix("sha256=").strip()
    return hmac.compare_digest(expected.encode(), sig.encode())


def resolve_tenant(cfg: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any] | None:
    device_id = str(payload.get("device_id", ""))
    for t in cfg.get("tenants", []):
        if t.get("device_id") and t["device_id"] == device_id:
            return t
        if t.get("gowa_device_id") and t["gowa_device_id"] == device_id:
            return t
    return None


def sign_body(body: bytes, secret: str) -> str:
    digest = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def forward(url: str, body: bytes, signature: str | None, tenant_slug: str, secret: str = "") -> int:
    headers = {
        "Content-Type": "application/json",
        "X-WhatsApp-Tenant": tenant_slug,
    }
    sig = signature or (sign_body(body, secret) if secret else None)
    if sig:
        headers["X-Hub-Signature-256"] = sig
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.status


def forward_all(urls: list[str], body: bytes, signature: str | None, tenant_slug: str, secret: str = "") -> list[tuple[str, int | str]]:
    results: list[tuple[str, int | str]] = []
    for url in urls:
        try:
            status = forward(url, body, signature, tenant_slug, secret)
            results.append((url, status))
            log.info("forwarded tenant=%s url=%s status=%s", tenant_slug, url, status)
        except urllib.error.URLError as e:
            log.error("forward failed tenant=%s url=%s: %s", tenant_slug, url, e)
            results.append((url, str(e)))
    return results


def tenant_forward_urls(tenant: dict[str, Any], cfg: dict[str, Any]) -> list[str]:
    urls: list[str] = []
    for key in ("webhook_urls", "forward_urls"):
        raw = tenant.get(key)
        if isinstance(raw, list):
            urls.extend([str(u) for u in raw if u])
    single = tenant.get("webhook_url") or tenant.get("inbound_webhook_url")
    if single:
        urls.append(str(single))
    if not urls:
        default = cfg.get("default_webhook_url")
        if default:
            urls.append(str(default))
    # dedupe preserve order
    seen: set[str] = set()
    out: list[str] = []
    for u in urls:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def is_trusted_internal(client_ip: str) -> bool:
    """Docker bridge / localhost — GoWA often omits or mismatches HMAC on internal hops."""
    if client_ip.startswith("127."):
        return True
    if client_ip.startswith("172.16.") or client_ip.startswith("172.17."):
        return True
    if client_ip.startswith("::1"):
        return True
    return False


class HubHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        log.info("%s - %s", self.address_string(), fmt % args)

    def do_POST(self) -> None:
        if self.path not in ("/hub", "/webhook", "/"):
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        sig = self.headers.get("X-Hub-Signature-256") or self.headers.get("X-Signature")
        cfg = load_config()
        secret = cfg.get("webhook_secret") or os.environ.get("GOWA_WEBHOOK_SECRET", "")
        client_ip = self.client_address[0]
        if secret and not verify_hmac(body, sig, secret):
            if is_trusted_internal(client_ip):
                log.warning(
                    "accepting unsigned/mismatched HMAC from trusted internal %s",
                    client_ip,
                )
            else:
                self.send_error(401)
                return

        try:
            payload = json.loads(body.decode())
        except json.JSONDecodeError:
            self.send_error(400)
            return

        tenant = resolve_tenant(cfg, payload)
        if tenant:
            urls = tenant_forward_urls(tenant, cfg)
            slug = tenant.get("slug", "unknown")
        else:
            urls = tenant_forward_urls({}, cfg)
            slug = "default"

        if not urls:
            self.send_error(502)
            return

        results = forward_all(urls, body, sig, slug, secret)
        ok = any(isinstance(code, int) and 200 <= code < 300 for _, code in results)
        if not ok:
            self.send_error(502)
            return

        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps({"ok": True, "tenant": slug, "forwards": results}).encode())

    def do_GET(self) -> None:
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            cfg = load_config()
            self.wfile.write(
                json.dumps({
                    "status": "ok",
                    "tenants": [t.get("slug") for t in cfg.get("tenants", [])],
                }).encode()
            )
        else:
            self.send_error(404)


def main() -> None:
    server = HTTPServer((HOST, PORT), HubHandler)
    log.info("GOWA hub on %s:%s config=%s", HOST, PORT, CONFIG_PATH)
    server.serve_forever()


if __name__ == "__main__":
    main()
