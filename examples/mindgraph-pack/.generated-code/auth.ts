import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql", // Or "sqlite", matches target configuration
  }),
  emailAndPassword: {
    enabled: true,
  },
  // In a production environment, configure cookie domains, redirect URLs, and secure protocols
  advanced: {
    cookiePrefix: "mantra-auth",
    useSecureCookies: process.env.NODE_ENV === "production",
  }
});
