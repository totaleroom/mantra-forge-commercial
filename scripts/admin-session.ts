import crypto from "crypto";
import dotenv from "dotenv";
import { eq } from "drizzle-orm";
import { db, session as sessionTable, sqlite, user as userTable } from "../server/db/index.js";

dotenv.config({ quiet: true });

async function main() {
  const emailArg = process.argv.find((arg) => arg.startsWith("--email="));
  const email = emailArg ? emailArg.split("=")[1] : null;

  if (!email) {
    console.error("❌ Error: Please specify user email using --email=<email>");
    process.exitCode = 1;
    return;
  }

  try {
    const [foundUser] = await db
      .select()
      .from(userTable)
      .where(eq(userTable.email, email))
      .limit(1);

    if (!foundUser) {
      console.error(`❌ Error: User with email '${email}' not found in database.`);
      process.exitCode = 1;
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await db.insert(sessionTable).values({
      token,
      userId: foundUser.id,
      expiresAt,
      ipAddress: "127.0.0.1",
      userAgent: "Mantra-Forge CLI Override",
    });

    const secret = process.env.BETTER_AUTH_SECRET || "dev-only-insecure-fallback-key-32chars";
    const hmac = crypto.createHmac("sha256", secret);
    hmac.update(token);
    const signature = hmac.digest("base64");
    const signedToken = `${token}.${signature}`;

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const loginUrl = `${frontendUrl}/?session_token=${encodeURIComponent(signedToken)}`;

    console.log("\n==================================================");
    console.log("🔑 SUPERADMIN BYPASS SESSION SUCCESSFULLY CREATED!");
    console.log("==================================================");
    console.log(`User:  ${foundUser.name || "Unnamed"} (${foundUser.email})`);
    console.log(`Token: ${token}`);
    console.log(`Expiry: ${expiresAt.toLocaleString()}`);
    console.log("--------------------------------------------------");
    console.log("Paste the following URL into your browser to log in directly:");
    console.log(`👉 \x1b[36m%s\x1b[0m`, loginUrl);
    console.log("==================================================\n");
  } catch (error: any) {
    console.error("❌ Exception during session generation:", error.message || error);
    process.exitCode = 1;
  } finally {
    sqlite.close();
  }
}

void main();
