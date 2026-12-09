/**
 * Section renderers for the inner pages (About, Organization, Events, Gallery, albums, Contact).
 * Every section renders only from its own data; nothing here is hard-coded content.
 *
 * Banners that open a page start at the very top, behind the transparent header (like the
 * Home hero): `underHeader` tells PageSections not to add a header-sized gap above them.
 */
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, Mail, MapPin, Phone, Share2, type LucideIcon } from "lucide-react";
import { mediaSrc, mediaSrcSet } from "@/lib/media";
import { realLink } from "@/lib/links";
import { Container, Eyebrow, Img, Lines, RichText, SectionTitle, SmartLink, SocialLinks } from "../ui";
import { PhotoGallery, type GalleryPhoto } from "./PhotoGallery";
import { ContactFormClient } from "./ContactForm";
import { OfficeMap, type MapOffice } from "../OfficeMap";
import { LazyMap } from "../LazyMap";
import { mapEmbedUrl, mapOpenUrl } from "@/lib/maps";
import type { Crumb, Renderer, SectionProps } from "./types";

/* ---------- Shared bits ---------- */

export function Breadcrumbs({ crumbs, strong }: { crumbs: Crumb[]; strong?: boolean }) {
  if (crumbs.length < 2) return null;
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight aria-hidden className="size-3.5 text-grey" />}
              {c.href && !last
                ? <Link href={c.href} className="text-grey hover:text-cta hover:underline">{c.label}</Link>
                : <span aria-current={last ? "page" : undefined} className={`${strong ? "font-semibold" : "font-medium"} text-cta`}>{c.label}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Light blue (#EEF7FC) shades, like the Home hero. On phones the shade covers more of the photo. */
const BLUE = (a: number) => `rgba(238,247,252,${a})`;
function BlueShade() {
  return (
    <>
      <div aria-hidden className="absolute inset-0 md:hidden"
        style={{ background: `linear-gradient(90deg, ${BLUE(0.94)} 0%, ${BLUE(0.88)} 55%, ${BLUE(0.6)} 85%, ${BLUE(0.45)} 100%)` }} />
      <div aria-hidden className="absolute inset-0 hidden md:block lg:hidden"
        style={{ background: `linear-gradient(90deg, ${BLUE(0.93)} 0%, ${BLUE(0.86)} 45%, ${BLUE(0.45)} 70%, ${BLUE(0.08)} 90%, ${BLUE(0)} 100%)` }} />
      <div aria-hidden className="absolute inset-0 hidden lg:block"
        style={{ background: `linear-gradient(90deg, ${BLUE(0.92)} 0%, ${BLUE(0.86)} 34%, ${BLUE(0.55)} 54%, ${BLUE(0.1)} 70%, ${BLUE(0)} 75%)` }} />
      <div aria-hidden className="absolute inset-x-0 top-0 hidden h-[140px] md:block"
        style={{ background: `linear-gradient(180deg, ${BLUE(0.85)} 0%, ${BLUE(0.5)} 45%, ${BLUE(0)} 100%)` }} />
    </>
  );
}

/**
 * Inner-page banner, matching the Home hero: full-width photo (or plain light blue when no photo
 * is set) with the light blue shade, and on the left the breadcrumb, the page title and a short
 * blue line. Opening a page it sits behind the transparent header.
 */
export function Banner({ media, title, eyebrow, first, crumbs }: { media?: SectionProps["media"][number]; title?: string; eyebrow?: string; first: boolean; crumbs: Crumb[] }) {
  const Tag = first ? "h1" : "h2";
  return (
    <section className={`relative flex min-h-[220px] items-center overflow-hidden bg-light md:min-h-[380px] ${first ? "pt-[var(--header-h)]" : ""}`}>
      {media && (
        <>
          <Img media={media} sizes="100vw" width={1920} priority={first} className="absolute inset-0 size-full object-cover object-[50%_35%]" />
          <BlueShade />
        </>
      )}
      <Container className="relative py-8 md:py-14">
        {first && <Breadcrumbs crumbs={crumbs} />}
        {eyebrow && <p className="mt-3 font-display text-sm font-semibold tracking-[0.08em] text-cta">{eyebrow}</p>}
        {title && (
          <Tag className="mt-2 max-w-[760px] font-display text-[34px] font-bold leading-[1.1] tracking-tight text-navy md:mt-3 md:text-[52px] md:leading-[1.06]">
            <Lines text={title} />
          </Tag>
        )}
        <span aria-hidden className="mt-4 block h-1 w-14 rounded-full bg-brand md:mt-5" />
      </Container>
    </section>
  );
}

const sectionPad = "py-16 sm:py-20 lg:py-24";

/* ---------- Page banners ---------- */

/** The page banner: title over the page's banner photo (editable; none = plain light blue). */
export const pageBanner: Renderer = Object.assign(({ data, media, first, crumbs }: SectionProps) => (
  <Banner media={media[data.backgroundImage]} title={data.title} first={first} crumbs={crumbs} />
), { underHeader: () => true });

/** Which part of the banner photo stays in view in the wide strip (admin: top / centre / bottom). */
const FOCUS: Record<string, string> = { top: "object-top", center: "object-center", bottom: "object-bottom" };

/**
 * "Title, then photo strip" banner (About). Light blue top with the breadcrumb, label, title and a
 * short blue line on the left; below it a wide rounded photo strip in full colour, sitting across
 * the line where the light blue turns to white. Without a photo only the light blue title area shows.
 */
function TitleStripBanner({ media, title, eyebrow, focus, crumbs }: { media?: SectionProps["media"][number]; title?: string; eyebrow?: string; focus?: string; crumbs: Crumb[] }) {
  return (
    <section className={`bg-light pt-[calc(var(--header-h)+2.5rem)] md:pt-[calc(var(--header-h)+3.5rem)] ${media ? "" : "pb-12 md:pb-16"}`}>
      <Container>
        <Breadcrumbs crumbs={crumbs} strong />
        {eyebrow && <p className="mt-4 font-display text-sm font-semibold tracking-[0.14em] text-cta">{eyebrow}</p>}
        {title && (
          <h1 className="mt-2 max-w-[760px] font-display text-[34px] font-bold leading-[1.1] tracking-tight text-navy md:mt-3 md:text-[56px] md:leading-[1.05]">
            <Lines text={title} />
          </h1>
        )}
        <span aria-hidden className="mt-4 block h-1 w-14 rounded-full bg-brand md:mt-5" />
      </Container>
      {media && (
        // Hard split behind the strip: light blue above, white below (no fade).
        <div className="mt-8 bg-[linear-gradient(180deg,var(--color-light)_50%,#fff_50%)] md:mt-10 md:bg-[linear-gradient(180deg,var(--color-light)_46%,#fff_46%)]">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-8">
            <Img media={media} sizes="(min-width: 1280px) 1240px, 100vw" width={2400} priority
              className={`aspect-[16/10] w-full rounded-2xl object-cover shadow-[0_30px_60px_-30px_rgba(11,59,82,0.5)] md:aspect-[21/7] md:rounded-[24px] ${FOCUS[focus ?? ""] ?? "object-center"}`} />
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Banner with a background picture, small label and heading.
 * Opening a page (About): the "title, then photo strip" banner.
 * Further down a page (Contact): a band with the picture behind centred text.
 */
export const pageHeader: Renderer = Object.assign(({ data, media, first, crumbs }: SectionProps) => {
  const bg = media[data.backgroundImage];
  if (first) return <TitleStripBanner media={bg} title={data.title} eyebrow={data.eyebrow} focus={data.focus} crumbs={crumbs} />;
  return (
    <section className="relative overflow-hidden bg-light">
      {bg && <Img media={bg} sizes="100vw" width={1920} className="absolute inset-0 size-full object-cover" />}
      <Container className="relative py-16 text-center sm:py-24">
        <div className="mx-auto max-w-3xl">
          {data.eyebrow && <Eyebrow className="justify-center">{data.eyebrow}</Eyebrow>}
          {data.title && <h2 className="font-display text-[30px] font-bold leading-[1.12] tracking-tight text-navy sm:text-[38px] lg:text-[44px]"><Lines text={data.title} /></h2>}
        </div>
      </Container>
    </section>
  );
}, { underHeader: () => true });

/* ---------- Text ---------- */

/**
 * Text section. When it opens a page and has a title (Organization), the title is shown as the
 * page's light blue title banner and the text follows below.
 */
export const richText: Renderer = Object.assign(({ data, first, crumbs }: SectionProps) => {
  const body = <RichText text={data.text} className="space-y-5 text-[17px] leading-[1.8] text-grey" />;
  if (first && data.title) {
    return (
      <>
        {pageBanner({ data: { title: data.title }, first, crumbs } as SectionProps)}
        <section className="bg-white py-14 sm:py-20"><Container><div className="mx-auto max-w-[860px]">{body}</div></Container></section>
      </>
    );
  }
  return (
    <section className="bg-white py-10 sm:py-12">
      <Container>
        <div className="mx-auto max-w-[860px]">
          {data.title && <h2 className="mb-6 font-display text-[30px] font-bold leading-[1.12] tracking-tight text-navy sm:text-[38px]"><Lines text={data.title} /></h2>}
          {body}
        </div>
      </Container>
    </section>
  );
}, { underHeader: (d: any) => !!d.title });

/* ---------- About: vision & mission ---------- */

export const visionMission: Renderer = ({ data, media }: SectionProps) => {
  const cards = [data.vision, data.mission].filter(Boolean);
  return (
    <section className={`bg-paper ${sectionPad}`}>
      <Container className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        {cards.map((c: any, i: number) => (
          <article key={i} className="flex flex-col overflow-hidden rounded-card border border-border bg-white">
            {media[c.image] && <Img media={media[c.image]} width={960} sizes="(min-width: 1024px) 600px, 100vw" className="aspect-[16/9] w-full object-cover" />}
            <div className="relative flex-1 p-6 pt-12 sm:p-9 sm:pt-14">
              {media[c.icon] && (
                <span className="absolute -top-9 left-6 grid size-[72px] place-items-center rounded-2xl bg-cta p-3.5 shadow-[0_12px_24px_-12px_rgba(11,59,82,0.6)] sm:left-9">
                  <Img media={media[c.icon]} width={480} sizes="48px" className="size-full object-contain" />
                </span>
              )}
              {c.title && <h2 className="font-display text-2xl font-bold text-navy sm:text-[28px]">{c.title}</h2>}
              {c.text && <p className="mt-4 text-[17px] leading-relaxed text-grey"><Lines text={c.text} /></p>}
              {c.lines?.length > 0 && (
                <ul className="mt-5 space-y-3.5">
                  {c.lines.map((l: string, j: number) => (
                    <li key={j} className="flex gap-3 text-[17px] leading-relaxed text-grey">
                      <span aria-hidden className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-tile text-cta"><Check className="size-3.5" strokeWidth={3} /></span>
                      {l}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))}
      </Container>
    </section>
  );
};

/* ---------- Organization: people ---------- */

export const teamGroup: Renderer = ({ data, media }: SectionProps) => {
  const members: any[] = data.members ?? [];
  return (
    <section className="bg-white py-12 sm:py-16 [&+&]:pt-0">
      <Container>
        {data.title && <h2 className="text-center font-display text-[26px] font-bold tracking-tight text-navy sm:text-[34px]"><Lines text={data.title} /></h2>}
        {/* Rows are centred, so a last row with fewer people sits in the middle. */}
        <ul className="mt-8 flex flex-wrap justify-center gap-4 sm:mt-10 sm:gap-6">
          {members.map((m, i) => (
            <li key={i} className="flex w-[calc(50%-8px)] flex-col items-center rounded-card border border-border bg-white p-4 text-center sm:w-[calc(50%-12px)] md:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)] transition hover:shadow-[0_16px_36px_-18px_rgba(11,59,82,0.35)] sm:p-6">
              {media[m.photo] && <Img media={media[m.photo]} width={480} sizes="160px" fallbackAlt={m.name} className="size-24 rounded-full bg-light object-cover sm:size-32" />}
              <h3 className="mt-4 font-display text-lg font-bold leading-snug text-navy">
                <SmartLink href={m.link} className={realLink(m.link) ? "hover:text-cta" : ""}>{m.name}</SmartLink>
              </h3>
              {m.role && <p className="mt-1 text-sm text-grey">{m.role}</p>}
              {m.email && <SmartLink href={`mailto:${m.email}`} className="mt-2 text-sm text-cta hover:underline">{m.email}</SmartLink>}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
};

/* ---------- Photos ---------- */

export const photoGrid: Renderer = ({ data, media, pageTitle }: SectionProps) => {
  const label = data.title || pageTitle;
  const photos: GalleryPhoto[] = (data.photos ?? []).flatMap((p: any, i: number) => {
    const m = media[p.image];
    if (!m) return [];
    return [{
      src: mediaSrc(m, 960), srcSet: mediaSrcSet(m), full: mediaSrc(m, 2400),
      alt: m.alt || p.caption || `${label} – photo ${i + 1}`, width: m.width ?? undefined, height: m.height ?? undefined, caption: p.caption,
    }];
  });
  return (
    <section className={`bg-white ${sectionPad}`}>
      <Container>
        {data.title && <SectionTitle title={data.title} className="mb-10" />}
        <PhotoGallery photos={photos} />
      </Container>
    </section>
  );
};

export const albumGrid: Renderer = ({ data, media }: SectionProps) => (
  <section className={`bg-white ${sectionPad}`}>
    <Container>
      {data.title && <SectionTitle title={data.title} className="mb-10" />}
      <ul className="grid gap-6 sm:grid-cols-2 lg:gap-8">
        {(data.albums ?? []).map((a: any, i: number) => {
          const href = a.album ? `/${a.album.replace(/^\/+|\/+$/g, "")}/` : "";
          return (
            <li key={i} className="group relative overflow-hidden rounded-card border border-border bg-white transition hover:shadow-[0_20px_40px_-20px_rgba(11,59,82,0.4)]">
              <div className="overflow-hidden bg-light">
                <Img media={media[a.cover]} width={960} sizes="(min-width: 640px) 600px, 100vw" fallbackAlt={a.title}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              </div>
              <div className="flex items-end justify-between gap-4 p-6">
                <div>
                  {a.label && <p className="text-sm font-medium text-cta">{a.label}</p>}
                  <h3 className="mt-1 font-display text-2xl font-bold text-navy">
                    <SmartLink href={href} className="after:absolute after:inset-0">{a.title}</SmartLink>
                  </h3>
                </div>
                {a.buttonText && (
                  <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-light px-4 py-2 text-sm font-semibold text-cta transition-colors group-hover:bg-cta group-hover:text-white">
                    {a.buttonText}<ArrowRight aria-hidden className="size-4" />
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Container>
  </section>
);

/* ---------- Contact ---------- */

const CONTACT_ICONS: Record<string, LucideIcon> = { mail: Mail, "map-pin": MapPin, share: Share2, phone: Phone };

export const contactInfo: Renderer = ({ data, settings }: SectionProps) => {
  // A box with "Show map" on (and a readable location) is shown wide below the others, with its map.
  const boxes = (data.boxes ?? []).map((b: any, i: number) => ({ b, i, embed: b.showMap ? mapEmbedUrl(b.mapLocation) : null }));
  const plain = boxes.filter((x: any) => !x.embed);
  const wide = boxes.filter((x: any) => x.embed);
  const cols = plain.length >= 3 ? "md:grid-cols-3" : plain.length === 2 ? "md:grid-cols-2" : "";

  const details = (b: any, i: number) => {
    const Icon = CONTACT_ICONS[b.icon] ?? Mail;
    return (
      <>
        <span className={`grid size-14 place-items-center rounded-2xl ${i % 2 === 0 ? "bg-cta text-white" : "bg-tile text-cta"}`}><Icon aria-hidden className="size-6" /></span>
        {b.title && <h2 className="mt-5 font-display text-xl font-bold text-navy">{b.title}</h2>}
        {b.text && <p className="mt-2 text-grey">{b.text}</p>}
        {b.items?.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {b.items.map((it: any, j: number) => (
              <li key={j}><SmartLink href={it.link} className="text-grey [overflow-wrap:anywhere] hover:text-cta">{it.text}</SmartLink></li>
            ))}
          </ul>
        )}
        {b.showSocial && <SocialLinks links={settings.social.links} className="mt-4" itemClass="bg-light text-navy hover:bg-cta hover:text-white" />}
      </>
    );
  };

  return (
    <section className="bg-white pt-16 sm:pt-20">
      <Container className="space-y-5 lg:space-y-6">
        {plain.length > 0 && (
          <ul className={`grid gap-5 lg:gap-6 ${cols}`}>
            {plain.map(({ b, i }: any) => <li key={i} className="rounded-card border border-border bg-white p-6 sm:p-8">{details(b, i)}</li>)}
          </ul>
        )}
        {wide.map(({ b, i, embed }: any) => (
          <div key={i} className="grid gap-6 rounded-card border border-border bg-white p-6 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
            <div className="self-center">{details(b, i)}</div>
            <LazyMap embed={embed} open={mapOpenUrl(b.mapLocation)} title={b.title ? `Map: ${b.title}` : "Map"} buttonText={data.mapButtonText} />
          </div>
        ))}
      </Container>
    </section>
  );
};

export const contactForm: Renderer = ({ data }: SectionProps) => (
  <section className={`bg-white ${sectionPad}`}>
    <Container className="grid gap-10 lg:grid-cols-[1fr_340px] lg:gap-12">
      <div className="rounded-card border border-border bg-white p-6 sm:p-10">
        {data.title && <h2 className="mb-6 font-display text-[28px] font-bold tracking-tight text-navy sm:text-[34px]">{data.title}</h2>}
        <ContactFormClient
          namePlaceholder={data.namePlaceholder} emailPlaceholder={data.emailPlaceholder} phonePlaceholder={data.phonePlaceholder}
          companyPlaceholder={data.companyPlaceholder} messagePlaceholder={data.messagePlaceholder}
          consentText={data.consentText} buttonText={data.buttonText} />
      </div>
      {(data.callLabel || data.callPhone) && (
        <aside className="self-start rounded-card bg-navy p-8 text-soft">
          <span className="grid size-14 place-items-center rounded-2xl bg-brand text-white"><Phone aria-hidden className="size-6" /></span>
          {data.callLabel && <p className="mt-5 font-display text-lg font-semibold text-white">{data.callLabel}</p>}
          {data.callPhone && <SmartLink href={data.callLink} className="mt-2 block font-display text-2xl font-bold text-pale hover:text-white">{data.callPhone}</SmartLink>}
        </aside>
      )}
    </Container>
  </section>
);

export const locations: Renderer = ({ data }: SectionProps) => {
  const offices: any[] = data.offices ?? [];
  // With "Show map" on for any office: one map, with a button per office to switch it.
  const mapped = offices.map((o) => {
    const on = o.showMap !== false;
    return { ...o, embed: on ? mapEmbedUrl(o.mapLocation) : null, open: on ? mapOpenUrl(o.mapLocation) : null };
  });
  if (mapped.some((o) => o.embed)) {
    const list: MapOffice[] = mapped.map(({ name, email, emailLink, phone, phoneLink, mapLinkText, mapLink, embed, open }) =>
      ({ name, email, emailLink, phone, phoneLink, mapLinkText, mapLink, embed, open }));
    return (
      <section className={`bg-paper ${sectionPad}`}>
        <Container>
          <SectionTitle eyebrow={data.eyebrow} title={data.title} className="mx-auto max-w-3xl text-center [&_p]:justify-center" />
          <OfficeMap offices={list} buttonText={data.mapButtonText} />
        </Container>
      </section>
    );
  }
  return <OfficeCards data={data} />;
};

const OfficeCards = ({ data }: { data: any }) => (
  <section className={`bg-paper ${sectionPad}`}>
    <Container>
      <SectionTitle eyebrow={data.eyebrow} title={data.title} className="mx-auto max-w-3xl text-center [&_p]:justify-center" />
      <ul className="mt-12 grid gap-5 md:grid-cols-3 lg:gap-6">
        {(data.offices ?? []).map((o: any, i: number) => (
          <li key={i} className="flex flex-col rounded-card border border-border bg-white p-6 sm:p-8">
            {o.name && <h3 className="font-display text-xl font-bold text-navy">{o.name}</h3>}
            <ul className="mt-4 flex-1 space-y-2.5 text-grey">
              {o.email && <li><SmartLink href={o.emailLink} className="inline-flex items-center gap-2 [overflow-wrap:anywhere] hover:text-cta"><Mail aria-hidden className="size-4 shrink-0 text-cta" />{o.email}</SmartLink></li>}
              {o.phone && <li><SmartLink href={o.phoneLink} className="inline-flex items-center gap-2 hover:text-cta"><Phone aria-hidden className="size-4 shrink-0 text-cta" />{o.phone}</SmartLink></li>}
            </ul>
            {o.mapLinkText && (
              <SmartLink href={o.mapLink} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cta hover:underline">
                <MapPin aria-hidden className="size-4" />{o.mapLinkText}
              </SmartLink>
            )}
          </li>
        ))}
      </ul>
    </Container>
  </section>
);
