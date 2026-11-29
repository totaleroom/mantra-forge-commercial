import { Hono } from "hono";
import { prisma } from "../auth.js";
import { authMiddleware } from "../middleware/auth.js";
import { enqueueWrite } from "../lib/concurrency/writeQueue.js";

export const presetsRouter = new Hono<{ Variables: { user: any } }>();

const GLOBAL_DEFAULT_PRESETS = [
  {
    id: "global-ai-saas",
    name: "✨ AI SaaS (PostgreSQL + Vercel AI SDK)",
    mode: "app",
    tags: {
      scale: ["Prototype"],
      appType: ["SaaS"],
      money: ["Subscription"],
      database: ["PostgreSQL"],
      backend: ["Next.js API Routes"],
      auth: ["Better Auth"],
      aiFrame: ["Vercel AI SDK"],
      caching: ["None"],
      apiProto: ["REST API"],
      stateMgmt: ["Zustand"],
      frontend: ["Next.js + TS"]
    },
    monorepo: "no",
    vpsRam: "4GB",
    extApis: "Stripe, OpenAI",
    isGlobal: true
  },
  {
    id: "global-agent-mcp",
    name: "🤖 AI Agent (Hono + MCP Server)",
    mode: "agent",
    tags: {
      scale: ["Prototype"],
      appType: ["Dev Tool"],
      money: ["Free / OSS"],
      database: ["SQLite"],
      backend: ["Hono"],
      auth: ["No Auth"],
      aiFrame: ["Ollama (Local)"],
      caching: ["None"],
      apiProto: ["REST API"],
      stateMgmt: ["React Context"],
      frontend: ["React + Vite"]
    },
    monorepo: "no",
    vpsRam: "8GB",
    extApis: "Ollama, Anthropic",
    isGlobal: true
  },
  {
    id: "global-micro-app",
    name: "⚡ Lightweight Micro App (SQLite + Hono)",
    mode: "app",
    tags: {
      scale: ["Prototype"],
      appType: ["Micro App"],
      money: ["Free / OSS"],
      database: ["SQLite"],
      backend: ["Hono"],
      auth: ["Passkeys"],
      aiFrame: ["Direct API Call"],
      caching: ["None"],
      apiProto: ["REST API"],
      stateMgmt: ["Zustand"],
      frontend: ["React + Vite"]
    },
    monorepo: "no",
    vpsRam: "2GB",
    extApis: "none",
    isGlobal: true
  }
];

// Fetch presets
presetsRouter.get("/api/presets", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    
    const customPresets = await prisma.preset.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    const formattedCustom = customPresets.map(p => ({
      id: p.id,
      name: p.name,
      mode: p.mode,
      tags: JSON.parse(p.tags),
      monorepo: p.monorepo,
      vpsRam: p.vpsRam,
      extApis: p.extApis,
      isGlobal: false
    }));

    return c.json({ 
      presets: [...GLOBAL_DEFAULT_PRESETS, ...formattedCustom] 
    });
  } catch (err: any) {
    console.error("[Presets] Get failed:", err.message);
    return c.json({ error: `Get presets failed: ${err.message}` }, 500);
  }
});

// Save preset
presetsRouter.post("/api/presets", authMiddleware, async (c) => {
  try {
    const user = c.get("user");
    const body = await c.req.json();
    
    if (!body.name) {
      return c.json({ error: "Preset name is required" }, 400);
    }

    const preset = await enqueueWrite(() =>
      prisma.$transaction(async (tx) =>
        tx.preset.create({
          data: {
            name: body.name,
            mode: body.mode || "app",
            tags: typeof body.tags === "string" ? body.tags : JSON.stringify(body.tags || {}),
            monorepo: body.monorepo || "no",
            vpsRam: body.vpsRam || "",
            extApis: body.extApis || "",
            userId: user.id
          }
        })
      )
    );

    const formatted = {
      id: preset.id,
      name: preset.name,
      mode: preset.mode,
      tags: JSON.parse(preset.tags),
      monorepo: preset.monorepo,
      vpsRam: preset.vpsRam,
      extApis: preset.extApis,
      isGlobal: false
    };

    return c.json({ success: true, preset: formatted });
  } catch (err: any) {
    console.error("[Presets] Save failed:", err.message);
    return c.json({ error: `Save preset failed: ${err.message}` }, 500);
  }
});

// Delete preset
presetsRouter.delete("/api/presets/:id", authMiddleware, async (c) => {
  try {
    const id = c.req.param("id");
    const user = c.get("user");

    const preset = await prisma.preset.findUnique({
      where: { id }
    });

    if (!preset) {
      return c.json({ error: "Preset not found" }, 404);
    }

    if (preset.userId !== user.id) {
      return c.json({ error: "Forbidden" }, 403);
    }

    await enqueueWrite(() =>
      prisma.$transaction(async (tx) => tx.preset.delete({ where: { id } }))
    );

    return c.json({ success: true });
  } catch (err: any) {
    console.error("[Presets] Delete failed:", err.message);
    return c.json({ error: `Delete preset failed: ${err.message}` }, 500);
  }
});
