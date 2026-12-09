/**
 * Admin login.
 *
 * - Passwords are stored as Argon2id hashes (never in plain text).
 * - A session is a random token in an HttpOnly, SameSite=Strict cookie; the database only stores
 *   its SHA-256 hash. Sessions last 12 hours.
 * - Every admin form also carries a per-session CSRF token that is checked on the server.
 * - Brute force protection: after 5 wrong passwords for a username, or 20 from one address,
 *   within 15 minutes, logins are refused until the 15 minutes have passed.
 */
import "server-only";
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { hash, verify } from "@node-rs/argon2";
import { db, schema } from "@/db";

export const SESSION_COOKIE = "ipfq_admin";
const SESSION_HOURS = 12;
const LOCK_MINUTES = 15;
const MAX_FAILS_USER = 5;
const MAX_FAILS_IP = 20;
export const MIN_PASSWORD = 10;

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
const token = () => crypto.randomBytes(32).toString("base64url");

export const hashPassword = (pw: string) => hash(pw, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
// Used when the username doesn't exist, so a wrong username takes as long as a wrong password.
let dummyHash: Promise<string> | null = null;

export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `The password must be at least ${MIN_PASSWORD} characters long.`;
  if (pw.length > 200) return "The password is too long.";
  return null;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "local").trim().slice(0, 64);
}

/** Returns a message when this login must be refused because of too many wrong attempts. */
async function lockedOut(username: string, ip: string): Promise<string | null> {
  const since = sql`NOW() - INTERVAL ${LOCK_MINUTES} MINUTE`;
  const [u] = await db.select({ n: sql<number>`count(*)` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.username, username), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
  const [i] = await db.select({ n: sql<number>`count(*)` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.ip, ip), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
  if (Number(u.n) >= MAX_FAILS_USER || Number(i.n) >= MAX_FAILS_IP) {
    return `Too many wrong attempts. For your safety, logging in is paused for ${LOCK_MINUTES} minutes.`;
  }
  return null;
}

/** Checks the password and starts a session. Returns an error message, or null on success. */
export async function login(usernameRaw: string, password: string): Promise<string | null> {
  const username = usernameRaw.trim().slice(0, 64);
  const ip = await clientIp();
  const locked = await lockedOut(username, ip);
  if (locked) return locked;

  const [user] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.username, username)).limit(1);
  let ok = false;
  if (user) ok = await verify(user.passwordHash, password).catch(() => false);
  else { dummyHash ??= hashPassword("dummy-password-for-timing"); await verify(await dummyHash, password).catch(() => false); }

  await db.insert(schema.loginAttempts).values({ ip, username, success: ok });
  // Keep the attempts table small.
  await db.delete(schema.loginAttempts).where(lt(schema.loginAttempts.createdAt, sql`NOW() - INTERVAL 7 DAY`));
  if (!ok || !user) return "Wrong username or password.";

  await startSession(user.id);
  await db.update(schema.adminUsers).set({ lastLoginAt: new Date() }).where(eq(schema.adminUsers.id, user.id));
  return null;
}

export async function startSession(userId: number) {
  const t = token();
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.insert(schema.sessions).values({
    id: sha256(t), userId, csrfToken: token(), expiresAt,
    ip: await clientIp(), userAgent: (h.get("user-agent") ?? "").slice(0, 255),
  });
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  (await cookies()).set(SESSION_COOKIE, t, {
    httpOnly: true, sameSite: "strict", path: "/", expires: expiresAt,
    secure: process.env.NODE_ENV === "production" && !process.env.SITE_URL?.startsWith("http://"),
  });
}

export async function logout() {
  const c = await cookies();
  const t = c.get(SESSION_COOKIE)?.value;
  if (t) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha256(t)));
  c.delete(SESSION_COOKIE);
}

export type AdminSession = { userId: number; username: string; csrf: string; mustChangePassword: boolean };

/** The logged-in admin, or null. */
export async function getSession(): Promise<AdminSession | null> {
  const t = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!t || t.length > 100) return null;
  const [row] = await db.select({
    userId: schema.sessions.userId, csrf: schema.sessions.csrfToken, expiresAt: schema.sessions.expiresAt,
    username: schema.adminUsers.username, changed: schema.adminUsers.passwordChangedAt,
  }).from(schema.sessions)
    .innerJoin(schema.adminUsers, eq(schema.adminUsers.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, sha256(t))).limit(1);
  if (!row || row.expiresAt < new Date()) return null;
  return { userId: row.userId, username: row.username, csrf: row.csrf, mustChangePassword: !row.changed };
}

/** For admin pages: the session, or a redirect to the login page (or to the password change). */
export async function requireAdminPage(opts: { allowPasswordChange?: boolean } = {}): Promise<AdminSession> {
  const s = await getSession();
  if (!s) redirect("/admin/login/");
  if (s.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/account/?first=1");
  return s;
}

export class AuthError extends Error {}

/** For admin actions: checks the session and the CSRF token sent with the form. */
export async function requireAdminAction(form: FormData | string | null, opts: { allowPasswordChange?: boolean } = {}): Promise<AdminSession> {
  const s = await getSession();
  if (!s) throw new AuthError("Your login has expired. Please log in again.");
  const sent = typeof form === "string" ? form : form?.get("_csrf");
  if (typeof sent !== "string" || sent.length !== s.csrf.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(s.csrf))) {
    throw new AuthError("This form has expired. Please reload the page and try again.");
  }
  if (s.mustChangePassword && !opts.allowPasswordChange) throw new AuthError("Please choose a new password first.");
  return s;
}

/** Changes a password and logs out every other session of that user. */
export async function setPassword(userId: number, newPassword: string, keepCurrentSession = true) {
  await db.update(schema.adminUsers).set({ passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date() }).where(eq(schema.adminUsers.id, userId));
  const t = keepCurrentSession ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  const all = await db.select({ id: schema.sessions.id }).from(schema.sessions).where(eq(schema.sessions.userId, userId));
  for (const s of all) if (!t || s.id !== sha256(t)) await db.delete(schema.sessions).where(eq(schema.sessions.id, s.id));
}

export async function checkPassword(userId: number, password: string): Promise<boolean> {
  const [u] = await db.select({ h: schema.adminUsers.passwordHash }).from(schema.adminUsers).where(eq(schema.adminUsers.id, userId)).limit(1);
  return !!u && (await verify(u.h, password).catch(() => false));
}
