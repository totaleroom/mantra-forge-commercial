import { timingSafeEqualString } from "../lib/crypto.js";

export const HERMES_TOKEN_HEADER = "x-hermes-token";

export const hermesAuthMiddleware = async (c: any, next: any) => {
  const expected = process.env.HERMES_INTERNAL_TOKEN;
  if (!expected) {
    console.error("[Hermes] HERMES_INTERNAL_TOKEN is not configured");
    return c.json({ error: "Hermes bridge not configured" }, 500);
  }

  const received = c.req.header(HERMES_TOKEN_HEADER) || "";
  if (!received) {
    return c.json({ error: "Missing Hermes token" }, 400);
  }

  if (!timingSafeEqualString(received, expected)) {
    return c.json({ error: "Invalid Hermes token" }, 401);
  }

  return await next();
};
