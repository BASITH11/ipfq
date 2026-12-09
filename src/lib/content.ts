/**
 * Reads site content from the database for the public website.
 *
 * Visitors get the PUBLISHED copy. When the admin is previewing (Next.js draft mode),
 * the DRAFT copy is used instead, so changes can be checked before publishing.
 * Image ids inside the content are resolved to media records in one query.
 */
import "server-only";
import { cache } from "react";
import { draftMode } from "next/headers";
import { asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Media } from "./media";
import type { SiteSettings } from "./types";

export type SectionRecord = { id: number; type: string; label: string; data: Record<string, unknown> };
export type PageContent = {
  id: number; slug: string; title: string; template: string; metaDescription: string | null;
  sections: SectionRecord[];
};

export const isPreview = cache(async () => {
  try { return (await draftMode()).isEnabled; } catch { return false; }
});

const parse = (json: string | null | undefined) => (json ? JSON.parse(json) : null);

/** All site-wide settings (site, menu, social, footer). */
export const getSettings = cache(async (): Promise<SiteSettings> => {
  const preview = await isPreview();
  const rows = await db.select().from(schema.settings);
  const out: Record<string, unknown> = {};
  for (const r of rows) out[r.key] = parse(preview ? r.draft : r.published ?? r.draft);
  return out as unknown as SiteSettings;
});

/** A page with its visible sections in order, or null if it doesn't exist. */
export const getPage = cache(async (slug: string): Promise<PageContent | null> => {
  const preview = await isPreview();
  const [page] = await db.select().from(schema.pages).where(eq(schema.pages.slug, slug)).limit(1);
  if (!page) return null;
  const rows = await db.select().from(schema.sections).where(eq(schema.sections.pageId, page.id))
    .orderBy(preview ? asc(schema.sections.sortDraft) : asc(schema.sections.sortPublished), asc(schema.sections.id));
  const sections = rows
    .filter((r) => (preview ? r.visibleDraft : r.visiblePublished))
    .map((r) => ({ id: r.id, type: r.type, label: r.label, data: parse(preview ? r.dataDraft : r.dataPublished ?? r.dataDraft) ?? {} }));
  return { id: page.id, slug: page.slug, title: page.title, template: page.template, metaDescription: page.metaDescription, sections };
});

/** Titles of all pages, keyed by slug (used for album links, breadcrumbs). */
export const getPageTitles = cache(async (): Promise<Record<string, string>> => {
  const rows = await db.select({ slug: schema.pages.slug, title: schema.pages.title }).from(schema.pages);
  return Object.fromEntries(rows.map((r) => [r.slug, r.title]));
});

/* ---------- media ---------- */

/** Fields in content that hold image ids. */
export const IMAGE_FIELDS = new Set(["image", "icon", "photo", "cover", "backgroundImage", "logo", "logoAlt", "logoMenu", "preloader", "favicon"]);

export function collectIds(v: unknown, out: Set<number>, key = "") {
  if (typeof v === "number" && IMAGE_FIELDS.has(key)) out.add(v);
  else if (Array.isArray(v)) v.forEach((x) => collectIds(x, out, key));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) collectIds(x, out, k);
}

/** Load every media record referenced by the given content. */
export async function loadMedia(...content: unknown[]): Promise<Record<number, Media>> {
  const ids = new Set<number>();
  content.forEach((c) => collectIds(c, ids));
  if (ids.size === 0) return {};
  const rows = await db.select().from(schema.media).where(inArray(schema.media.id, [...ids]));
  return Object.fromEntries(rows.map((m) => [m.id, {
    id: m.id, key: m.key, mime: m.mime, width: m.width, height: m.height, alt: m.alt,
    variants: JSON.parse(m.variants),
  } satisfies Media]));
}
