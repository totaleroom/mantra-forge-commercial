import { isSafeUrl } from './urlGuard.js';

export interface BotLog {
  timestamp: string;
  type: 'info' | 'action' | 'error' | 'page-log';
  message: string;
}

export interface BotRunResult {
  success: boolean;
  logs: BotLog[];
  screenshotPath?: string;
  elementsClicked: number;
}

function nowStamp(): string {
  return new Date().toLocaleTimeString();
}

interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, any>;
  result?: Record<string, any>;
  error?: { message?: string };
}

async function runLightpandaCdp(
  wsUrl: string,
  targetUrl: string,
  durationMs: number,
  log: (type: BotLog['type'], message: string) => void
): Promise<{ interacted: number; cdpOk: boolean }> {
  return await new Promise((resolve) => {
    let settled = false;
    let interacted = 0;
    let nextId = 1;
    const pending = new Map<number, (msg: CdpMessage) => void>();
    const timer = setTimeout(
      () => {
        finish(interacted > 0);
      },
      Math.min(Math.max(durationMs, 2000), 12000)
    );

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      clearTimeout(timer);
      log(
        'info',
        `Lightpanda CDP unavailable (${err instanceof Error ? err.message : String(err)}); switching to HTTP diagnostic.`
      );
      resolve({ interacted: 0, cdpOk: false });
      return;
    }

    const finish = (cdpOk: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {}
      resolve({ interacted, cdpOk });
    };

    const callCdp = (method: string, params: Record<string, unknown> = {}) =>
      new Promise<CdpMessage>((res) => {
        const id = nextId++;
        pending.set(id, res);
        try {
          ws.send(JSON.stringify({ id, method, params }));
        } catch {
          pending.delete(id);
          res({ error: { message: 'WebSocket send failed' } });
        }
      });

    ws.addEventListener('error', () => {
      log('info', 'Lightpanda CDP socket unreachable; switching to HTTP diagnostic.');
      finish(false);
    });

    ws.addEventListener('message', (event) => {
      try {
        const payload = JSON.parse(String(event.data)) as CdpMessage;
        if (typeof payload.id === 'number' && pending.has(payload.id)) {
          const cb = pending.get(payload.id);
          pending.delete(payload.id);
          cb?.(payload);
          return;
        }
        if (payload.method === 'Runtime.consoleAPICalled') {
          const level = String(payload.params?.type || 'log');
          const args = Array.isArray(payload.params?.args)
            ? payload.params.args.map((a: { value?: unknown }) => String(a.value ?? '')).join(' ')
            : '';
          log(level === 'error' ? 'error' : 'page-log', `[CDP Console:${level}] ${args}`);
        } else if (payload.method === 'Runtime.exceptionThrown') {
          log('error', '[CDP Unhandled Exception] Runtime exception detected');
        }
      } catch {}
    });

    ws.addEventListener('open', () => {
      void (async () => {
        try {
          await callCdp('Page.enable');
          await callCdp('Runtime.enable');
          log('info', `Navigating Lightpanda CDP to ${targetUrl}...`);
          await callCdp('Page.navigate', { url: targetUrl });
          await new Promise((r) => setTimeout(r, 800));
          const evalRes = await callCdp('Runtime.evaluate', {
            expression:
              'document.querySelectorAll(\'button,a,[role="button"],input[type="submit"]\').length',
            returnByValue: true,
          });
          const count = Number(evalRes.result?.result?.value ?? 0);
          interacted = Number.isFinite(count) ? count : 0;
          log('action', `Lightpanda DOM scan inspected ${interacted} interactive elements.`);
          finish(true);
        } catch (err) {
          log(
            'info',
            `Lightpanda CDP session ended (${err instanceof Error ? err.message : String(err)}).`
          );
          finish(false);
        }
      })();
    });
  });
}

export async function runBotCrawl(url: string, durationMs = 8000): Promise<BotRunResult> {
  const logs: BotLog[] = [];
  const log = (type: BotLog['type'], message: string) => {
    logs.push({
      timestamp: nowStamp(),
      type,
      message,
    });
  };

  if (!isSafeUrl(url)) {
    log('error', `Blocked unsafe target URL: ${url}`);
    return { success: false, logs, elementsClicked: 0 };
  }

  const cdpUrl = process.env.LIGHTPANDA_CDP_URL?.trim();
  if (cdpUrl) {
    log('info', `Connecting to Lightpanda CDP at ${cdpUrl} for target ${url}`);
    const cdp = await runLightpandaCdp(cdpUrl, url, durationMs, log);
    if (cdp.cdpOk) {
      log('info', `Lightpanda CDP inspection complete. Elements discovered: ${cdp.interacted}.`);
      return { success: true, logs, elementsClicked: cdp.interacted };
    }
  } else {
    log('info', `LIGHTPANDA_CDP_URL unset; running safe HTTP diagnostic probe on ${url}`);
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      Math.min(Math.max(durationMs, 2000), 10000)
    );
    try {
      const res = await fetch(url, { signal: controller.signal });
      const html = await res.text();
      const clickableMatches = html.match(/<(button|a|input)\b/gi) || [];
      log(
        res.ok ? 'info' : 'error',
        `HTTP diagnostic response ${res.status} (${html.length} bytes, ${clickableMatches.length} interactive tags).`
      );
      return {
        success: res.ok,
        logs,
        elementsClicked: clickableMatches.length,
      };
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    log('error', `Diagnostic request failed: ${err instanceof Error ? err.message : String(err)}`);
    return { success: false, logs, elementsClicked: 0 };
  }
}
