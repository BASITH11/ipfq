/**
 * Loads the extracted original content (seed/content.json + seed/images) into the database.
 *
 *   npm run seed            first-time setup (refuses if content already exists)
 *   npm run seed -- --force WIPES all pages, sections, settings and images, then re-imports.
 *                           (Admin users, messages and articles are kept.)
 *
 * Every image goes through the same processing as an admin upload (resize, WebP, safe name).
 * Draft and published copies start identical, so the new site begins with the original content.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db, pool, schema } from "../src/db";
import { processImage, imagesDir, originalsDir } from "../src/lib/images";

const SEED = path.resolve(__dirname, "../seed");
const force = process.argv.includes("--force");

type Section = { type: string; label: string; visible: boolean; data: unknown };
type Page = { slug: string; title: string; template: string; sections: Section[] };
type Content = { settings: Record<string, unknown>; pages: Page[] };

/** Collect every "img:<name>" reference in the content. */
function collectImages(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === "string" && v.startsWith("img:")) out.add(v.slice(4));
  else if (Array.isArray(v)) v.forEach((x) => collectImages(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => collectImages(x, out));
  return out;
}

/** Replace "img:<name>" with the media id. */
function resolveImages(v: unknown, ids: Map<string, number>): unknown {
  if (typeof v === "string" && v.startsWith("img:")) {
    const id = ids.get(v.slice(4));
    if (!id) throw new Error("No media for " + v);
    return id;
  }
  if (Array.isArray(v)) return v.map((x) => resolveImages(x, ids));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveImages(x, ids)]));
  return v;
}

async function main() {
  const content: Content = JSON.parse(fs.readFileSync(path.join(SEED, "content.json"), "utf8"));

  const [{ n }] = (await db.execute(sql`SELECT COUNT(*) AS n FROM pages`))[0] as unknown as [{ n: number }];
  if (Number(n) > 0 && !force) {
    console.error("Content already exists. Run `npm run seed -- --force` to wipe pages/sections/settings/images and re-import.");
    process.exit(1);
  }
  if (force) {
    console.log("--force: removing existing pages, sections, settings and images…");
    await db.delete(schema.sections);
    await db.delete(schema.pages);
    await db.delete(schema.settings);
    await db.delete(schema.media);
    fs.rmSync(imagesDir(), { recursive: true, force: true });
    fs.rmSync(originalsDir(), { recursive: true, force: true });
  }

  // 1. Images
  const names = [...collectImages(content)].sort();
  const ids = new Map<string, number>();
  let i = 0;
  for (const name of names) {
    const file = path.join(SEED, "images", name);
    const p = await processImage(fs.readFileSync(file));
    const [res] = await db.insert(schema.media).values({
      key: p.key, originalName: name, originalFile: p.originalFile, mime: p.mime,
      width: p.width, height: p.height, bytes: p.bytes, alt: "", variants: JSON.stringify(p.variants),
    });
    ids.set(name, Number((res as { insertId: number }).insertId));
    process.stdout.write(`\r  images ${++i}/${names.length}`);
  }
  console.log();

  const now = new Date();

  // 2. Site-wide settings
  for (const [key, value] of Object.entries(content.settings)) {
    const json = JSON.stringify(resolveImages(value, ids));
    await db.insert(schema.settings).values({ key, draft: json, published: json, updatedAt: now, publishedAt: now });
  }

  // 3. Pages and sections
  let order = 0, sectionCount = 0;
  for (const page of content.pages) {
    const [res] = await db.insert(schema.pages).values({ slug: page.slug, title: page.title, template: page.template, sortOrder: order++ });
    const pageId = Number((res as { insertId: number }).insertId);
    let s = 0;
    for (const section of page.sections) {
      const json = JSON.stringify(resolveImages(section.data, ids));
      await db.insert(schema.sections).values({
        pageId, type: section.type, label: section.label,
        dataDraft: json, dataPublished: json,
        visibleDraft: section.visible, visiblePublished: section.visible,
        sortDraft: s, sortPublished: s,
        updatedAt: now, publishedAt: now,
      });
      s++; sectionCount++;
    }
  }

  console.log(`Seeded ${names.length} images, ${Object.keys(content.settings).length} settings, ${content.pages.length} pages, ${sectionCount} sections.`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
