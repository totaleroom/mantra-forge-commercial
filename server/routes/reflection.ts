import { Hono } from "hono";
import { parseSchema } from "../../src/lib/schema-reflector.js";
import { authMiddleware } from "../middleware/auth.js";
import { isSafeUrl } from "../lib/urlGuard.js";

export const reflectionRouter = new Hono<{ Variables: { user: any } }>();

// Scrape url via Jina Reader API
reflectionRouter.post("/api/scrape", authMiddleware, async (c) => {
  try {
    const { url } = await c.req.json();
    if (!url) {
      return c.json({ error: "URL is required" }, 400);
    }
    if (!isSafeUrl(url)) {
      return c.json({ error: "URL must be a public http(s) address" }, 400);
    }

    console.log(`[Scraper] Request received for: ${url}`);

    const response = await fetch(`https://r.jina.ai/${url}`, {
      method: "GET",
      headers: {
        "Accept": "text/markdown"
      }
    });

    if (!response.ok) {
      throw new Error(`Jina Reader API returned status ${response.status}`);
    }

    let markdown = await response.text();

    if (markdown.length > 15000) {
      markdown = markdown.substring(0, 15000) + "\n\n...[Content truncated for token performance]";
    }

    return c.json({ success: true, markdown });
  } catch (err: any) {
    console.error("[Scraper] Scrape failed:", err.message);
    return c.json({ error: "Scrape failed" }, 500);
  }
});

// Reflect prisma/SQL schema
reflectionRouter.post("/api/reflect", authMiddleware, async (c) => {
  try {
    const { schema } = await c.req.json();
    if (!schema) {
      return c.json({ error: "Schema content is required" }, 400);
    }

    console.log(`[SchemaReflector] Reflecting uploaded schema...`);
    const reflection = parseSchema(schema);
    return c.json({ success: true, reflection });
  } catch (err: any) {
    console.error("[SchemaReflector] Reflection failed:", err.message);
    return c.json({ error: "Reflection failed" }, 500);
  }
});
