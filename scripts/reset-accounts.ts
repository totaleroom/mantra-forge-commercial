import dotenv from "dotenv";
import { prisma } from "../server/auth.js";
import { enqueueWrite } from "../server/lib/dbWriteQueue.js";

dotenv.config({ quiet: true });

async function main() {
  const confirmed =
    process.argv.includes("--yes") || process.env.RESET_ACCOUNTS_CONFIRM === "YES";

  if (!confirmed) {
    console.log("Refusing to reset accounts without confirmation.");
    console.log("Run with --yes or RESET_ACCOUNTS_CONFIRM=YES to wipe all users and sessions:");
    console.log("  npm run db:reset-accounts -- --yes");
    process.exitCode = 1;
    return;
  }

  const deleted = await enqueueWrite(async () => {
    return await prisma.$transaction(async (tx) => {
      const sessions = await tx.session.deleteMany();
      const accounts = await tx.account.deleteMany();
      const verifications = await tx.verification.deleteMany();
      const members = await tx.member.deleteMany();
      const generatedFiles = await tx.generatedFile.deleteMany();
      const contextPacks = await tx.contextPack.deleteMany();
      const whatsappContacts = await tx.whatsAppContact.deleteMany();
      const workspaces = await tx.workspace.deleteMany();
      const presets = await tx.preset.deleteMany();
      const intentProfiles = await tx.userIntentProfile.deleteMany();
      const users = await tx.user.deleteMany();

      return {
        sessions: sessions.count,
        accounts: accounts.count,
        verifications: verifications.count,
        members: members.count,
        generatedFiles: generatedFiles.count,
        contextPacks: contextPacks.count,
        whatsappContacts: whatsappContacts.count,
        workspaces: workspaces.count,
        presets: presets.count,
        intentProfiles: intentProfiles.count,
        users: users.count,
      };
    });
  });

  const remainingUsers = await prisma.user.count();
  console.log("Account reset completed:", JSON.stringify({ deleted, remainingUsers }, null, 2));
}

main()
  .catch((err) => {
    console.error("Account reset failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
