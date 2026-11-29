#!/usr/bin/env python3
"""
Hermes WhatsApp webhook handler — screening + RAG + auto-reply via GOWA.

Listens on 127.0.0.1:8091. GOWA forwards message events with HMAC signature.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import re
import subprocess
import time
import urllib.error
import urllib.request
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("wa-webhook")

# --- env ---
HOST = os.environ.get("WA_HANDLER_HOST", "127.0.0.1")
PORT = int(os.environ.get("WA_HANDLER_PORT", "8091"))
WEBHOOK_SECRET = os.environ.get("GOWA_WEBHOOK_SECRET", "secret")
GOWA_BASE = os.environ.get("GOWA_BASE_URL", "http://127.0.0.1:3080").rstrip("/")
GOWA_AUTH = os.environ.get("GOWA_BASIC_AUTH", "")  # user:pass
OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "openai/gpt-4o-mini")
UTEKE_URL = os.environ.get("UTEKE_MCP_URL", "http://127.0.0.1:8767/mcp")
UTEKE_TOKEN = os.environ.get("UTEKE_AUTH_TOKEN", "")
VAULT_PATH = Path(os.environ.get("OBSIDIAN_VAULT", "/home/hermes/vaults/mantra-wiki"))
SCREENING_PATH = Path(os.environ.get("WA_SCREENING_CONFIG", "/home/hermes/whatsapp/screening.json"))
TELEGRAM_BOT = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT = os.environ.get("TELEGRAM_HANDOFF_CHAT_ID", "")

_rate_buckets: dict[str, list[float]] = {}


def load_screening() -> dict[str, Any]:
    if SCREENING_PATH.is_file():
        return json.loads(SCREENING_PATH.read_text(encoding="utf-8"))
    return {
        "allowed_jids": [],
        "blocked_keywords": [],
        "rate_limit_per_minute": 10,
        "business_hours": {"tz": "Asia/Jakarta", "start": "00:00", "end": "23:59"},
        "outside_hours_reply": None,
        "reject_reply": None,
        "human_handoff_keywords": ["bicara manusia", "cs", "komplain"],
    }


def timing_safe_equal(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def verify_hmac(body: bytes, signature: str | None) -> bool:
    if not signature:
        return False
    expected = hmac.new(WEBHOOK_SECRET.encode(), body, hashlib.sha256).hexdigest()
    # GOWA may send raw hex or sha256= prefix
    sig = signature.removeprefix("sha256=").strip()
    return timing_safe_equal(expected, sig)


def extract_message(payload: dict[str, Any]) -> tuple[str, str, str] | None:
    """Return (jid, text, device_id) or None."""
    device_id = str(payload.get("device_id", ""))
    inner = payload.get("payload") or payload
    if not isinstance(inner, dict):
        return None
    # GOWA message shape varies by version — try common fields
    jid = (
        inner.get("from")
        or inner.get("sender")
        or inner.get("chat_id")
        or inner.get("from_jid")
        or ""
    )
    text = (
        inner.get("text")
        or inner.get("body")
        or inner.get("message")
        or ""
    )
    if isinstance(text, dict):
        text = text.get("text") or text.get("body") or ""
    text = str(text).strip()
    jid = str(jid).strip()
    if not jid or not text:
        return None
    return jid, text, device_id


def screen_message(jid: str, text: str, cfg: dict[str, Any]) -> tuple[bool, str | None]:
    """Returns (allowed, optional_auto_reply)."""
    allowed = cfg.get("allowed_jids") or []
    if allowed and jid not in allowed:
        log.info("screen: jid %s not in allowlist", jid)
        return False, cfg.get("reject_reply")

    lower = text.lower()
    for kw in cfg.get("blocked_keywords") or []:
        if kw.lower() in lower:
            log.info("screen: blocked keyword %r from %s", kw, jid)
            return False, cfg.get("reject_reply")

    # rate limit
    limit = int(cfg.get("rate_limit_per_minute") or 10)
    now = time.time()
    bucket = _rate_buckets.setdefault(jid, [])
    bucket[:] = [t for t in bucket if now - t < 60]
    if len(bucket) >= limit:
        log.info("screen: rate limit %s", jid)
        return False, "Mohon tunggu sebentar sebelum mengirim pesan lagi."
    bucket.append(now)

    # business hours
    bh = cfg.get("business_hours") or {}
    if bh.get("start") and bh.get("end"):
        tz = ZoneInfo(bh.get("tz", "Asia/Jakarta"))
        now_local = datetime.now(tz).strftime("%H:%M")
        if not (bh["start"] <= now_local <= bh["end"]):
            return True, cfg.get("outside_hours_reply")  # still process but may short-circuit reply

    return True, None


def grep_vault(query: str, max_chars: int = 4000) -> str:
    if not VAULT_PATH.is_dir():
        return ""
    wa_dir = VAULT_PATH / "WhatsApp"
    search_dirs = [wa_dir] if wa_dir.is_dir() else [VAULT_PATH]
    terms = [t for t in re.split(r"\W+", query.lower()) if len(t) > 3][:5]
    chunks: list[str] = []
    for base in search_dirs:
        for md in base.rglob("*.md"):
            try:
                content = md.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            cl = content.lower()
            if any(t in cl for t in terms) or any(t in md.name.lower() for t in terms):
                chunks.append(f"## {md.relative_to(VAULT_PATH)}\n{content[:1500]}")
            if sum(len(c) for c in chunks) > max_chars:
                break
    return "\n\n".join(chunks)[:max_chars]


def uteke_recall(query: str) -> str:
    if not UTEKE_TOKEN:
        return ""
    # Minimal JSON-RPC style MCP call — best-effort
    body = json.dumps({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": "uteke_recall",
            "arguments": {"namespace": "yura", "query": query, "limit": 5},
        },
    }).encode()
    req = urllib.request.Request(
        UTEKE_URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {UTEKE_TOKEN}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode())
            result = data.get("result") or {}
            content = result.get("content") or []
            texts = [c.get("text", "") for c in content if isinstance(c, dict)]
            return "\n".join(texts)[:3000]
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
        log.warning("uteke recall failed: %s", e)
        return ""


def rag_context(user_text: str) -> str:
    vault = grep_vault(user_text)
    mem = uteke_recall(user_text)
    parts = []
    if vault:
        parts.append("# Knowledge base (Obsidian)\n" + vault)
    if mem:
        parts.append("# Memory (Uteke)\n" + mem)
    return "\n\n".join(parts)


def generate_reply(user_text: str, context: str, jid: str) -> str:
    system = (
        "Kamu asisten CS WhatsApp yang ramah dan singkat (Bahasa Indonesia). "
        "Jawab hanya berdasarkan konteks yang diberikan. "
        "Jika tidak tahu, katakan akan menghubungkan ke tim manusia."
    )
    prompt = f"Konteks:\n{context or '(kosong)'}\n\nPertanyaan pelanggan ({jid}):\n{user_text}"
    if not OPENROUTER_KEY:
        return (
            "Terima kasih atas pesan Anda. Tim kami akan membalas segera. "
            "(LLM belum dikonfigurasi — set OPENROUTER_API_KEY)"
        )
    body = json.dumps({
        "model": OPENROUTER_MODEL,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": 500,
    }).encode()
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/chat/completions",
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {OPENROUTER_KEY}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode())
            return data["choices"][0]["message"]["content"].strip()
    except (urllib.error.URLError, KeyError, json.JSONDecodeError) as e:
        log.error("LLM error: %s", e)
        return "Maaf, sistem sedang sibuk. Silakan coba lagi nanti."


def send_whatsapp(jid: str, text: str, device_id: str = "") -> None:
    phone = jid.split("@")[0]
    payload = {"phone": phone, "message": text}
    if device_id:
        payload["device_id"] = device_id
    data = json.dumps(payload).encode()
    headers = {"Content-Type": "application/json"}
    if GOWA_AUTH:
        import base64
        headers["Authorization"] = "Basic " + base64.b64encode(GOWA_AUTH.encode()).decode()
    req = urllib.request.Request(
        f"{GOWA_BASE}/send/message",
        data=data,
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            log.info("sent to %s status=%s", jid, resp.status)
    except urllib.error.URLError as e:
        log.error("send failed: %s", e)


def notify_telegram(text: str) -> None:
    if not TELEGRAM_BOT or not TELEGRAM_CHAT:
        return
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT}/sendMessage"
    data = urllib.request.urlopen(
        urllib.request.Request(
            url,
            data=json.dumps({"chat_id": TELEGRAM_CHAT, "text": text}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        ),
        timeout=15,
    )
    data.read()


def needs_handoff(text: str, cfg: dict[str, Any]) -> bool:
    lower = text.lower()
    return any(kw in lower for kw in (cfg.get("human_handoff_keywords") or []))


class WebhookHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt: str, *args: Any) -> None:
        log.info("%s - %s", self.address_string(), fmt % args)

    def do_POST(self) -> None:
        if self.path not in ("/webhook", "/"):
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        sig = self.headers.get("X-Hub-Signature-256") or self.headers.get("X-Signature")
        if WEBHOOK_SECRET and WEBHOOK_SECRET != "secret":
            if not verify_hmac(body, sig):
                log.warning("invalid HMAC")
                self.send_error(401)
                return
        try:
            payload = json.loads(body.decode())
        except json.JSONDecodeError:
            self.send_error(400)
            return

        if payload.get("event") not in (None, "message"):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'{"ok":true}')
            return

        parsed = extract_message(payload)
        if not parsed:
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'{"ok":true,"skipped":true}')
            return

        jid, text, device_id = parsed
        cfg = load_screening()
        allowed, auto_reply = screen_message(jid, text, cfg)
        if not allowed:
            if auto_reply:
                send_whatsapp(jid, auto_reply, device_id)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'{"ok":true,"screened":true}')
            return

        if auto_reply and cfg.get("business_hours"):
            send_whatsapp(jid, auto_reply, device_id)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b'{"ok":true,"outside_hours":true}')
            return

        if needs_handoff(text, cfg):
            notify_telegram(f"🟠 WA handoff dari {jid}:\n{text[:500]}")
            send_whatsapp(
                jid,
                "Baik, saya hubungkan Anda dengan tim kami. Mohon tunggu sebentar.",
                device_id,
            )
        else:
            ctx = rag_context(text)
            reply = generate_reply(text, ctx, jid)
            send_whatsapp(jid, reply, device_id)

        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"ok":true}')

    def do_GET(self) -> None:
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"status":"ok"}')
        else:
            self.send_error(404)


def main() -> None:
    # Load .env if present
    env_file = Path(os.environ.get("WA_ENV_FILE", "/home/hermes/whatsapp/.env"))
    if env_file.is_file():
        for line in env_file.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, _, v = line.partition("=")
                os.environ.setdefault(k.strip(), v.strip())

    global WEBHOOK_SECRET, GOWA_BASE, GOWA_AUTH, OPENROUTER_KEY
    WEBHOOK_SECRET = os.environ.get("GOWA_WEBHOOK_SECRET", WEBHOOK_SECRET)
    GOWA_BASE = os.environ.get("GOWA_BASE_URL", GOWA_BASE)
    GOWA_AUTH = os.environ.get("GOWA_BASIC_AUTH", GOWA_AUTH)
    OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY", OPENROUTER_KEY)

    server = HTTPServer((HOST, PORT), WebhookHandler)
    log.info("listening on %s:%s vault=%s", HOST, PORT, VAULT_PATH)
    server.serve_forever()


if __name__ == "__main__":
    main()
