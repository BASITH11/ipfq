/** Read-only helpers for admin pages (server only, never callable from the browser). */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { collectIds } from "@/lib/content";

/** Where an image is used (page sections, site settings, articles). */
export async function mediaUsage(id: number): Promise<string[]> {
  const where: string[] = [];
  const secs = await db.select({ id: schema.sections.id, label: schema.sections.label, d: schema.sections.dataDraft, p: schema.sections.dataPublished, page: schema.pages.title })
    .from(schema.sections).innerJoin(schema.pages, eq(schema.pages.id, schema.sections.pageId));
  for (const s of secs) {
    const ids = new Set<number>();
    collectIds(JSON.parse(s.d), ids);
    if (s.p) collectIds(JSON.parse(s.p), ids);
    if (ids.has(id)) where.push(`${s.page} › ${s.label}`);
  }
  for (const r of await db.select().from(schema.settings)) {
    const ids = new Set<number>();
    collectIds(JSON.parse(r.draft), ids);
    if (r.published) collectIds(JSON.parse(r.published), ids);
    if (ids.has(id)) where.push(`Site settings › ${r.key}`);
  }
  for (const a of await db.select({ t: schema.articles.title }).from(schema.articles).where(eq(schema.articles.coverMediaId, id))) where.push(`Article › ${a.t}`);
  return where;
}

export const pagePath = (slug: string) => (slug ? `/${slug}/` : "/");

/** All images, newest first, in the shape the admin uses. */
export async function loadLibrary() {
  const rows = await db.select().from(schema.media);
  return rows.sort((a, b) => b.id - a.id).map((m) => ({
    id: m.id, key: m.key, mime: m.mime, width: m.width, height: m.height, alt: m.alt, variants: JSON.parse(m.variants),
    originalName: m.originalName, bytes: m.bytes, createdAt: m.createdAt.toISOString(),
  }));
}

type SectionRow = typeof schema.sections.$inferSelect;

/** Same content, ignoring spacing and the order of keys. */
function sameJson(a: string | null, b: string | null): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])])) : v;
  try { return JSON.stringify(norm(JSON.parse(a))) === JSON.stringify(norm(JSON.parse(b))); } catch { return false; }
}

/** True when a section's draft differs from what visitors see. */
export const sectionChanged = (s: SectionRow) =>
  s.dataPublished === null || !sameJson(s.dataDraft, s.dataPublished) || s.visibleDraft !== s.visiblePublished || s.sortDraft !== s.sortPublished;

const reviewCount = (json: string | null) => {
  try { const d = JSON.parse(json ?? "{}"); return Array.isArray(d?._review) ? d._review.length : 0; } catch { return 0; }
};

/** Pages with their number of unpublished changes and “needs real info” flags. */
export async function listPages() {
  const pages = await db.select().from(schema.pages);
  const secs = await db.select().from(schema.sections);
  return pages
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
    .map((p) => {
      const mine = secs.filter((s) => s.pageId === p.id);
      return {
        ...p, path: pagePath(p.slug), sections: mine.length,
        changes: mine.filter(sectionChanged).length,
        flags: mine.reduce((n, s) => n + reviewCount(s.dataDraft), 0),
      };
    });
}

export async function settingsStatus() {
  const rows = await db.select().from(schema.settings);
  return {
    changed: rows.filter((r) => r.published === null || !sameJson(r.draft, r.published)).map((r) => r.key),
    flags: Object.fromEntries(rows.map((r) => [r.key, reviewCount(r.draft)])) as Record<string, number>,
  };
}
