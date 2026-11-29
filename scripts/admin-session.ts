import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const emailArg = process.argv.find(arg => arg.startsWith("--email="));
  const email = emailArg ? emailArg.split("=")[1] : null;

  if (!email) {
    console.error("❌ Error: Please specify user email using --email=<email>");
    process.exit(1);
  }

  try {
    // 1. Verify user exists
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      console.error(`❌ Error: User with email '${email}' not found in database.`);
      process.exit(1);
    }

    // 2. Generate a secure session token
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

    // 3. Create session in database
    const _session = await prisma.session.create({
      data: {
        token,
        userId: user.id,
        expiresAt,
        ipAddress: "127.0.0.1",
        userAgent: "Mantra-Forge CLI Override",
      },
    });

    // 4. Calculate HMAC signature for the session cookie compatibility
    const secret = process.env.BETTER_AUTH_SECRET || "dev-only-insecure-fallback-key-32chars";
    const hmac = crypto.createHmac("sha256", secret);
    hmac.update(token);
    const signature = hmac.digest("base64");
    const signedToken = `${token}.${signature}`;

    // 5. Print login URL
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const loginUrl = `${frontendUrl}/?session_token=${encodeURIComponent(signedToken)}`;
    
    console.log("\n==================================================");
    console.log("🔑 SUPERADMIN BYPASS SESSION SUCCESSFULLY CREATED!");
    console.log("==================================================");
    console.log(`User:  ${user.name || "Unnamed"} (${user.email})`);
    console.log(`Token: ${token}`);
    console.log(`Expiry: ${expiresAt.toLocaleString()}`);
    console.log("--------------------------------------------------");
    console.log("Paste the following URL into your browser to log in directly:");
    console.log(`👉 \x1b[36m%s\x1b[0m`, loginUrl);
    console.log("==================================================\n");

  } catch (error: any) {
    console.error("❌ Exception during session generation:", error.message || error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
