/**
 * Sending email (contact form messages to the site owner).
 *
 * The email account details (SMTP) are entered in the admin under “Email settings” and stored in
 * the `config` table. The password is encrypted with the APP_SECRET from the .env file
 * (AES-256-GCM), so it is never stored in plain text.
 */
import "server-only";
import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";

export type SmtpConfig = {
  host: string; port: number; secure: boolean; user: string; password: string;
  from: string; to: string;
};
const KEYS = ["smtp.host", "smtp.port", "smtp.secure", "smtp.user", "smtp.password", "smtp.from", "smtp.to"] as const;

function secretKey(): Buffer {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error("APP_SECRET is missing or too short in the .env file.");
  return crypto.createHash("sha256").update(s).digest();
}
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}
export function decrypt(stored: string): string {
  const [v, iv, tag, enc] = stored.split(".");
  if (v !== "v1") return "";
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8");
  } catch { return ""; }
}

/** Stored settings (password decrypted). `password` is "" when none is set. */
export async function getSmtpConfig(): Promise<SmtpConfig> {
  const rows = await db.select().from(schema.config).where(inArray(schema.config.key, [...KEYS]));
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    host: m["smtp.host"] ?? "", port: Number(m["smtp.port"] ?? 587) || 587, secure: m["smtp.secure"] === "1",
    user: m["smtp.user"] ?? "", password: m["smtp.password"] ? decrypt(m["smtp.password"]) : "",
    from: m["smtp.from"] ?? "", to: m["smtp.to"] ?? "",
  };
}

/** Saves the settings. An empty password keeps the stored one. */
export async function saveSmtpConfig(c: Omit<SmtpConfig, "password"> & { password?: string }) {
  const values: Record<string, string> = {
    "smtp.host": c.host, "smtp.port": String(c.port), "smtp.secure": c.secure ? "1" : "0",
    "smtp.user": c.user, "smtp.from": c.from, "smtp.to": c.to,
  };
  if (c.password) values["smtp.password"] = encrypt(c.password);
  for (const [key, value] of Object.entries(values)) {
    await db.insert(schema.config).values({ key, value }).onDuplicateKeyUpdate({ set: { value } });
  }
}

export const isConfigured = (c: SmtpConfig) => !!(c.host && c.from && c.to);

export async function sendMail(c: SmtpConfig, msg: { subject: string; text: string; replyTo?: string; to?: string }) {
  const t = nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.secure,
    auth: c.user ? { user: c.user, pass: c.password } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  });
  await t.sendMail({ from: c.from, to: msg.to ?? c.to, subject: msg.subject, text: msg.text, replyTo: msg.replyTo });
}

/** Emails a saved contact message to the site owner and records the result on the message. */
export async function emailContactMessage(id: number): Promise<"sent" | "failed" | "not_configured"> {
  const [m] = await db.select().from(schema.contactMessages).where(eq(schema.contactMessages.id, id)).limit(1);
  if (!m) return "failed";
  const c = await getSmtpConfig();
  if (!isConfigured(c)) {
    await db.update(schema.contactMessages).set({ emailStatus: "not_configured", emailError: null }).where(eq(schema.contactMessages.id, id));
    return "not_configured";
  }
  // Header injection guard: no line breaks in values used in headers.
  const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").slice(0, 200);
  const text = [
    `New message from the website contact form`, ``,
    `Name: ${m.name}`, `Email: ${m.email}`, m.phone ? `Phone: ${m.phone}` : "", m.company ? `Company: ${m.company}` : "", ``,
    m.message, ``, `— Sent ${m.createdAt.toISOString().replace("T", " ").slice(0, 16)} UTC. Also saved in the admin under “Messages”.`,
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  try {
    await sendMail(c, { subject: oneLine(`Website message from ${m.name}`), text, replyTo: oneLine(m.email) });
    await db.update(schema.contactMessages).set({ emailStatus: "sent", emailError: null }).where(eq(schema.contactMessages.id, id));
    return "sent";
  } catch (e) {
    const err = (e instanceof Error ? e.message : String(e)).slice(0, 480);
    await db.update(schema.contactMessages).set({ emailStatus: "failed", emailError: err }).where(eq(schema.contactMessages.id, id));
    return "failed";
  }
}
