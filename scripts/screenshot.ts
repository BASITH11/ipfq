/**
 * Full-page screenshots at phone / tablet / desktop sizes using the installed Chrome.
 *   npx tsx scripts/screenshot.ts <url> <outDir> [path ...]
 * Also reports horizontal overflow (content wider than the screen) — a common mobile bug.
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const CHROME = process.env.CHROME_PATH || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
].find((p) => fs.existsSync(p));

const SIZES = [
  { name: "mobile-small", width: 320, height: 640, mobile: true },
  { name: "mobile", width: 375, height: 812, mobile: true },
  { name: "tablet", width: 768, height: 1024, mobile: true },
  { name: "laptop", width: 1024, height: 768, mobile: false },
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "wide", width: 1920, height: 1080, mobile: false },
];

async function main() {
  const [base, outDir, ...paths] = process.argv.slice(2);
  if (!base || !outDir) throw new Error("usage: screenshot.ts <baseUrl> <outDir> [paths…]");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--hide-scrollbars"] });
  try {
    for (const p of paths.length ? paths : ["/"]) {
      for (const s of SIZES) {
        const page = await browser.newPage();
        await page.setViewport({ width: s.width, height: s.height, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
        await page.goto(base + p, { waitUntil: "networkidle0" });
        // Scroll through so lazy images load, then back to top.
        await page.evaluate(async () => {
          // Screenshots only: load every image now instead of waiting for it to scroll into view.
          document.querySelectorAll("img[loading=lazy]").forEach((img) => img.setAttribute("loading", "eager"));
          for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); }
          window.scrollTo(0, 0);
          // Wait until every image has finished loading.
          // (capped at 8 s: lazy images inside hidden elements, e.g. the closed mobile menu, never load).
          await Promise.race([
            Promise.all([...document.images].map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))),
            new Promise((r) => setTimeout(r, 8000)),
          ]);
        });
        await new Promise((r) => setTimeout(r, 500));
        // On phones a too-wide element makes the browser zoom out: innerWidth grows past the screen width.
        const overflow = await page.evaluate((w) => Math.max(document.documentElement.scrollWidth, window.innerWidth) - w, s.width);
        const file = path.join(outDir, `${(p.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home")}-${s.name}.png`);
        await page.screenshot({ path: file, fullPage: true, captureBeyondViewport: true });
        console.log(`${file}  ${overflow > 0 ? `⚠ horizontal overflow ${overflow}px` : "ok"}`);
        await page.close();
      }
    }
  } finally { await browser.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
