/**
 * Section registry: maps each section `type` stored in the database to the component that renders it.
 * Every section renders only from its data — no content is hard-coded here.
 *
 * Combined blocks: the hero slider shows the "intro" and "textBand" sections inside it when they
 * follow it directly (see PageSections). If the admin hides or moves them, they render on their own.
 */
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { realLink } from "@/lib/links";
import { Button, Container, Eyebrow, Img, Lines, RichText, SectionTitle, SmartLink } from "../ui";
import { TintedIcon } from "../Logo";
import { NewsCards } from "../NewsCards";
import { getPublishedArticles } from "@/lib/news";
import { loadMedia } from "@/lib/content";
import { HeroSlider } from "./HeroSlider";
import type { Renderer, SectionProps } from "./types";
import * as inner from "./pages";

const withAbsorbs = (fn: (p: SectionProps) => ReactNode, absorbs: string[], extra: Pick<Renderer, "underHeader"> = {}): Renderer =>
  Object.assign(fn, { absorbs }, extra);

/* ---------- Hero ---------- */

type HeroButton = { text: string; link: string; style?: "primary" | "secondary" };

/** Intro + text band + buttons, in dark colours (on white, or over the light shade of the photo). */
function HeroText({ intro, band }: { intro?: any; band?: any }) {
  const buttons: HeroButton[] = (intro?.buttons ?? []).filter((b: HeroButton) => b.text);
  const btn = "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold transition-colors";
  return (
    <>
      {intro?.eyebrow && (
        <p className={`font-display text-sm font-semibold tracking-[0.12em] text-cta`}>{intro.eyebrow}</p>
      )}
      {intro?.heading && (
        <h1 className={`mt-3 font-display text-[27px] font-bold leading-[1.15] tracking-tight text-navy md:text-[44px] md:leading-[1.1]`}>
          <Lines text={intro.heading} />
        </h1>
      )}
      {band?.text && (
        <>
          <span aria-hidden className="mt-6 block h-1 w-14 rounded-full bg-brand md:mt-7" />
          <p className={`mt-5 text-[17px] leading-relaxed text-grey md:mt-6 md:text-[21px] md:leading-[1.55]`}>
            <Lines text={band.text} />
          </p>
        </>
      )}
      {buttons.length > 0 && (
        <div className="mt-7 flex flex-wrap gap-3 md:mt-9">
          {buttons.map((b, i) =>
            b.style === "secondary" ? (
              <SmartLink key={i} href={b.link} className={`${btn} border-2 border-navy text-navy hover:bg-navy hover:text-white`}>
                {b.text}
              </SmartLink>
            ) : (
              <SmartLink key={i} href={b.link} className={`${btn} bg-cta text-white hover:bg-cta-hover`}>
                {b.text}{realLink(b.link) && <ArrowRight aria-hidden className="size-4" />}
              </SmartLink>
            ),
          )}
        </div>
      )}
    </>
  );
}

const heroSlider = withAbsorbs(({ data, media, settings, first, partners }) => {
  const intro = partners.find((p) => p.type === "intro")?.data;
  const band = partners.find((p) => p.type === "textBand")?.data;
  return (
    <HeroSlider
      slides={(data.slides ?? []).map((s: { image: number; title: string }, i: number) => ({
        title: s.title ?? "",
        image: <Img media={media[s.image]} priority={first && i === 0} sizes="100vw" width={1920}
          fallbackAlt={s.title || `${settings.site.name} – photo ${i + 1}`} className="size-full object-cover" />,
      }))}
      content={intro || band ? <HeroText intro={intro} band={band} /> : undefined}
    />
  );
}, ["intro", "textBand"], { underHeader: () => true });

/** Intro / text band on their own (only when not directly after the hero slider). */
const intro: Renderer = ({ data }) => (
  <section className="bg-white py-14 sm:py-20"><Container><div className="max-w-[720px]"><HeroText intro={data} /></div></Container></section>
);
const textBand: Renderer = ({ data }) =>
  data.text ? (
    <section className="bg-white py-12 sm:py-16"><Container><div className="max-w-[720px]"><HeroText band={data} /></div></Container></section>
  ) : null;

/* ---------- Affiliated to ---------- */

const affiliations: Renderer = ({ data, media }) => (
  <section className="bg-light py-12 sm:py-14 lg:py-16">
    <Container>
      <ul className="grid gap-5 md:grid-cols-2 lg:gap-6">
        {(data.cards ?? []).map((c: any, i: number) => {
          const live = realLink(c.buttonLink);
          return (
            <li key={i} className="flex items-center gap-5 rounded-card bg-white p-5 shadow-[0_10px_30px_-14px_rgba(11,59,82,0.28)] sm:gap-6 sm:p-6">
              <div className="grid size-20 shrink-0 place-items-center rounded-2xl bg-light p-2.5 sm:size-24">
                <Img media={media[c.image]} width={480} sizes="96px" className="size-full object-contain" />
              </div>
              <div className="min-w-0">
                {c.label && <p className="text-sm text-grey">{c.label}</p>}
                {c.title && <h2 className="mt-1 font-display text-lg font-bold leading-snug text-navy sm:text-xl"><Lines text={c.title} /></h2>}
                {c.buttonText && (
                  <SmartLink href={c.buttonLink} className={`mt-2 inline-flex items-center gap-1.5 text-sm font-semibold ${live ? "text-cta hover:underline" : "text-grey"}`}>
                    {c.buttonText}{live && <ArrowRight aria-hidden className="size-4" />}
                  </SmartLink>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Container>
  </section>
);

/* ---------- Image + text ---------- */

/**
 * Image beside text. Image on the left: photo first on phones, with a blue square behind its
 * bottom-left corner. Image on the right: text first on phones.
 */
const imageText: Renderer = ({ data, media }) => {
  const right = data.imagePosition === "right";
  const img = media[data.image];
  return (
    <section className="bg-white py-16 sm:py-20 lg:py-24">
      <Container className={`grid items-center gap-12 lg:gap-20 ${img ? "lg:grid-cols-2" : ""}`}>
        {img && (
          // Never shown wider than the image really is, so it stays sharp.
          <div className={`relative mx-auto w-full ${right ? "order-2" : ""}`} style={{ maxWidth: img.width || undefined }}>
            {!right && <div aria-hidden className="absolute -bottom-4 -left-4 size-28 rounded-card bg-brand sm:-bottom-6 sm:-left-6 sm:size-40" />}
            <Img media={img} width={960} sizes="(min-width: 1024px) 45vw, 100vw" className="relative w-full rounded-card object-cover" />
          </div>
        )}
        <div className={right ? "order-1" : ""}>
          <SectionTitle eyebrow={data.eyebrow} title={data.title} />
          <RichText text={data.text} className={`${data.title || data.eyebrow ? "mt-6" : ""} space-y-5 text-[17px] leading-[1.75] text-grey`} />
          {data.buttonText && (
            <div className="mt-8"><Button text={data.buttonText} href={data.buttonLink} variant={data.buttonStyle === "outline" ? "outline" : "solid"} /></div>
          )}
        </div>
      </Container>
    </section>
  );
};

/* ---------- Why join ---------- */

const featureCards: Renderer = async ({ data, media }) => {
  const cards: any[] = data.cards ?? [];
  // Alternating tiles: #0B6E9C with a white icon, #DDF0FA with a blue icon.
  const icons = await Promise.all(cards.map((c, i) => TintedIcon({ media: media[c.icon], color: i % 2 === 0 ? "#ffffff" : "#0b6e9c", className: "size-7" })));
  return (
    <section className="bg-paper py-16 sm:py-20 lg:py-24">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          {data.eyebrow && <Eyebrow className="justify-center">{data.eyebrow}</Eyebrow>}
          {data.title && <h2 className="font-display text-[30px] font-bold leading-[1.12] tracking-tight text-navy sm:text-[38px] lg:text-[44px]"><Lines text={data.title} /></h2>}
          {data.quote && <p className="mt-4 text-lg italic text-grey">{data.quote}</p>}
        </div>
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-6">
          {cards.map((c, i) => {
            const href = realLink(c.link);
            return (
              <li key={i} className="group relative flex flex-col rounded-card border border-border bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-18px_rgba(11,59,82,0.35)] sm:p-8">
                {/* Phone: icon and title side by side. Larger screens: icon above title. */}
                <div className="flex items-center gap-4 sm:block">
                  <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${i % 2 === 0 ? "bg-cta" : "bg-tile"}`}>{icons[i]}</span>
                  <h3 className="font-display text-xl font-bold leading-snug text-navy sm:mt-6">
                    <SmartLink href={c.link} className={href ? "after:absolute after:inset-0 hover:text-cta" : ""}>{c.title}</SmartLink>
                  </h3>
                </div>
                <p className="mt-4 flex-1 leading-relaxed text-grey sm:mt-3">{c.text}</p>
                {c.linkText && (
                  <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cta">
                    {c.linkText}
                    <ArrowRight aria-hidden className={`size-4 ${href ? "transition-transform group-hover:translate-x-1" : ""}`} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
};

/* ---------- Other home sections ---------- */

const imageBanner: Renderer = ({ data, media }) => (
  <section className="py-14 sm:py-20">
    <Container>
      <SmartLink href={data.link} className="block overflow-hidden rounded-card">
        <Img media={media[data.image]} width={1600} sizes="(min-width: 1280px) 1240px, 100vw" className="w-full" />
      </SmartLink>
    </Container>
  </section>
);

/** News and Articles: shown only once at least one article is published. */
const newsList: Renderer = async ({ data }) => {
  const articles = await getPublishedArticles(Math.min(12, Math.max(1, Number(data.count) || 3)));
  if (!articles.length) return null;
  const media = await loadMedia(articles.map((a) => ({ cover: a.coverMediaId })));
  return (
    <section className="bg-paper py-16 sm:py-20 lg:py-24">
      <Container>
        <SectionTitle eyebrow={data.eyebrow} title={data.title} />
        {data.text && <p className="mt-4 max-w-2xl text-grey">{data.text}</p>}
        <div className="mt-10"><NewsCards articles={articles} media={media} /></div>
        {data.buttonText && <Button text={data.buttonText} href={realLink(data.buttonLink) ?? "/news/"} variant="outline" className="mt-10" />}
      </Container>
    </section>
  );
};

export const SECTIONS: Record<string, Renderer> = {
  heroSlider, intro, affiliations, textBand, imageText, featureCards, imageBanner, newsList,
  pageBanner: inner.pageBanner, pageHeader: inner.pageHeader, richText: inner.richText,
  visionMission: inner.visionMission, teamGroup: inner.teamGroup, photoGrid: inner.photoGrid,
  albumGrid: inner.albumGrid, contactInfo: inner.contactInfo, contactForm: inner.contactForm,
  locations: inner.locations,
};
