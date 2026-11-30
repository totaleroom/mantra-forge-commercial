import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import { dash } from "@better-auth/infra";
import { devStore } from "./lib/dev-store.js";
import { resolveBetterAuthSecret, isBetterAuthSecretConfigured } from "./lib/session.js";
import nodemailer from "nodemailer";

dotenv.config({ quiet: true });

if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.startsWith("file:")) {
  process.env.DATABASE_URL = "file:./dev.db";
}

export const prisma = new PrismaClient();

// SQLite concurrency tuning (run once at boot). WAL gives 1 writer + many
// concurrent readers, directly relaxing read serialization; busy_timeout is a
// secondary backstop while the WriteQueue is the primary SQLITE_BUSY defense.
let sqlitePragmasApplied = false;
export async function applySqlitePragmas(): Promise<void> {
  if (sqlitePragmasApplied) return;
  sqlitePragmasApplied = true;
  try {
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000");
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL");
  } catch (err: any) {
    sqlitePragmasApplied = false;
    console.warn(`[DB] SQLite pragma setup skipped: ${err?.message || err}`);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Helper function to send emails via standard SMTP using Nodemailer
const sendEmail = async ({ to, subject, html }: { to: string; subject: string; html: string }) => {
  const fromEmail = process.env.EMAIL_FROM || "Mantra Forge <noreply@mantraforge.local>";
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
      secure: smtpPort === 465,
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

function computeStaticTrustedOrigins(): string[] {
  const origins = (process.env.TRUSTED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

  for (const envUrl of [
    process.env.BETTER_AUTH_URL,
    process.env.APP_URL,
    process.env.PUBLIC_SITE_URL,
    process.env.FRONTEND_URL,
  ]) {
    const clean = (envUrl || "").trim().replace(/\/$/, "");
    if (clean && !origins.includes(clean)) {
      origins.push(clean);
    }
    // AI Studio / Cloud Run pairs ais-dev-* and ais-pre-* preview origins for the same app
    if (clean.includes("://ais-dev-") && clean.endsWith(".run.app")) {
      const twin = clean.replace("://ais-dev-", "://ais-pre-");
      if (!origins.includes(twin)) origins.push(twin);
    }
  }

  if (process.env.NODE_ENV !== "production") {
    for (const devOrigin of [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:5173",
      "http://localhost:5174",
    ]) {
      if (!origins.includes(devOrigin)) origins.push(devOrigin);
    }
  }

  return origins;
}

/**
 * Dynamically trusts the incoming request's own Origin ONLY when its host matches
 * the server's Host or X-Forwarded-Host header (reverse-proxy safe for Dokploy,
 * Traefik, Nginx, Caddy, and cloud preview URLs without allowing cross-site spoofing).
 */
function resolveTrustedOriginsForRequest(request?: Request): string[] {
  const origins = computeStaticTrustedOrigins();
  if (!request) return origins;

  try {
    const origin = request.headers.get("origin");
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host")?.trim();
    if (origin) {
      const parsed = new URL(origin);
      if (host && parsed.host.toLowerCase() === host.toLowerCase() && !origins.includes(parsed.origin)) {
        origins.push(parsed.origin);
      }
      // On Cloud Run preview containers, reverse proxies may rewrite Host to localhost:3000
      if (
        process.env.K_SERVICE &&
        parsed.protocol === "https:" &&
        parsed.hostname.endsWith(".run.app") &&
        (parsed.hostname.startsWith("ais-dev-") || parsed.hostname.startsWith("ais-pre-")) &&
        !origins.includes(parsed.origin)
      ) {
        origins.push(parsed.origin);
      }
    }
  } catch {
    // Ignore malformed origin header
  }

  return origins;
}

if (!isBetterAuthSecretConfigured()) {
  console.warn(
    "[Auth] BETTER_AUTH_SECRET is not configured — using ephemeral in-memory dev secret. Set BETTER_AUTH_SECRET before deploying to production.",
  );
}

const isHttpsDeployment = Boolean(
  process.env.NODE_ENV === "production" &&
    (process.env.BETTER_AUTH_URL || "").startsWith("https://"),
);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "member",
      },
      accountStatus: {
        type: "string",
        required: false,
        defaultValue: "active",
      },
      subscriptionTier: {
        type: "string",
        required: false,
        defaultValue: "free",
      },
      subscriptionStatus: {
        type: "string",
        required: false,
        defaultValue: "active",
      },
      memberType: {
        type: "string",
        required: false,
        defaultValue: "free",
      },
      mcpToken: {
        type: "string",
        required: false,
      },
    },
  },
  trustedOrigins: (request) => resolveTrustedOriginsForRequest(request),
  advanced: {
    useSecureCookies: isHttpsDeployment,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    sendResetPassword: async ({ user, url }) => {
      devStore.lastResetLink = url;
      const safeName = escapeHtml(user.name || "Pengguna");
      const subject = "Reset Password — Mantra Forge";
      const html = `
        <div style="font-family: Inter, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e4e2df; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #FF4400; font-size: 20px; margin-bottom: 12px;">Mantra Forge</h2>
          <p style="font-size: 14px; color: #1c1b1b; line-height: 1.6;">Halo ${safeName},</p>
          <p style="font-size: 14px; color: #5e5e5e; line-height: 1.6;">Kami menerima permintaan reset password untuk akun Anda. Klik tombol berikut untuk membuat password baru:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${url}" style="display: inline-block; background-color: #FF4400; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">Reset Password</a>
          </div>
          <p style="font-size: 12px; color: #7a7672; line-height: 1.6;">Abaikan email ini jika Anda tidak meminta perubahan password.</p>
        </div>
      `;
      await sendEmail({ to: user.email, subject, html });
    },
  },
  emailVerification: {
    sendOnSignUp: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    sendVerificationEmail: async ({ user, url }) => {
      const safeName = escapeHtml(user.name || "Pengguna");
      const subject = "Verifikasi Email — Mantra Forge";
      const html = `
        <div style="font-family: Inter, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e4e2df; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #FF4400; font-size: 20px; margin-bottom: 12px;">Mantra Forge</h2>
          <p style="font-size: 14px; color: #1c1b1b; line-height: 1.6;">Halo ${safeName},</p>
          <p style="font-size: 14px; color: #5e5e5e; line-height: 1.6;">Selamat datang di Mantra Forge. Klik tombol berikut untuk memverifikasi alamat email Anda:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${url}" style="display: inline-block; background-color: #FF4400; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">Verifikasi Email</a>
          </div>
          <p style="font-size: 12px; color: #7a7672; line-height: 1.6;">Atau salin tautan berikut:<br/><a href="${url}" style="color: #FF4400;">${url}</a></p>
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
  secret: resolveBetterAuthSecret(),
  baseURL:
    process.env.BETTER_AUTH_URL ||
    process.env.APP_URL ||
    `http://localhost:${process.env.PORT || 3000}`,
  plugins: [dash()],
});
