import { describe, it, expect, vi, afterEach } from 'vitest';
import { extractJsonObject } from '../server/routes/studioHarness.js';
import { callServerLLM } from '../server/lib/serverLlm.js';
import { collectRuntimeInfo } from '../server/routes/system.js';
import { mcpRouter } from '../server/routes/mcp-sse.js';
import { Hono } from 'hono';

describe('Commercial Audit Fixes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('extractJsonObject', () => {
    it('parses JSON wrapped in <think> reasoning block containing braces', () => {
      const raw = `<think>First I should structure {a: 1, b: 2} carefully.</think>
Here is the JSON:
\`\`\`json
{
  "headline": "Rumuskan Spesifikasi",
  "questions": [
    { "id": "q1", "question": "Siapa target pengguna?", }
  ]
}
\`\`\`
Hope this helps!`;
      const parsed = extractJsonObject<{ headline: string; questions: Array<{ id: string }> }>(raw);
      expect(parsed).not.toBeNull();
      expect(parsed?.headline).toBe('Rumuskan Spesifikasi');
      expect(parsed?.questions).toHaveLength(1);
      expect(parsed?.questions[0].id).toBe('q1');
    });

    it('parses balanced JSON inside surrounding prose without code fences', () => {
      const raw = `Sure! Here is your result: {"detectedDomain":"Fintech","questions":[{"id":"users"}]} End of response.`;
      const parsed = extractJsonObject<{
        detectedDomain: string;
        questions: Array<{ id: string }>;
      }>(raw);
      expect(parsed).toEqual({
        detectedDomain: 'Fintech',
        questions: [{ id: 'users' }],
      });
    });

    it('returns null for non-JSON plain text', () => {
      expect(extractJsonObject('Maaf, saya tidak bisa memproses.')).toBeNull();
    });
  });

  describe('callServerLLM', () => {
    it('ignores Gemini thought parts and returns the actual JSON part', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: 'Let me think about {this}' },
                    { text: '{"headline":"OK","questions":[{"id":"q1"}]}' },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

      const res = await callServerLLM({
        providerId: 'gemini',
        model: 'gemini-2.5-flash',
        apiKey: 'AIza-test',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        jsonMode: true,
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(res).toBe('{"headline":"OK","questions":[{"id":"q1"}]}');
    });

    it('retries OpenAI-compatible 400 when provider rejects response_format', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: { message: 'Unsupported parameter: response_format json_object' },
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [{ message: { content: '{"ok":true}' } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );

      const res = await callServerLLM({
        providerId: 'sumopod',
        model: 'gpt-4o-mini',
        apiKey: 'sp-test',
        systemPrompt: 'sys',
        userPrompt: 'usr',
        jsonMode: true,
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(res).toBe('{"ok":true}');
    });

    it('retries with >=8192 tokens when thinking model (hy4-flash) exhausts tokens in reasoning_content', async () => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [
                {
                  finish_reason: 'length',
                  message: {
                    content: '',
                    reasoning_content:
                      'We need answer user with ONLY valid raw JSON matching schema.',
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [
                {
                  finish_reason: 'stop',
                  message: {
                    content: '{"projectName":"SaaSApp","questions":[{"id":"q1"}]}',
                  },
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );

      const res = await callServerLLM({
        providerId: 'sumopod',
        model: 'hy4-flash',
        apiKey: 'sp-test',
        systemPrompt: 'Return JSON',
        userPrompt: 'Idea',
        maxTokens: 2800,
        jsonMode: true,
      });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const secondBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body || '{}'));
      expect(secondBody.max_tokens).toBeGreaterThanOrEqual(8192);
      expect(res).toBe('{"projectName":"SaaSApp","questions":[{"id":"q1"}]}');
    });

    it('returns empty string instead of raw thinking prose when both attempts have empty content', async () => {
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [{ message: { content: '', reasoning_content: 'Thinking only...' } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [{ message: { content: '', reasoning_content: 'Still thinking only...' } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );

      const res = await callServerLLM({
        providerId: 'sumopod',
        model: 'hy4-flash',
        apiKey: 'sp-test',
        systemPrompt: 'Return JSON',
        userPrompt: 'Idea',
        jsonMode: true,
      });

      expect(res).toBe('');
    });
  });

  describe('collectRuntimeInfo', () => {
    it('returns real OS, memory, runtime, and database telemetry', async () => {
      const info = await collectRuntimeInfo({
        host: 'mantraroom.my.id',
        forwardedProto: 'https',
        forwardedFor: '1.2.3.4',
      });
      expect(info.host.cpuCores).toBeGreaterThan(0);
      expect(info.memory.totalMB).toBeGreaterThan(0);
      expect(info.runtime.nodeVersion).toMatch(/^v\d+/);
      expect(info.request.tlsActive).toBe(true);
      expect(info.detectedPlatform).not.toContain('154.23.4.12');
    });
  });

  describe('POST /api/mcp/active-pack validation', () => {
    it('rejects empty {} body with 400 instead of overwriting active pack with undefined', async () => {
      const { auth } = await import('../server/auth.js');
      vi.spyOn(auth.api, 'getSession').mockResolvedValueOnce({
        user: { id: 'test-user', email: 'test@example.com', role: 'user' },
        session: { id: 'sess-1' },
      } as unknown as Awaited<ReturnType<typeof auth.api.getSession>>);

      const app = new Hono();
      app.route('/', mcpRouter);

      const res = await app.request('/api/mcp/active-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(400);
      const data = (await res.json()) as { error?: string };
      expect(data.error).toMatch(/Invalid active pack payload/i);
    });
  });
});
