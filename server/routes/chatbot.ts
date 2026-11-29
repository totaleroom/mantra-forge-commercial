import { Hono } from "hono";
import { authMiddleware } from "../middleware/auth.js";
import { streamText } from "hono/streaming";
import { resolveOutboundBase } from "../lib/urlGuard.js";

export const chatbotRouter = new Hono();

// When ENABLE_LOCAL_AGENT_TAKEOVER=true and apiKey=LOCAL_AGENT_TAKEOVER, the server
// writes each LLM request to node_modules/.agents/request_<id>.json and polls for
// response_<id>.json so an external agent can power the BYOK pipeline without keys.
const LOCAL_AGENT_TAKEOVER_ENABLED = process.env.ENABLE_LOCAL_AGENT_TAKEOVER === "true";
const LOCAL_AGENT_TAKEOVER_TIMEOUT_MS = 10 * 60 * 1000;
const LOCAL_AGENT_POLL_INTERVAL_MS = 1000;

async function runLocalAgentTakeover(
  c: any,
  systemPrompt: string,
  userPrompt: string,
  maxTokens: number
) {
  const fs = await import("fs/promises");
  const path = await import("path");
  const dir = path.join(process.cwd(), "node_modules", ".agents");
  await fs.mkdir(dir, { recursive: true });

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const reqPath = path.join(dir, `request_${id}.json`);
  const resPath = path.join(dir, `response_${id}.json`);

  await fs.writeFile(
    reqPath,
    JSON.stringify({ id, systemPrompt, userPrompt, maxTokens }, null, 2)
  );

  const deadline = Date.now() + LOCAL_AGENT_TAKEOVER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((resolve) =>
      setTimeout(resolve, LOCAL_AGENT_POLL_INTERVAL_MS)
    );
    try {
      const resContent = await fs.readFile(resPath, "utf-8");
      const parsed = JSON.parse(resContent);
      if (parsed.response !== undefined) {
        try { await fs.unlink(reqPath); } catch (_e) {}
        try { await fs.unlink(resPath); } catch (_e) {}
        const responseText: string = parsed.response || "";
        return streamText(c, async (stream) => {
          await stream.write(responseText);
        });
      }
    } catch (_e) {
      // response file not yet written — keep polling
    }
  }

  try { await fs.unlink(reqPath); } catch (_e) {}
  return c.json({ error: "Local agent takeover timeout (10 min)" }, 504);
}

chatbotRouter.post("/api/chatbot/query", authMiddleware, async (c) => {
  try {
    const { providerId, model, apiKey, customBase, systemPrompt, userPrompt, maxTokens, temperature } = await c.req.json();

    const temp = typeof temperature === "number" && Number.isFinite(temperature)
      ? Math.min(2, Math.max(0, temperature))
      : undefined;

    if (LOCAL_AGENT_TAKEOVER_ENABLED && apiKey === "LOCAL_AGENT_TAKEOVER") {
      return await runLocalAgentTakeover(c, systemPrompt || "", userPrompt || "", maxTokens || 8000);
    }

    // Legacy Ayu intercept (fixed filenames for the Ayu Architect modal).
    if (systemPrompt && systemPrompt.includes("Ayu") && apiKey === "LOCAL_AGENT_TAKEOVER") {
      const fs = await import("fs/promises");
      const path = await import("path");
      const reqPath = path.join(process.cwd(), "node_modules", ".agents", "ayu_request.json");
      const resPath = path.join(process.cwd(), "node_modules", ".agents", "ayu_response.json");
      
      await fs.mkdir(path.dirname(reqPath), { recursive: true });
      try { await fs.unlink(resPath); } catch (_e) {}
      
      await fs.writeFile(reqPath, JSON.stringify({ systemPrompt, userPrompt }, null, 2));
      
      let responseText = "";
      for (let i = 0; i < 120; i++) {
        await new Promise(resolve => setTimeout(resolve, 500));
        try {
          const resContent = await fs.readFile(resPath, "utf-8");
          const parsed = JSON.parse(resContent);
          responseText = parsed.response || "";
          try { await fs.unlink(reqPath); } catch (_e) {}
          try { await fs.unlink(resPath); } catch (_e) {}
          break;
        } catch (_e) {}
      }
      
      if (!responseText) {
        return c.json({ error: "Ayu is thinking too long. Please try again." }, 504);
      }
      return streamText(c, async (stream) => {
        await stream.write(responseText);
      });
    }

    const limit = maxTokens || 8192;

    const openAiStyleProviders = ["openai", "groq", "openrouter", "mistral", "together", "perplexity", "opencode", "commandcode", "genfity", "sumopod", "custom"];
    
    const providerBases: Record<string, string> = {
      openai: "https://api.openai.com/v1",
      groq: "https://api.groq.com/openai/v1",
      openrouter: "https://openrouter.ai/api/v1",
      mistral: "https://api.mistral.ai/v1",
      together: "https://api.together.xyz/v1",
      perplexity: "https://api.perplexity.ai",
      opencode: "https://opencode.ai/zen/go/v1",
      commandcode: "https://api.commandcode.ai/provider/v1",
      genfity: "https://api.genfity.com/v1",
      sumopod: "https://ai.sumopod.com/v1",
    };

    let base = customBase || providerBases[providerId] || "";
    if (base && !base.startsWith("http://") && !base.startsWith("https://")) {
      base = "http://" + base;
    }

    if (customBase || providerId === "custom") {
      const safe = resolveOutboundBase(base);
      if (!safe.ok) {
        return c.json({ error: "Invalid or blocked API base URL" }, 400);
      }
      base = safe.base;
    }

    if (providerId === "anthropic") {
      const anthropicBase = base || "https://api.anthropic.com/v1";
      const key = apiKey || process.env.ANTHROPIC_API_KEY || "";
      const res = await fetch(`${anthropicBase}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model,
          max_tokens: limit,
          ...(temp !== undefined ? { temperature: temp } : {}),
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }]
        })
      });
      const data: any = await res.json();
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
      const text = data.content?.find((b: any) => b.type === "text")?.text || "";
      return streamText(c, async (stream) => {
        await stream.write(text);
      });
    } else if (providerId === "gemini") {
      const key = apiKey || process.env.GEMINI_API_KEY || "";
      const geminiBase = base || "https://generativelanguage.googleapis.com/v1beta";
      const res = await fetch(`${geminiBase}/models/${encodeURIComponent(model)}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: {
            maxOutputTokens: limit,
            ...(temp !== undefined ? { temperature: temp } : {}),
          }
        })
      });
      const data: any = await res.json();
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return streamText(c, async (stream) => {
        await stream.write(text);
      });
    } else if (openAiStyleProviders.includes(providerId) || base) {
      const openAiBase = base || "https://api.openai.com/v1";
      const key = apiKey || (providerId === "openai" ? process.env.OPENAI_API_KEY : "");
      
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      };
      
      if (providerId === "openrouter") {
        headers["HTTP-Referer"] = "https://mantra.app";
        headers["X-Title"] = "MANTRA";
      }

      const res = await fetch(`${openAiBase}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          max_tokens: limit,
          stream: true,
          ...(temp !== undefined ? { temperature: temp } : {}),
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ]
        })
      });
      
      if (!res.ok) {
         const errorText = await res.text();
         throw new Error(`HTTP ${res.status} - ${errorText}`);
      }

      if (!res.body) throw new Error('No response body from upstream LLM');

      return streamText(c, async (stream) => {
        const reader = res.body!.getReader();
        const decoder = new TextDecoder("utf-8");
        let done = false;
        let buffer = "";

        while (!done) {
          const { value, done: doneReading } = await reader.read();
          done = doneReading;
          if (value) {
            buffer += decoder.decode(value, { stream: !done });
            const lines = buffer.split('\n');
            // Keep the last incomplete line in the buffer
            buffer = lines.pop() || "";
            
            for (const line of lines) {
              if (line.trim() === "") continue;
              if (line.startsWith("data: ")) {
                const dataStr = line.replace("data: ", "").trim();
                if (dataStr === "[DONE]") {
                  done = true;
                  break;
                }
                try {
                  const parsed = JSON.parse(dataStr);
                  const content = parsed.choices?.[0]?.delta?.content;
                  if (content) {
                    await stream.write(content);
                  }
                } catch (_e) {
                  // Ignore JSON parse errors for incomplete chunks
                }
              }
            }
          }
        }
      });
    } else {
      throw new Error(`Unsupported chatbot provider: ${providerId}`);
    }

  } catch (err: any) {
    console.error("[Chatbot Proxy] Error:", err.message);
    return c.json({ error: err.message || "Failed to query assistant" }, 500);
  }
});
