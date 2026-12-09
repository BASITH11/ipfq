"use server";
/**
 * Contact form: validates the message, saves it to the database (admin “Messages”) and then
 * emails it to the address set in the admin “Email settings”. The message is always saved first,
 * so nothing is lost if sending the email fails; the admin can send it again from the inbox.
 */
import { headers } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailContactMessage } from "@/lib/mail";

export type ContactState = { status: "idle" | "ok" | "error"; message?: string; fields?: Record<string, string> };

const Input = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(200),
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  phone: z.string().trim().max(50),
  company: z.string().trim().max(200),
  message: z.string().trim().min(1, "Please write your message.").max(5000),
});

const LIMIT = 5;           // messages
const WINDOW_MIN = 10;     // per 10 minutes per visitor

export async function sendContactMessage(_prev: ContactState, form: FormData): Promise<ContactState> {
  const get = (k: string) => String(form.get(k) ?? "");
  // Hidden "website" field: people never fill it in, spam robots do.
  if (get("website")) return { status: "ok" };

  const parsed = Input.safeParse({
    name: get("name"), email: get("email"), phone: get("phone"), company: get("company"),
    message: get("message"),
  });
  const fields: Record<string, string> = {};
  if (!parsed.success) for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
  // The tick box only counts when the form shows it (it has consent text).
  if (get("consentShown") && get("consent") !== "on") fields.consent = "Please tick the box to accept.";
  if (!parsed.success || Object.keys(fields).length) return { status: "error", fields };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim().slice(0, 64) || null;
  if (ip) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(schema.contactMessages)
      .where(and(eq(schema.contactMessages.ip, ip), gt(schema.contactMessages.createdAt, sql`NOW() - INTERVAL ${WINDOW_MIN} MINUTE`)));
    if (Number(n) >= LIMIT) return { status: "error", message: "Too many messages were sent. Please try again in a few minutes." };
  }

  const data = parsed.data;
  let id: number;
  try {
    const [res] = await db.insert(schema.contactMessages).values({ ...data, ip });
    id = Number((res as { insertId: number }).insertId);
  } catch (e) {
    console.error("Saving contact message failed", e);
    return { status: "error", message: "Sorry, your message could not be sent. Please try again later." };
  }
  // The message is saved; a failed email is recorded on it and shown in the admin.
  await emailContactMessage(id).catch((e) => console.error("Emailing contact message failed", e));
  return { status: "ok", message: "Thank you! Your message has been sent." };
}
