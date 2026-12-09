/**
 * ONE-TIME content extraction from the original WordPress export.
 *
 *   npm run extract
 *
 * Reads  ../original-backup/**   (never modified)
 * Writes seed/content.json       (all text, links, structure, word for word)
 *        seed/images/*           (every image the real pages use, original files)
 *
 * Text rules: wording is copied exactly. Only HTML whitespace is normalised
 * (spaces/newlines inside the HTML source collapse to one space, edges trimmed).
 * A <br> becomes "\n" and an empty line ("\n\n") separates paragraphs.
 * Images are referenced as "img:<file name>" and turned into media ids by the seed.
 * `_review` lists fields that still hold theme sample/placeholder content.
 */
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import type { CheerioAPI, Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";

const ROOT = path.resolve(__dirname, "../../original-backup");
const OUT = path.resolve(__dirname, "../seed");
const IMG_OUT = path.join(OUT, "images");

const usedImages = new Map<string, string>(); // file name -> absolute source path

function load(rel: string): CheerioAPI {
  const $ = cheerio.load(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  $("script, style, noscript").remove();
  return $;
}

/** Element -> clean text. <br> => "\n", <p> blocks => "\n\n". */
function text($: CheerioAPI, el: Cheerio<AnyNode>): string {
  if (el.length === 0) throw new Error("text(): element not found");
  const $c = cheerio.load("<x>" + (el.html() ?? "") + "</x>");
  $c("svg, i").remove();
  // HTML source whitespace (incl. raw newlines) is insignificant: normalise first.
  $c("*").contents().each((_, n) => {
    if (n.type === "text") (n as any).data = (n as any).data.replace(/\s+/g, " ");
  });
  $c("br").replaceWith("\n");
  $c("p").each((_, p) => { $c(p).before("\n\n").after("\n\n"); });
  return $c("x").text()
    .split("\n").map((l) => l.replace(/[  ]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Find exactly `count` elements (guards against silently missing content). */
function all($: CheerioAPI, sel: string, count?: number, ctx?: Cheerio<AnyNode>) {
  const r = ctx ? ctx.find(sel) : $(sel);
  if (count !== undefined && r.length !== count) throw new Error(`Expected ${count} × "${sel}", found ${r.length}`);
  if (r.length === 0) throw new Error(`Not found: "${sel}"`);
  return r;
}
const one = ($: CheerioAPI, sel: string, ctx?: Cheerio<AnyNode>) => all($, sel, 1, ctx).first();

/** Register an image used by a page and return its "img:" reference. */
function img(pageRel: string, src: string | undefined): string {
  if (!src) throw new Error("img(): empty src on " + pageRel);
  const abs = src.startsWith("/") ? path.join(ROOT, src) : path.resolve(path.dirname(path.join(ROOT, pageRel)), src);
  if (!fs.existsSync(abs)) throw new Error(`Missing image ${src} (${pageRel})`);
  const name = path.basename(abs);
  const prev = usedImages.get(name);
  if (prev && path.resolve(prev) !== path.resolve(abs)) throw new Error("Image name clash: " + name);
  usedImages.set(name, abs);
  return "img:" + name;
}

/** Save an inline <svg> as an image file (the theme's icons). */
function svgImage(name: string, $: CheerioAPI, svg: Cheerio<AnyNode>): string {
  const markup = $.html(svg).trim();
  if (!markup.startsWith("<svg")) throw new Error("not an svg: " + name);
  const abs = path.join(OUT, "_svg", name);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, markup + "\n");
  usedImages.set(name, abs);
  return "img:" + name;
}

/** First paragraph with real text inside a section (skips empty theme <p></p>). */
function firstP($: CheerioAPI, ctx: Cheerio<AnyNode>) {
  const p = ctx.find("p").filter((_, e) => $(e).text().trim() !== "").first();
  if (!p.length) throw new Error("no paragraph found");
  return p;
}
const href = (el: Cheerio<AnyNode>) => (el.attr("href") ?? "").trim();
const pageTitle = ($: CheerioAPI) => text($, $("title")).replace(/ – ipfqatar$/, "");

/* =================================================================== */
/*  Shared settings (taken from the home page header/footer)           */
/* =================================================================== */
function extractSettings() {
  const rel = "index.html";
  const $ = load(rel);

  const menu = all($, ".main-menu nav > ul > li > a", 6).toArray().map((a) => {
    const label = text($, $(a));
    let link = href($(a));
    // Agreed with owner: header "Contact" pointed to "#"; use the Contact page like the footer does.
    if (label === "Contact" && link === "#") link = "/contact-agency/";
    // Design setting (owner request): the Contact item is shown as a button.
    return { label, link, highlight: label === "Contact" };
  });

  const footerCols = all($, "footer .footer__widget", 5).toArray();
  const linkColumn = (i: number) => {
    const col = $(footerCols[i]);
    return {
      title: text($, one($, ".footer__widget-title", col)),
      links: all($, "ul.menu > li > a", undefined, col).toArray().map((a) => ({ label: text($, $(a)), link: href($(a)) })),
    };
  };
  const columns = [linkColumn(1), linkColumn(2), linkColumn(3)];
  const review: string[] = [];
  columns.forEach((c, ci) => c.links.forEach((l, li) => {
    if (l.link === "#" || l.link === "http://@" || l.link === "") review.push(`columns.${ci}.links.${li}.link`);
    if (l.link === "http://@") l.link = ""; // invalid URL; label kept, link flagged
  }));

  const talk = $(footerCols[4]);
  const talkP = one($, "p.footer__text", talk);
  const talkLinkEl = one($, "a", talkP);
  const talkLinkText = text($, talkLinkEl);
  const talkLink = href(talkLinkEl);
  talkLinkEl.remove();
  const phoneA = one($, ".footer__contact-call a", talk);
  const mailA = one($, ".footer__contact-mail a", talk);

  const footer = {
    aboutText: text($, one($, ".footer__info p")),
    columns,
    talkTitle: text($, one($, ".footer__widget-title", talk)),
    talkText: text($, talkP),
    talkLinkText,
    talkLink,
    phone: text($, phoneA),
    phoneLink: href(phoneA),
    email: text($, mailA),
    emailLink: href(mailA),
    copyright: text($, one($, ".footer__copyright p")),
    _review: ["aboutText", "talkText", "talkLink", "phone", "phoneLink", "email", "emailLink", ...review],
  };

  // Social profiles: the theme showed generic homepages / "#". Collected once, flagged for real URLs.
  const sliderSocial = all($, ".slider__social ul a", 3).toArray().map((a) => href($(a)));
  const social = {
    followLabel: text($, one($, ".slider__social > span")),
    menuFollowLabel: text($, one($, ".offcanvas__social-title")),
    links: [
      { platform: "twitter", url: sliderSocial[0] },
      { platform: "linkedin", url: sliderSocial[1] },
      { platform: "facebook", url: sliderSocial[2] },
      { platform: "instagram", url: "#" },
      { platform: "youtube", url: "#" },
    ],
    _review: ["links.0.url", "links.1.url", "links.2.url", "links.3.url", "links.4.url"],
  };

  const mail = one($, ".header__info a");
  const site = {
    name: "ipfqatar",
    logo: img(rel, one($, ".header__bottom .logo img").attr("src")),
    logoAlt: img(rel, one($, ".search__logo img").attr("src")),
    logoMenu: img(rel, one($, ".offcanvas__logo img").attr("src")),
    preloader: img(rel, one($, ".preloader__logo img").attr("src")),
    favicon: img(rel, $('link[rel="icon"][sizes="192x192"]').attr("href") ?? $('link[rel="icon"]').last().attr("href")),
    email: text($, mail),
    emailLink: href(mail),
    searchPlaceholder: one($, ".search__input input").attr("placeholder") ?? "",
  };
  if (pageTitle($) !== "ipfqatar") throw new Error("unexpected home title");
  return { site, menu, social, footer };
}

/* =================================================================== */
/*  Pages                                                               */
/* =================================================================== */
type Section = { type: string; label: string; visible: boolean; data: Record<string, unknown> };
type Page = { slug: string; title: string; template: string; sections: Section[] };
const sec = (type: string, label: string, data: Record<string, unknown>, visible = true): Section => ({ type, label, visible, data });

/** Inner pages show a breadcrumb banner with their title. */
// backgroundImage: the banner photo (editable in the admin). Filled in by setBannerPhotos(); "" = plain light blue.
const banner = ($: CheerioAPI) => sec("pageBanner", "Page banner", { title: text($, one($, ".breadcrumb__title")), backgroundImage: "" });

function home(): Page {
  const rel = "index.html";
  const $ = load(rel);
  const S: Section[] = [];

  S.push(sec("heroSlider", "Hero slider", {
    slides: all($, ".slider__item-8", 5).toArray().map((s) => ({
      image: img(rel, one($, ".slider__bg-8", $(s)).attr("data-background")),
      title: text($, one($, ".slider__title-8", $(s))) || "",
    })),
    showSocial: true,
  }));

  // Hero buttons (owner's "Standard" design): they reuse existing wording from the site —
  // the "More About us" button of "Who we Are" and the "Contact" menu item.
  const about = one($, "section.about__area");
  const aboutBtn = one($, ".about__btn-7 a", about);
  const contactLabel = text($, $(".main-menu nav > ul > li > a").filter((_, a) => $(a).text().trim() === "Contact").first());

  const intro = one($, '[data-id="75ba264"]');
  S.push(sec("intro", "Intro", {
    eyebrow: text($, one($, "h4.elementor-heading-title", intro)),
    heading: text($, all($, "h2.elementor-heading-title", 3, intro).first()),
    buttons: [
      { text: text($, aboutBtn), link: href(aboutBtn), style: "primary" },
      { text: contactLabel, link: "/contact-agency/", style: "secondary" },
    ],
  }));

  // Layout order (owner's "Standard" design): the text band is shown inside the hero,
  // so it comes directly after the intro; the affiliation cards follow as their own strip.
  S.push(sec("textBand", "Text band", { text: text($, one($, ".features__offer")) }));

  const aff = one($, '[data-id="e69aa7a"]');
  const affImgs = all($, ".elementor-widget-image img", 2, aff).toArray();
  const affH5 = all($, "h5", 2, aff).toArray();
  const affH2 = all($, "h2", 2, aff).toArray();
  const affBtn = all($, "a.elementor-button", 2, aff).toArray();
  S.push(sec("affiliations", "Affiliations", {
    cards: [0, 1].map((i) => ({
      image: img(rel, $(affImgs[i]).attr("src")),
      label: text($, $(affH5[i])),
      title: text($, $(affH2[i])),
      buttonText: text($, one($, ".elementor-button-text", $(affBtn[i]))),
      buttonLink: href($(affBtn[i])),
    })),
    _review: ["cards.0.buttonLink", "cards.1.buttonLink"],
  }));

  S.push(sec("imageText", "Who we Are", {
    image: img(rel, one($, ".about__thumb-7 img", about).attr("src")),
    imagePosition: "left",
    eyebrow: text($, one($, ".section__title-pre-7", about)),
    title: text($, one($, ".section__title-7", about)),
    text: text($, firstP($, about)),
    buttonText: text($, aboutBtn),
    buttonLink: href(aboutBtn),
    buttonStyle: "solid",
  }));

  const svc = one($, "section.services__area");
  const items = all($, ".services__item-7", 6, svc).toArray();
  S.push(sec("featureCards", "Why join IPFQ", {
    eyebrow: text($, one($, ".section__title-pre-7", svc)),
    title: text($, one($, ".section__title-7", svc)),
    quote: text($, firstP($, svc)),
    cards: items.map((it, i) => {
      const titleA = one($, ".services__title-7 a", $(it));
      const btn = one($, ".services__btn-7 a", $(it));
      const link = href(titleA);
      return {
        icon: svgImage(`why-join-icon-${i + 1}.svg`, $, one($, ".services__icon-7 svg", $(it))),
        title: text($, titleA),
        text: text($, one($, ".services__content-7 > p", $(it))),
        linkText: text($, btn),
        // Agreed with owner: links to the theme seller's demo site are emptied and flagged.
        link: link.includes("weblearnbd.net") ? "" : link,
      };
    }),
    _review: items.map((_, i) => `cards.${i}.link`),
  }));

  const sup = one($, "section.support__area");
  const supBtn = one($, ".support__btn a", sup);
  S.push(sec("imageText", "About IPFQ", {
    image: img(rel, one($, ".support__thumb img", sup).attr("src")),
    imagePosition: "right",
    eyebrow: text($, one($, ".section__title-pre-7", sup)),
    title: text($, one($, ".section__title-7", sup)),
    text: text($, firstP($, sup)),
    buttonText: text($, supBtn),
    buttonLink: href(supBtn),
    buttonStyle: "outline", // design setting (owner request)
    _review: ["buttonLink"],
  }));

  // Both of these were hidden on desktop, tablet AND mobile on the live site -> imported hidden.
  const adSec = one($, '[data-id="0650a5e"]');
  if (!adSec.find(".elementor-hidden-desktop.elementor-hidden-tablet.elementor-hidden-mobile").length) throw new Error("ad visibility changed?");
  S.push(sec("imageBanner", "Sponsor banner", { image: img(rel, one($, "img", adSec).attr("src")), link: "" }, false));

  const blog = one($, "section.blog__area");
  const blogBtn = one($, ".blog__btn-7 a", blog);
  S.push(sec("newsList", "News and Articles", {
    eyebrow: text($, one($, ".section__title-pre-7", blog)),
    title: text($, one($, ".section__title-7", blog)),
    text: text($, firstP($, blog)),
    buttonText: text($, blogBtn),
    buttonLink: "",
    count: 3,
  }, false));

  return { slug: "", title: pageTitle($), template: "home", sections: S };
}

function aboutPage(): Page {
  const rel = "about/index.html";
  const $ = load(rel);
  const S: Section[] = [];
  const head = one($, ".about__heading");
  S.push(sec("pageHeader", "Page header", {
    backgroundImage: img(rel, head.attr("data-background") ?? head.find("[data-background]").attr("data-background")),
    eyebrow: text($, one($, ".about__heading-subtitle")),
    title: text($, one($, ".about__heading-title")),
    // Which part of the photo stays in view in the wide strip: "top" | "center" | "bottom" (admin).
    focus: "center",
  }));

  S.push(sec("richText", "Introduction", { title: "", text: text($, one($, '[data-id="d29cc47"] .elementor-widget-text-editor .elementor-widget-container')) }));

  const vm = one($, "section.vision__area");
  const tabs = all($, ".nav-tabs button", 2, vm).toArray();
  const panes = all($, ".tab-pane", 2, vm).toArray();
  const mission = text($, one($, "p", $(panes[1])));
  S.push(sec("visionMission", "Vision & Mission", {
    vision: {
      icon: img(rel, one($, "img", $(tabs[0])).attr("src")),
      title: text($, $(tabs[0])),
      image: img(rel, one($, "img", $(panes[0])).attr("src")),
      text: text($, one($, "p", $(panes[0]))),
    },
    mission: {
      icon: img(rel, one($, "img", $(tabs[1])).attr("src")),
      title: text($, $(tabs[1])),
      image: img(rel, one($, "img", $(panes[1])).attr("src")),
      // Each line starts with a bold letter spelling I-P-F-Q; stored as plain lines.
      lines: mission.split(/\n+/).map((l) => l.trim()).filter(Boolean),
    },
  }));

  const j = one($, '[data-id="56c00e7"]');
  S.push(sec("imageText", "Journey of IPFQ", {
    image: img(rel, one($, ".elementor-widget-image img", j).attr("src")),
    imagePosition: "right",
    eyebrow: "",
    title: text($, one($, "h2", j)),
    text: text($, one($, ".elementor-widget-text-editor .elementor-widget-container", j)),
    buttonText: "",
    buttonLink: "",
  }));

  const k = one($, '[data-id="07e73d9"]');
  S.push(sec("richText", "Journey (continued)", { title: "", text: text($, one($, '[data-id="03c5b94"] .elementor-widget-text-editor .elementor-widget-container', k)) }));
  const l = one($, '[data-id="034eac8"]', k);
  S.push(sec("imageText", "Our growth", {
    image: img(rel, one($, ".elementor-widget-image img", l).attr("src")),
    imagePosition: "left",
    eyebrow: "", title: "",
    text: text($, one($, ".elementor-widget-text-editor .elementor-widget-container", l)),
    buttonText: "", buttonLink: "",
  }));

  return { slug: "about", title: pageTitle($), template: "standard", sections: S };
}

function organizationPage(): Page {
  const rel = "organization/index.html";
  const $ = load(rel);
  const S: Section[] = [];
  // Owner's banner design: the page title ("Organization") is shown in the page banner, like every
  // other inner page, instead of above the introduction text. The words are unchanged.
  S.push(sec("pageBanner", "Page banner", { title: text($, one($, '[data-id="13cfdbc"] h2')), backgroundImage: "" }));
  S.push(sec("richText", "Introduction", {
    title: "",
    text: text($, one($, '[data-id="cc4e1e3"] .elementor-widget-text-editor .elementor-widget-container')),
  }));

  const teamAreas = all($, "section.team__area", 4).toArray();
  const heads = [
    text($, one($, ".section__title", $(teamAreas[0]))),
    text($, one($, '[data-id="1cf8e3f"] h2')),
    text($, one($, '[data-id="e6567dc"] h2')),
    text($, one($, '[data-id="7cbd35d"] h2')),
  ];
  const counts = [1, 4, 6, 5];
  teamAreas.forEach((area, gi) => {
    const members = all($, ".team__title", counts[gi], $(area)).toArray().map((t, mi) => {
      const card = $(t).closest(".team__item, [class*='team__item']");
      const box = card.length ? card : $(t).parent().parent();
      const desig = $(t).siblings(".team__designation");
      const link = href(one($, "a", $(t)));
      return {
        photo: img(rel, one($, "img", box).attr("src")),
        name: text($, $(t)),
        role: desig.length ? text($, desig) : "",
        link: link.includes("weblearnbd.net") ? "" : link,
        email: "",
      };
    });
    S.push(sec("teamGroup", heads[gi], {
      title: heads[gi],
      members,
      _review: members.flatMap((_, mi) => [`members.${mi}.link`, `members.${mi}.email`]),
    }));
  });
  return { slug: "organization", title: pageTitle($), template: "standard", sections: S };
}

function photosPage(rel: string, slug: string, template: string, sel: string, count: number): Page {
  const $ = load(rel);
  const titleSel = $(".portfolio__section-title").length ? ".portfolio__section-title" : ".portfolio__details-info-box-title";
  return {
    slug, title: pageTitle($), template,
    sections: [
      banner($),
      sec("photoGrid", "Photos", {
        title: text($, one($, titleSel)),
        photos: all($, sel, count).toArray().map((im) => ({ image: img(rel, $(im).attr("src")), caption: "" })),
      }),
    ],
  };
}

function galleryPage(): Page {
  const rel = "gallery/index.html";
  const $ = load(rel);
  const cards = all($, ".portfolio__grid-title", 4).toArray().map((h) => {
    const a = one($, "a", $(h));
    const item = $(h).closest(".portfolio__grid-item, [class*='portfolio__grid-item']");
    const box = item.length ? item : $(h).parent().parent();
    const bottom = one($, ".portfolio__grid-bottom", box);
    return {
      album: href(a).replace(/^\/|\/$/g, ""),
      cover: img(rel, one($, "img", box).attr("src")),
      title: text($, a),
      label: text($, all($, "span", undefined, bottom).first()),
      buttonText: text($, one($, "a.portfolio-link-btn", bottom)),
    };
  });
  return {
    slug: "gallery", title: pageTitle($), template: "standard",
    sections: [banner($), sec("albumGrid", "Albums", { title: text($, one($, ".portfolio__section-title")), albums: cards })],
  };
}

function contactPage(): Page {
  const rel = "contact-agency/index.html";
  const $ = load(rel);
  const S: Section[] = [banner($)];

  const hero = one($, ".tp-section-area");
  const heroBg = hero.attr("data-background") ?? hero.find("[data-background]").first().attr("data-background");
  const eyebrowEl = one($, ".tp-section-title-2", hero).prev();
  S.push(sec("pageHeader", "Contact header", {
    backgroundImage: img(rel, heroBg),
    eyebrow: text($, eyebrowEl),
    title: text($, one($, ".tp-section-title-2", hero)),
  }));

  const boxes = all($, ".contact-item-subtitle", 3).toArray().map((s) => {
    const box = $(s).parent();
    const p = one($, "p", box);
    const links = p.find("a").toArray().map((a) => ({ text: text($, $(a)), link: href($(a)) }));
    return { title: text($, $(s)), text: links.length ? "" : text($, p), items: links };
  });
  const icons = ["mail", "map-pin", "share"]; // built-in icons replace the theme seller's hot-linked images (agreed)
  S.push(sec("contactInfo", "Contact details", {
    boxes: boxes.map((b, i) => ({ icon: icons[i], ...b, showSocial: i === 2 })),
    _review: ["boxes.0.items.0.text", "boxes.0.items.0.link", "boxes.0.items.1.text", "boxes.0.items.1.link", "boxes.1.items.0.text", "boxes.1.items.0.link"],
  }));

  const form = one($, "section.contact__form-area");
  const ph = (n: string) => one($, `[name="${n}"]`, form).attr("placeholder") ?? "";
  const call = one($, "span:contains('Call for Consultation')", form);
  const callA = one($, "a", call.parent());
  S.push(sec("contactForm", "Contact form", {
    title: text($, one($, ".contact__form-2-title", form)),
    namePlaceholder: ph("c-name"),
    emailPlaceholder: ph("c-email"),
    phonePlaceholder: ph("c-phone"),
    companyPlaceholder: ph("c-company"),
    messagePlaceholder: ph("c-message"),
    consentText: text($, one($, "label.e-check-label", form)),
    buttonText: text($, one($, "button[type=submit]", form)),
    callLabel: text($, call),
    callPhone: text($, callA),
    callLink: href(callA),
    _review: ["callPhone", "callLink"],
  }));

  const loc = one($, "section.contact__location-area");
  const locEyebrow = one($, ".tp-section-title-2", loc).prev();
  const offices = all($, ".contact__location-title", 3, loc).toArray().map((h) => {
    const box = $(h).closest(".contact__location-item");
    const links = all($, "p a", 2, box).toArray();
    const map = one($, "a.tp-btn-border", box);
    return {
      name: text($, $(h)),
      email: text($, $(links[0])), emailLink: href($(links[0])),
      phone: text($, $(links[1])), phoneLink: href($(links[1])),
      mapLinkText: text($, map), mapLink: href(map),
    };
  });
  S.push(sec("locations", "Locations", {
    eyebrow: text($, locEyebrow),
    title: text($, one($, ".tp-section-title-2", loc)),
    offices,
    _review: offices.flatMap((_, i) => ["name", "email", "emailLink", "phone", "phoneLink", "mapLink"].map((f) => `offices.${i}.${f}`)),
  }));

  return { slug: "contact-agency", title: pageTitle($), template: "standard", sections: S };
}

/**
 * Default banner photos for the inner pages (owner's banner design). They reuse photos already on
 * each page: Events = first event photo, Gallery = first album cover, album pages = that album's
 * cover. Organization (its only picture is the placeholder avatar) and Contact (its banner picture
 * is a transparent pattern) start without a photo, i.e. plain light blue. All editable in the admin.
 */
function setBannerPhotos(pages: Page[]) {
  const find = (slug: string) => pages.find((p) => p.slug === slug);
  const bannerOf = (p: Page | undefined) => p?.sections.find((x) => x.type === "pageBanner")?.data as Record<string, unknown> | undefined;
  const sectionOf = (p: Page | undefined, type: string) => p?.sections.find((x) => x.type === type)?.data as any;

  const events = find("events-2");
  const eb = bannerOf(events);
  if (eb) eb.backgroundImage = sectionOf(events, "photoGrid")?.photos?.[0]?.image ?? "";

  const gallery = find("gallery");
  const albums: { album: string; cover: string }[] = sectionOf(gallery, "albumGrid")?.albums ?? [];
  const gb = bannerOf(gallery);
  if (gb) gb.backgroundImage = albums[0]?.cover ?? "";

  for (const a of albums) {
    const ab = bannerOf(find(a.album));
    if (ab) ab.backgroundImage = a.cover;
  }
}

/* =================================================================== */
function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(IMG_OUT, { recursive: true });

  const settings = extractSettings();
  const pages: Page[] = [
    home(),
    aboutPage(),
    organizationPage(),
    photosPage("events-2/index.html", "events-2", "standard", ".portfolio__area img:not([src*='grid/shape'])", 7),
    galleryPage(),
    photosPage("portfolio/cpe-programs/index.html", "portfolio/cpe-programs", "album", ".portfolio__details-img-list img", 7),
    photosPage("portfolio/social-events/index.html", "portfolio/social-events", "album", ".portfolio__details-img-list img", 8),
    photosPage("portfolio/wpd-2017/index.html", "portfolio/wpd-2017", "album", ".portfolio__details-img-list img", 11),
    photosPage("portfolio/wpd-2018/index.html", "portfolio/wpd-2018", "album", ".portfolio__details-img-list img", 10),
    contactPage(),
  ];

  setBannerPhotos(pages);
  for (const [name, src] of usedImages) fs.copyFileSync(src, path.join(IMG_OUT, name));
  fs.rmSync(path.join(OUT, "_svg"), { recursive: true, force: true });

  fs.writeFileSync(path.join(OUT, "content.json"), JSON.stringify({ settings, pages }, null, 2) + "\n");
  console.log(`Extracted ${pages.length} pages, ${pages.reduce((n, p) => n + p.sections.length, 0)} sections, ${usedImages.size} images -> seed/`);
}

main();
