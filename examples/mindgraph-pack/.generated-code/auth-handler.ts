import { Hono } from "hono";
import { auth } from "./auth";

const authRouter = new Hono();

// Mount Better-Auth handlers
authRouter.on(["POST", "GET"], "/*", (c) => {
  return auth.handler(c.req.raw);
});

export default authRouter;
