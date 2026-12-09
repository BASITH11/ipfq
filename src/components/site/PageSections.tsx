import { getPageTitles, getSettings, loadMedia, type PageContent } from "@/lib/content";
import { realLink } from "@/lib/links";
import { SECTIONS } from "./sections";
import type { Crumb } from "./sections/types";

/** Home › (Gallery ›) this page. Album pages sit under the Gallery page. */
async function buildCrumbs(page: PageContent, homeLabel: string): Promise<Crumb[]> {
  if (!page.slug) return [];
  const crumbs: Crumb[] = [{ label: homeLabel, href: "/" }];
  if (page.template === "album") {
    const titles = await getPageTitles();
    if (titles["gallery"]) crumbs.push({ label: titles["gallery"], href: "/gallery/" });
  }
  crumbs.push({ label: page.title });
  return crumbs;
}

/**
 * Renders a page's visible sections in order, each from its own data.
 *
 * Combined blocks: a renderer may "absorb" the sections directly after it when their types are in
 * its `absorbs` list (e.g. the hero slider shows the intro and text band inside it). Each type is
 * absorbed at most once and only while they follow on directly; anything else renders on its own.
 *
 * The header is fixed and transparent at the top. Banners that open a page sit behind it; any
 * other opening section gets a gap the height of the header so nothing is hidden.
 * Unknown section types are skipped.
 */
export async function PageSections({ page }: { page: PageContent }) {
  const settings = await getSettings();
  const media = await loadMedia(page.sections.map((s) => s.data), settings.site);
  const home = settings.menu.find((m) => realLink(m.link) === "/")?.label || settings.site.name;
  const crumbs = await buildCrumbs(page, home);
  const out = [];
  for (let i = 0; i < page.sections.length; i++) {
    const s = page.sections[i];
    const Render = SECTIONS[s.type];
    if (!Render) {
      if (process.env.NODE_ENV !== "production") console.warn(`No renderer for section type "${s.type}"`);
      continue;
    }
    const partners: { type: string; data: any }[] = [];
    while (Render.absorbs && i + 1 < page.sections.length) {
      const next = page.sections[i + 1];
      if (!Render.absorbs.includes(next.type) || partners.some((p) => p.type === next.type)) break;
      partners.push({ type: next.type, data: next.data });
      i++;
    }
    const isFirst = out.length === 0;
    if (isFirst && !Render.underHeader?.(s.data)) out.push(<div key="header-gap" aria-hidden className="h-[var(--header-h)]" />);
    out.push(<Render key={s.id} data={s.data} media={media} settings={settings} first={isFirst} partners={partners} crumbs={crumbs} pageTitle={page.title} />);
  }
  if (out.length === 0) out.push(<div key="header-gap" aria-hidden className="h-[var(--header-h)]" />);
  return <>{out}</>;
}
