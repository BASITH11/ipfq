/**
 * Admin login management (run on the server):
 *
 *   npm run admin:create                      creates the user "admin" with the default password
 *   npm run admin:reset-password              gives "admin" a new temporary password
 *   npm run admin:reset-password -- otheruser same, for another username
 *
 * After either one, the next login must choose a new password.
 */
import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { hash } from "@node-rs/argon2";
import { db, pool, schema } from "../src/db";

export const DEFAULT_PASSWORD = "ChangeMe-IPFQ-2026";
// Same settings as src/lib/auth.ts
const hashPassword = (pw: string) => hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

async function main() {
  const [cmd, nameArg] = process.argv.slice(2);
  const username = (nameArg || "admin").trim();
  const [existing] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.username, username)).limit(1);

  if (cmd === "create") {
    if (existing) {
      console.log(`The user "${username}" already exists. To set a new password use:  npm run admin:reset-password`);
      return;
    }
    await db.insert(schema.adminUsers).values({ username, passwordHash: await hashPassword(DEFAULT_PASSWORD), passwordChangedAt: null });
    console.log(`\nAdmin user created.\n\n  Address:  https://<your-site>/admin/\n  Username: ${username}\n  Password: ${DEFAULT_PASSWORD}\n\nYou will be asked to choose your own password when you first log in.\n`);
  } else if (cmd === "reset") {
    if (!existing) {
      console.log(`No user "${username}". To create the admin user use:  npm run admin:create`);
      process.exitCode = 1;
      return;
    }
    // Readable temporary password, e.g. "Temp-7KQ2-M9XA"
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const part = () => Array.from(crypto.randomBytes(4), (b) => abc[b % abc.length]).join("");
    const temp = `Temp-${part()}-${part()}`;
    await db.update(schema.adminUsers).set({ passwordHash: await hashPassword(temp), passwordChangedAt: null }).where(eq(schema.adminUsers.id, existing.id));
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));        // log out everywhere
    await db.delete(schema.loginAttempts).where(eq(schema.loginAttempts.username, username)); // lift any lockout
    console.log(`\nPassword reset for "${username}".\n\n  Temporary password: ${temp}\n\nLog in with it; you will then be asked to choose a new password.\n`);
  } else {
    console.log("Use:  npm run admin:create   or   npm run admin:reset-password [-- username]");
    process.exitCode = 1;
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
