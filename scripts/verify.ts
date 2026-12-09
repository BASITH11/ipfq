/**
 * Checks that the new website still shows the original text and images.
 *
 *   npm run verify                     (the website must be running, default http://localhost:3000)
 *   BASE=http://localhost:3100 npm run verify
 *
 * For every page of the original site (in ../original-backup) it collects each piece of visible
 * text and each image, then looks for them on the matching page of the new site.
 * Text must match character for character (only spacing between words is ignored).
 * Writes a report to ../verify-report.md listing anything not found.
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { db, pool, schema } from "../src/db";

const ORIGINAL = path.resolve(__dirname, "../../original-backup");
const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const REPORT = path.resolve(__dirname, "../../verify-report.md");

const PAGES: [string, string][] = [
  ["index.html", "/"],
  ["about/index.html", "/about/"],
  ["organization/index.html", "/organization/"],
  ["events-2/index.html", "/events-2/"],
  ["gallery/index.html", "/gallery/"],
  ["portfolio/cpe-programs/index.html", "/portfolio/cpe-programs/"],
  ["portfolio/social-events/index.html", "/portfolio/social-events/"],
  ["portfolio/wpd-2017/index.html", "/portfolio/wpd-2017/"],
  ["portfolio/wpd-2018/index.html", "/portfolio/wpd-2018/"],
  ["contact-agency/index.html", "/contact-agency/"],
];

const squash = (s: string) => s.replace(/[\s ​]+/g, " ").trim();
const noSpace = (s: string) => s.replace(/[\s ​]+/g, "");

/** Visible text pieces of a page: the text of each element that holds text directly. */
function textPieces(html: string): string[] {
  const $ = cheerio.load(html);
  $("script, style, noscript, template, svg, head").remove();
  const out = new Set<string>();
  $("body *").each((_, el) => {
    const $el = $(el);
    const own = $el.contents().toArray().some((n) => n.type === "text" && squash((n as unknown as { data: string }).data));
    if (!own) return;
    // Text of the nearest block, so "Hello <b>world</b>" is one piece.
    const t = squash($el.text());
    if (t.length >= 2 && /[\p{L}\p{N}]/u.test(t)) out.add(t);
  });
  // Drop pieces fully contained in a longer piece (avoid double counting).
  const list = [...out];
  return list.filter((t) => !list.some((o) => o !== t && o.includes(t)));
}

/** Image file names a page uses (img src/srcset, data-background, inline background-image). */
function imageNames(html: string): Set<string> {
  const $ = cheerio.load(html);
  const names = new Set<string>();
  const add = (u?: string) => {
    if (!u || u.startsWith("data:")) return;
    const file = decodeURIComponent(u.split(/[?#]/)[0].split("/").pop() ?? "");
    if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(file)) return;
    names.add(file.replace(/-\d+x\d+(?=\.\w+$)/, "").toLowerCase()); // WordPress size copies
  };
  $("body img").each((_, el) => add($(el).attr("src")));
  $("body [data-background]").each((_, el) => add($(el).attr("data-background")));
  $("body [style*='background']").each((_, el) => {
    const m = ($(el).attr("style") ?? "").match(/url\(['"]?([^'")]+)/);
    add(m?.[1]);
  });
  return names;
}

async function main() {
  const media = await db.select({ key: schema.media.key, name: schema.media.originalName }).from(schema.media);
  const nameOfKey = new Map(media.map((m) => [m.key, m.name.toLowerCase()]));
  const lines: string[] = [`# Content check\n\nNew site: ${BASE}  \nChecked: ${new Date().toISOString()}\n`];
  let missingTotal = 0;
  const missingByText = new Map<string, string[]>();
  const missingImages: string[] = [];

  for (const [rel, url] of PAGES) {
    const orig = fs.readFileSync(path.join(ORIGINAL, rel), "utf8");
    const res = await fetch(BASE + url);
    if (!res.ok) { lines.push(`## ${url}\n\n**Page did not load (${res.status}).**\n`); missingTotal++; continue; }
    const html = await res.text();
    const $n = cheerio.load(html.replace(/<br\s*\/?>/gi, " "));
    $n("script, style, noscript, template").remove();
    const newText = squash($n("body").text());
    const newFlat = noSpace(newText);
    // Image descriptions and link titles count too (e.g. text kept as an image's alt).
    const attrs = $n("[alt],[aria-label],[title]").toArray().map((el) => [$n(el).attr("alt"), $n(el).attr("aria-label"), $n(el).attr("title")].join(" ")).join(" ");
    const attrFlat = noSpace(attrs);

    const pieces = textPieces(orig);
    const missing = pieces.filter((t) => !newText.includes(t) && !newFlat.includes(noSpace(t)) && !attrFlat.includes(noSpace(t)));
    for (const t of missing) missingByText.set(t, [...(missingByText.get(t) ?? []), url]);

    const usedNames = new Set<string>();
    for (const m of html.matchAll(/\/uploads\/images\/([a-z0-9]+)\//g)) {
      const n = nameOfKey.get(m[1]);
      if (n) usedNames.add(n.replace(/-\d+x\d+(?=\.\w+$)/, ""));
    }
    const imgs = [...imageNames(orig)];
    const lostImgs = imgs.filter((n) => !usedNames.has(n));
    for (const n of lostImgs) missingImages.push(`${url}: ${n}`);

    lines.push(`## ${url}\n\n- Text pieces in the original: ${pieces.length}, found: ${pieces.length - missing.length}\n- Images in the original: ${imgs.length}, found: ${imgs.length - lostImgs.length}\n`);
    missingTotal += missing.length + lostImgs.length;
    console.log(`${url.padEnd(28)} text ${pieces.length - missing.length}/${pieces.length}  images ${imgs.length - lostImgs.length}/${imgs.length}`);
  }

  lines.push(`## Not found on the new site\n`);
  if (!missingByText.size && !missingImages.length) lines.push("Nothing: every original text and image was found.\n");
  else {
    lines.push("### Text\n");
    for (const [t, urls] of [...missingByText].sort((a, b) => b[1].length - a[1].length)) {
      lines.push(`- ${urls.length === PAGES.length ? "(every page)" : urls.join(", ")}: “${t.slice(0, 300)}”`);
    }
    lines.push("\n### Images\n");
    for (const m of missingImages) lines.push(`- ${m}`);
  }
  fs.writeFileSync(REPORT, lines.join("\n") + "\n");
  console.log(`\n${missingByText.size} text pieces and ${missingImages.length} images not found. Report: ${REPORT}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
