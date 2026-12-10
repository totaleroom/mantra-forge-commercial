import dotenv from "dotenv";
import { count } from "drizzle-orm";
import {
  account,
  contextPack,
  db,
  generatedFile,
  member,
  preset,
  session,
  sqlite,
  user,
  userIntentProfile,
  verification,
  whatsappContact,
  workspace,
} from "../server/db/index.js";
import { enqueueWrite } from "../server/lib/concurrency/writeQueue.js";

dotenv.config({ quiet: true });

async function main() {
  const confirmed =
    process.argv.includes("--yes") || process.env.RESET_ACCOUNTS_CONFIRM === "YES";

  if (!confirmed) {
    console.log("Refusing to reset accounts without confirmation.");
    console.log("Run with --yes or RESET_ACCOUNTS_CONFIRM=YES to wipe all users and sessions:");
    console.log("  bun run db:reset-accounts -- --yes");
    process.exitCode = 1;
    return;
  }

  const deleted = await enqueueWrite(async () => {
    return db.transaction((tx) => {
      const countRow = (tbl: any) => Number(tx.select({ cnt: count() }).from(tbl).get()?.cnt ?? 0);
      const summary = {
        sessions: countRow(session),
        accounts: countRow(account),
        verifications: countRow(verification),
        members: countRow(member),
        generatedFiles: countRow(generatedFile),
        contextPacks: countRow(contextPack),
        whatsappContacts: countRow(whatsappContact),
        workspaces: countRow(workspace),
        presets: countRow(preset),
        intentProfiles: countRow(userIntentProfile),
        users: countRow(user),
      };

      tx.delete(session).run();
      tx.delete(account).run();
      tx.delete(verification).run();
      tx.delete(member).run();
      tx.delete(generatedFile).run();
      tx.delete(contextPack).run();
      tx.delete(whatsappContact).run();
      tx.delete(workspace).run();
      tx.delete(preset).run();
      tx.delete(userIntentProfile).run();
      tx.delete(user).run();

      return summary;
    });
  });

  const [row] = await db.select({ value: count() }).from(user);
  const remainingUsers = row?.value ?? 0;
  console.log("Account reset completed:", JSON.stringify({ deleted, remainingUsers }, null, 2));
}

main()
  .catch((err) => {
    console.error("Account reset failed:", err);
    process.exitCode = 1;
  })
  .finally(() => {
    sqlite.close();
  });
