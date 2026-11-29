import { Hono } from 'hono';
import { prisma } from '../auth.js';
import { createDiagnosticJob, getJobStatus } from '../lib/aiOrchestrator.js';
import { hermesAuthMiddleware } from '../middleware/hermes.js';
import { resolveOutboundBase } from '../lib/urlGuard.js';

const app = new Hono();

// All /api/hermes/* routes require a timing-safe HERMES_INTERNAL_TOKEN.
app.use('/*', hermesAuthMiddleware);

// GET /api/hermes/health
app.get('/health', (c) => {
    return c.json({ status: 'ok', engine: 'Mantra Forge', agent: 'Hermes' });
});

// GET /api/hermes/stats
app.get('/stats', async (c) => {
    // Note: adjusting table names to match prisma schema (user, contextPack)
    const packsCount = await prisma.contextPack.count();
    const usersCount = await prisma.user.count();
    return c.json({ packs: packsCount, users: usersCount });
});

// POST /api/hermes/scaffold
app.post('/scaffold', async (c) => {
    try {
        const { name, prompt, providerId, model, apiKey, customBase } = await c.req.json();
        const limit = 8000;
        
        const systemPrompt = `You are the Hermes Scaffold Agent.
Your task is to generate complete code files for a project named "${name}" based on the user's prompt.
You MUST output each file wrapped in an XML-like block exactly like this:
<file path="path/to/file">
file contents here
</file>
Make sure to include all necessary boilerplate files (e.g. package.json, index.html, src/App.jsx, etc). Do not use markdown codeblocks inside the file tags. Output raw text.`;

        let responseText = "";
        
        // --- Borrowing LLM query logic from chatbot.ts ---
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
        if (base && !base.startsWith("http://") && !base.startsWith("https://")) base = "http://" + base;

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
            headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
            body: JSON.stringify({ model, max_tokens: limit, system: systemPrompt, messages: [{ role: "user", content: prompt }] })
          });
          const data: any = await res.json();
          if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
          responseText = data.content?.find((b: any) => b.type === "text")?.text || "";
        } else if (providerId === "gemini") {
          const key = apiKey || process.env.GEMINI_API_KEY || "";
          const geminiBase = base || "https://generativelanguage.googleapis.com/v1beta";
          const res = await fetch(`${geminiBase}/models/${encodeURIComponent(model)}:generateContent?key=${key}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\n${prompt}` }] }],
              generationConfig: { maxOutputTokens: limit }
            })
          });
          const data: any = await res.json();
          if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
          responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        } else if (openAiStyleProviders.includes(providerId) || base) {
          const openAiBase = base || "https://api.openai.com/v1";
          const key = apiKey || (providerId === "openai" ? process.env.OPENAI_API_KEY : "");
          const headers: Record<string, string> = { "Content-Type": "application/json", "Authorization": `Bearer ${key}` };
          
          const res = await fetch(`${openAiBase}/chat/completions`, {
            method: "POST", headers,
            body: JSON.stringify({
              model, max_tokens: limit, stream: false,
              messages: [{ role: "system", content: systemPrompt }, { role: "user", content: prompt }]
            })
          });
          const data: any = await res.json();
          if (!res.ok) throw new Error(data.error?.message || data.message || `HTTP ${res.status}`);
          responseText = data.choices?.[0]?.message?.content || "";
        } else {
          throw new Error(`Unsupported provider: ${providerId}`);
        }

        // --- File Parsing ---
        const fileRegex = /<file path="([^"]+)">([\s\S]*?)<\/file>/g;
        let match;
        const createdFiles = [];
        const fileContentsMap: Record<string, string> = {};
        
        while ((match = fileRegex.exec(responseText)) !== null) {
            const filePath = match[1];
            const fileContent = match[2].trim();
            fileContentsMap[filePath] = fileContent;
            createdFiles.push(filePath);
        }

        if (createdFiles.length === 0) {
            return c.json({ error: "No files generated by the AI." }, 500);
        }

        return c.json({ 
            message: `Successfully generated ${createdFiles.length} files.`,
            files: createdFiles,
            fileContents: fileContentsMap
        });
    } catch (err: any) {
        console.error("[Scaffold Error]:", err);
        return c.json({ error: "Scaffold generation failed" }, 500);
    }
});

// POST /api/hermes/diagnostics - Trigger static / bot / all diagnostics
app.post('/diagnostics', async (c) => {
    try {
        const { type, targetUrl, duration, prompt, aiModel } = await c.req.json();
        const jobId = createDiagnosticJob(type || 'all', {
            targetUrl,
            duration,
            prompt,
            aiModel,
        });
        return c.json({ success: true, jobId, message: 'Diagnostics job queued in background via Hermes.' });
    } catch (err: any) {
        console.error("[Hermes Diagnostics] Error:", err.message);
        return c.json({ error: "Failed to queue diagnostics job" }, 500);
    }
});

// GET /api/hermes/diagnostics/:jobId - Check specific run status
app.get('/diagnostics/:jobId', (c) => {
    const jobId = c.req.param('jobId');
    const job = getJobStatus(jobId);
    if (!job) {
        return c.json({ error: 'Job not found' }, 404);
    }
    return c.json({ success: true, job });
});

export default app;
