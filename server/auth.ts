import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import { dash } from "@better-auth/infra";
import { devStore } from "./lib/dev-store.js";
import nodemailer from "nodemailer";

dotenv.config({ quiet: true });

export const prisma = new PrismaClient();

// SQLite concurrency tuning (run once at boot). WAL gives 1 writer + many
// concurrent readers, directly relaxing read serialization; busy_timeout is a
// secondary backstop while the WriteQueue is the primary SQLITE_BUSY defense.
// Guarded so it never throws (WAL may already be active, or the provider may
// reject PRAGMA) and idempotent across module reloads.
let sqlitePragmasApplied = false;
export async function applySqlitePragmas(): Promise<void> {
  if (sqlitePragmasApplied) return;
  sqlitePragmasApplied = true;
  try {
    // busy_timeout first so concurrent readers/writers wait cleanly before WAL switch
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000");
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  } catch (err: any) {
    sqlitePragmasApplied = false;
    console.warn(`[DB] SQLite pragma setup skipped: ${err?.message || err}`);
  }
}

// Helper function to send emails via standard SMTP using Nodemailer
const sendEmail = async ({ to, subject, html }: { to: string; subject: string; html: string }) => {
  const fromEmail = process.env.EMAIL_FROM || "AI Context Forge <onboarding@resend.dev>";
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn(`\n[Mailbox Offline] SMTP credentials missing. Email would be sent to: ${to}`);
    console.warn(`[Subject] ${subject}`);
    const link = html.match(/href="([^"]+)"/)?.[1] || "";
    console.warn(`[Action Link] ${link}\n`);
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465, // true for 465, false for other ports
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: fromEmail,
      to,
      subject,
      html,
    });
    console.log(`[Mailbox Success] Email successfully sent to ${to} via SMTP`);
  } catch (err: any) {
    console.error(`[Mailbox Exception] Error connecting to SMTP server:`, err.message);
  }
};

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "member"
      },
      subscriptionTier: {
        type: "string",
        required: false,
        defaultValue: "free"
      },
      subscriptionStatus: {
        type: "string",
        required: false,
        defaultValue: "active"
      },
      memberType: {
        type: "string",
        required: false,
        defaultValue: "free"
      },
      mcpToken: {
        type: "string",
        required: false
      }
    }
  },
  trustedOrigins: (() => {
    const origins = (process.env.TRUSTED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
    const baseUrl = (process.env.BETTER_AUTH_URL || "").trim().replace(/\/$/, "");
    if (baseUrl && !origins.includes(baseUrl)) {
      origins.push(baseUrl);
    }
    if (process.env.NODE_ENV !== "production") {
      origins.push("http://localhost:5173", "http://localhost:5174");
    }
    return origins;
  })(),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    sendResetPassword: async ({ user, url }) => {
      devStore.lastResetLink = url;
      const subject = "Reset Your Password — AI Context Forge";
      const html = `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #dadada; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #ab2f00; font-family: Garamond, serif; font-size: 24px; margin-bottom: 16px;">Vibecoder — The Forge</h2>
          <p style="font-size: 14px; color: #1a1c1c; line-height: 1.6;">Hello ${user.name || "there"},</p>
          <p style="font-size: 14px; color: #5e5e5e; line-height: 1.6;">We received a request to reset your account password. Click the button below to establish a new password:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${url}" style="display: inline-block; background-color: #1a1c1c; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">Reset Password</a>
          </div>
          <p style="font-size: 12px; color: #907066; line-height: 1.6;">If you did not request this email, you can safely ignore it.</p>
        </div>
      `;
      await sendEmail({ to: user.email, subject, html });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      const subject = "Verify Your Account — AI Context Forge";
      const html = `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #dadada; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #ab2f00; font-family: Garamond, serif; font-size: 24px; margin-bottom: 16px;">Vibecoder — The Forge</h2>
          <p style="font-size: 14px; color: #1a1c1c; line-height: 1.6;">Hello ${user.name || "there"},</p>
          <p style="font-size: 14px; color: #5e5e5e; line-height: 1.6;">Welcome to AI Context Forge! Please click the button below to verify your email address and secure your account:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${url}" style="display: inline-block; background-color: #ab2f00; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px;">Verify Email Address</a>
          </div>
          <p style="font-size: 12px; color: #907066; line-height: 1.6;">Or copy and paste this link into your browser: <br/> <a href="${url}" style="color: #ab2f00;">${url}</a></p>
        </div>
      `;
      await sendEmail({ to: user.email, subject, html });
    },
  },
  socialProviders: {
    github: {
      enabled: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      clientId: process.env.GITHUB_CLIENT_ID || "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    },
  },
  secret: (() => {
    const s = process.env.BETTER_AUTH_SECRET;
    if (!s || s.includes("CHANGE_ME")) {
      console.error("\n⛔ BETTER_AUTH_SECRET is not set or uses the placeholder value.");
      console.error("   Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"\n");
      if (process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET must be set in production");
    }
    return s || "dev-only-insecure-fallback-key-32chars";
  })(),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  plugins: [
    dash()
  ]
});
