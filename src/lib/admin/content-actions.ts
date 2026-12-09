"use server";
/**
 * Admin actions for pages, sections and site settings.
 *
 * Editing always changes the DRAFT copy only. Visitors keep seeing the PUBLISHED copy until
 * “Publish” is pressed; then the draft is copied to published and the public site is refreshed.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray, max } from "drizzle-orm";
import { db, schema } from "@/db";
import { AuthError, requireAdminAction } from "@/lib/auth";
import { SECTION_TYPES, SETTINGS } from "@/content/schemas";
import { cleanFields, collectImageIds, emptyValue, ValidationError } from "@/content/validate";

export type ActionResult = { ok: boolean; error?: string; message?: string };

async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const message = await fn();
    return { ok: true, message: message || undefined };
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AuthError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong while saving. Please try again." };
  }
}

const intField = (f: FormData, k: string) => {
  const n = Number(f.get(k));
  if (!Number.isInteger(n) || n <= 0) throw new ValidationError("Missing or invalid id.");
  return n;
};
const parseJson = (f: FormData, k: string) => {
  try { return JSON.parse(String(f.get(k) ?? "null")); } catch { throw new ValidationError("The form data could not be read."); }
};

/** Media ids that really exist, out of the ones referenced. */
async function existingIds(ids: Set<number>): Promise<Set<number>> {
  if (!ids.size) return ids;
  const rows = await db.select({ id: schema.media.id }).from(schema.media).where(inArray(schema.media.id, [...ids]));
  return new Set(rows.map((r) => r.id));
}

/** Refresh every public page (cheap for a site this size, and never misses a page). */
function refreshSite() {
  revalidatePath("/", "layout");
}

/* ---------- Sections ---------- */

export async function saveSection(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const id = intField(form, "id");
    const [sec] = await db.select().from(schema.sections).where(eq(schema.sections.id, id)).limit(1);
    if (!sec) throw new ValidationError("This section no longer exists.");
    const def = SECTION_TYPES[sec.type];
    if (!def) throw new ValidationError("This section type can't be edited.");
    const input = parseJson(form, "data");
    const ids = await existingIds(collectImageIds(def.fields, input));
    const data = cleanFields(def.fields, input, JSON.parse(sec.dataDraft), ids);
    const label = String(form.get("label") ?? sec.label).trim().slice(0, 255) || sec.label;
    await db.update(schema.sections).set({
      dataDraft: JSON.stringify(data), label, visibleDraft: form.get("visible") === "true", updatedAt: new Date(),
    }).where(eq(schema.sections.id, id));
    return "Saved as draft. Press “Publish” on the page to make it live.";
  });
}

export async function moveSection(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const id = intField(form, "id");
    const dir = form.get("dir") === "up" ? -1 : 1;
    const [sec] = await db.select().from(schema.sections).where(eq(schema.sections.id, id)).limit(1);
    if (!sec) throw new ValidationError("This section no longer exists.");
    const all = await db.select({ id: schema.sections.id, sort: schema.sections.sortDraft }).from(schema.sections)
      .where(eq(schema.sections.pageId, sec.pageId));
    all.sort((a, b) => a.sort - b.sort || a.id - b.id);
    const i = all.findIndex((s) => s.id === id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    for (let k = 0; k < all.length; k++) await db.update(schema.sections).set({ sortDraft: k }).where(eq(schema.sections.id, all[k].id));
  });
}

export async function toggleSection(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const id = intField(form, "id");
    const [sec] = await db.select({ v: schema.sections.visibleDraft }).from(schema.sections).where(eq(schema.sections.id, id)).limit(1);
    if (!sec) throw new ValidationError("This section no longer exists.");
    await db.update(schema.sections).set({ visibleDraft: !sec.v }).where(eq(schema.sections.id, id));
  });
}

export async function addSection(form: FormData): Promise<ActionResult> {
  let newId = 0;
  const res = await run(async () => {
    await requireAdminAction(form);
    const pageId = intField(form, "pageId");
    const type = String(form.get("type") ?? "");
    const def = SECTION_TYPES[type];
    if (!def) throw new ValidationError("Please choose a section type.");
    const [{ m }] = await db.select({ m: max(schema.sections.sortDraft) }).from(schema.sections).where(eq(schema.sections.pageId, pageId));
    const data = JSON.stringify(emptyValue(def.fields));
    // New sections are not on the live site until the page is published.
    const [r] = await db.insert(schema.sections).values({
      pageId, type, label: def.label, dataDraft: data, dataPublished: null,
      visibleDraft: true, visiblePublished: false, sortDraft: (m ?? 0) + 1, sortPublished: 9999,
    });
    newId = Number((r as { insertId: number }).insertId);
  });
  if (res.ok && newId) redirect(`/admin/sections/${newId}/`);
  return res;
}

/** Deleting takes effect on the live site immediately (after confirmation in the admin). */
export async function deleteSection(form: FormData): Promise<ActionResult> {
  let pageId = 0;
  const res = await run(async () => {
    await requireAdminAction(form);
    const id = intField(form, "id");
    const [sec] = await db.select({ pageId: schema.sections.pageId }).from(schema.sections).where(eq(schema.sections.id, id)).limit(1);
    if (!sec) return;
    pageId = sec.pageId;
    await db.delete(schema.sections).where(eq(schema.sections.id, id));
    refreshSite();
  });
  if (res.ok && pageId) redirect(`/admin/pages/${pageId}/`);
  return res;
}

/* ---------- Pages ---------- */

export async function savePageDetails(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const id = intField(form, "id");
    const title = String(form.get("title") ?? "").trim().slice(0, 255);
    if (!title) throw new ValidationError("The page title can't be empty.");
    const meta = String(form.get("metaDescription") ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
    await db.update(schema.pages).set({ title, metaDescription: meta || null }).where(eq(schema.pages.id, id));
    refreshSite();
    return "Page details saved (these take effect right away).";
  });
}

export async function publishPage(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const pageId = intField(form, "pageId");
    const rows = await db.select().from(schema.sections).where(eq(schema.sections.pageId, pageId));
    const now = new Date();
    for (const s of rows) {
      await db.update(schema.sections).set({
        dataPublished: s.dataDraft, visiblePublished: s.visibleDraft, sortPublished: s.sortDraft, publishedAt: now,
      }).where(eq(schema.sections.id, s.id));
    }
    refreshSite();
    return "Published. The live page now shows your changes.";
  });
}

/** Throws away unpublished changes: the draft goes back to what is live. */
export async function discardPageDraft(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const pageId = intField(form, "pageId");
    const rows = await db.select().from(schema.sections).where(eq(schema.sections.pageId, pageId));
    for (const s of rows) {
      if (s.dataPublished === null) { await db.delete(schema.sections).where(eq(schema.sections.id, s.id)); continue; }
      await db.update(schema.sections).set({ dataDraft: s.dataPublished, visibleDraft: s.visiblePublished, sortDraft: s.sortPublished })
        .where(eq(schema.sections.id, s.id));
    }
    return "Unpublished changes were discarded.";
  });
}

/* ---------- Site settings ---------- */

export async function saveSetting(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const key = String(form.get("key") ?? "");
    const def = SETTINGS[key];
    if (!def) throw new ValidationError("Unknown setting.");
    const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
    const input = parseJson(form, "data");
    let value: unknown;
    if (def.isList) {
      // Stored as a plain list (e.g. the menu).
      const wrapped = { items: input };
      const ids = await existingIds(collectImageIds([def.isList], wrapped));
      value = cleanFields([def.isList], wrapped, { items: row ? JSON.parse(row.draft) : [] }, ids).items;
    } else {
      const ids = await existingIds(collectImageIds(def.fields, input));
      value = cleanFields(def.fields, input, row ? JSON.parse(row.draft) : {}, ids);
    }
    const draft = JSON.stringify(value);
    if (row) await db.update(schema.settings).set({ draft, updatedAt: new Date() }).where(eq(schema.settings.key, key));
    else await db.insert(schema.settings).values({ key, draft, published: null });
    return "Saved as draft. Press “Publish site settings” to make it live.";
  });
}

export async function publishSettings(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const rows = await db.select().from(schema.settings);
    const now = new Date();
    for (const r of rows) await db.update(schema.settings).set({ published: r.draft, publishedAt: now }).where(eq(schema.settings.key, r.key));
    refreshSite();
    return "Published. Every page now shows the new settings.";
  });
}

export async function discardSettings(form: FormData): Promise<ActionResult> {
  return run(async () => {
    await requireAdminAction(form);
    const rows = await db.select().from(schema.settings);
    for (const r of rows) if (r.published !== null) await db.update(schema.settings).set({ draft: r.published }).where(eq(schema.settings.key, r.key));
    return "Unpublished changes to the site settings were discarded.";
  });
}

/**
 * Expands a short Google Maps share link (maps.app.goo.gl/…) to the full link, so the map
 * can be shown. Only Google short links are followed, and only to Google addresses.
 */
export async function expandMapLink(form: FormData): Promise<ActionResult & { url?: string }> {
  let url = "";
  const r = await run(async () => {
    await requireAdminAction(form);
    let current = String(form.get("url") ?? "").trim();
    const isShort = (h: string) => /^(maps\.app\.goo\.gl|goo\.gl)$/i.test(h);
    const isGoogle = (h: string) => isShort(h) || /(^|\.)google\.[a-z.]{2,6}$/i.test(h);
    let u: URL;
    try { u = new URL(current); } catch { throw new ValidationError("That is not a valid link."); }
    if (u.protocol !== "https:" || !isShort(u.hostname)) throw new ValidationError("Only Google Maps short links can be expanded.");
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0" } });
      const next = res.headers.get("location");
      if (!next || res.status < 300 || res.status >= 400) break;
      const n = new URL(next, current);
      if (n.protocol !== "https:" || !isGoogle(n.hostname)) throw new ValidationError("This link does not lead to Google Maps.");
      current = n.toString();
      if (!isShort(n.hostname)) break;
    }
    if (isShort(new URL(current).hostname)) throw new ValidationError("Google did not expand this short link. Open it in your browser and copy the full address instead.");
    url = current;
  });
  return { ...r, url: url || undefined };
}
