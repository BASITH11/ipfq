"use server";
/** Admin actions: login/logout, password, messages inbox, News & Articles, email settings. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { AuthError, checkPassword, login, logout, passwordProblem, requireAdminAction, setPassword } from "@/lib/auth";
import { emailContactMessage, getSmtpConfig, isConfigured, saveSmtpConfig, sendMail } from "@/lib/mail";
import { ValidationError } from "@/content/validate";

export type FormState = { ok?: boolean; error?: string; message?: string };

function failed(e: unknown): FormState {
  if (e instanceof AuthError || e instanceof ValidationError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/* ---------- Login ---------- */

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const error = await login(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
  if (error) return { ok: false, error };
  redirect("/admin/");
}

export async function logoutAction(form: FormData): Promise<void> {
  await requireAdminAction(form, { allowPasswordChange: true }).catch(() => null);
  await logout();
  redirect("/admin/login/");
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    const s = await requireAdminAction(form, { allowPasswordChange: true });
    const current = String(form.get("current") ?? "");
    const next = String(form.get("password") ?? "");
    const again = String(form.get("again") ?? "");
    if (!(await checkPassword(s.userId, current))) return { ok: false, error: "Your current password is not correct." };
    const problem = passwordProblem(next);
    if (problem) return { ok: false, error: problem };
    if (next !== again) return { ok: false, error: "The two new passwords are not the same." };
    if (next === current) return { ok: false, error: "Please choose a password different from the current one." };
    await setPassword(s.userId, next);
  } catch (e) { return failed(e); }
  redirect("/admin/?password=changed");
}

/* ---------- Messages ---------- */

export async function setMessageRead(form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    const id = Number(form.get("id"));
    const read = form.get("read") === "true";
    await db.update(schema.contactMessages).set({ readAt: read ? new Date() : null }).where(eq(schema.contactMessages.id, id));
    return { ok: true };
  } catch (e) { return failed(e); }
}

export async function deleteMessage(form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    await db.delete(schema.contactMessages).where(eq(schema.contactMessages.id, Number(form.get("id"))));
  } catch (e) { return failed(e); }
  redirect("/admin/messages/");
}

export async function resendMessage(form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    const r = await emailContactMessage(Number(form.get("id")));
    if (r === "sent") return { ok: true, message: "The email was sent." };
    if (r === "not_configured") return { ok: false, error: "Email sending isn't set up yet. Fill in “Email settings” first." };
    return { ok: false, error: "Sending failed. Check “Email settings” and try again." };
  } catch (e) { return failed(e); }
}

/* ---------- News & Articles ---------- */

const ArticleInput = z.object({
  title: z.string().trim().min(1, "Please enter a title.").max(255),
  slug: z.string().trim().max(191),
  category: z.string().trim().max(100),
  excerpt: z.string().max(1000),
  body: z.string().max(100_000),
  cover: z.string(),
  status: z.enum(["draft", "published"]),
});

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "article";

export async function saveArticle(_prev: FormState, form: FormData): Promise<FormState> {
  let id = Number(form.get("id")) || 0;
  try {
    await requireAdminAction(form);
    const p = ArticleInput.safeParse({
      title: form.get("title") ?? "", slug: form.get("slug") ?? "", category: form.get("category") ?? "",
      excerpt: String(form.get("excerpt") ?? "").replace(/\r\n?/g, "\n"), body: String(form.get("body") ?? "").replace(/\r\n?/g, "\n"),
      cover: form.get("cover") ?? "", status: form.get("status") ?? "draft",
    });
    if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form." };
    const d = p.data;
    const slug = slugify(d.slug || d.title);
    const clash = await db.select({ id: schema.articles.id }).from(schema.articles)
      .where(id ? and(eq(schema.articles.slug, slug), ne(schema.articles.id, id)) : eq(schema.articles.slug, slug)).limit(1);
    if (clash.length) return { ok: false, error: `Another article already uses the address “${slug}”. Please change the address.` };
    let coverMediaId: number | null = null;
    if (d.cover) {
      const [m] = await db.select({ id: schema.media.id }).from(schema.media).where(eq(schema.media.id, Number(d.cover))).limit(1);
      if (!m) return { ok: false, error: "The chosen cover image no longer exists." };
      coverMediaId = m.id;
    }
    const values = { title: d.title, slug, category: d.category, excerpt: d.excerpt, body: d.body, coverMediaId, status: d.status, updatedAt: new Date() };
    if (id) {
      const [old] = await db.select({ publishedAt: schema.articles.publishedAt }).from(schema.articles).where(eq(schema.articles.id, id)).limit(1);
      if (!old) return { ok: false, error: "This article no longer exists." };
      await db.update(schema.articles).set({ ...values, publishedAt: d.status === "published" ? old.publishedAt ?? new Date() : old.publishedAt })
        .where(eq(schema.articles.id, id));
    } else {
      const [r] = await db.insert(schema.articles).values({ ...values, publishedAt: d.status === "published" ? new Date() : null });
      id = Number((r as { insertId: number }).insertId);
    }
    revalidatePath("/", "layout");
  } catch (e) { return failed(e); }
  redirect(`/admin/news/${id}/?saved=1`);
}

export async function deleteArticle(form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    await db.delete(schema.articles).where(eq(schema.articles.id, Number(form.get("id"))));
    revalidatePath("/", "layout");
  } catch (e) { return failed(e); }
  redirect("/admin/news/");
}

/* ---------- Email settings ---------- */

const emailOk = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);
/** "Name <a@b.c>" or "a@b.c" */
const fromOk = (s: string) => emailOk(s) || /^[^<>\r\n]{1,100}<[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+>$/.test(s.trim());

export async function saveEmailSettings(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    const get = (k: string) => String(form.get(k) ?? "").trim();
    const host = get("host"), user = get("user"), from = get("from"), to = get("to");
    const port = Number(get("port") || 587);
    if (host && !/^[a-z0-9.-]{1,253}$/i.test(host)) return { ok: false, error: "The server name doesn't look right (e.g. smtp.gmail.com)." };
    if (!Number.isInteger(port) || port < 1 || port > 65535) return { ok: false, error: "The port must be a number such as 587 or 465." };
    if (from && !fromOk(from)) return { ok: false, error: "“Send from” must be an email address (optionally with a name: IPFQ <info@ipfq.qa>)." };
    if (to && !to.split(",").every((x) => emailOk(x.trim()))) return { ok: false, error: "“Send messages to” must be one or more email addresses separated by commas." };
    await saveSmtpConfig({ host, port, secure: form.get("secure") === "on", user: user.slice(0, 254), from, to, password: String(form.get("password") ?? "") || undefined });
    return { ok: true, message: "Email settings saved." };
  } catch (e) { return failed(e); }
}

export async function sendTestEmail(_prev: FormState, form: FormData): Promise<FormState> {
  try {
    await requireAdminAction(form);
    const c = await getSmtpConfig();
    if (!isConfigured(c)) return { ok: false, error: "Please fill in and save the server, “Send from” and “Send messages to” first." };
    await sendMail(c, { subject: "Test email from the IPFQ website", text: "This is a test. Contact form messages will be sent to this address." });
    return { ok: true, message: `A test email was sent to ${c.to}. Check that inbox (and the spam folder).` };
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    return { ok: false, error: `Sending failed: ${(e instanceof Error ? e.message : String(e)).slice(0, 300)}` };
  }
}
