import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import type { SiteSettings } from "@/lib/types";
import type { MediaMap } from "@/lib/media";
import { Container, SmartLink, SocialLinks } from "./ui";
import { Logo } from "./Logo";

export async function Footer({ settings, media }: { settings: SiteSettings; media: MediaMap }) {
  const { site, footer, social } = settings;
  const logo = await Logo({ media: media[site.logoMenu] ?? media[site.logo], alt: site.name, onDark: true, className: "h-14" });
  const linkCls = "text-soft transition-colors hover:text-white";
  const heading = "font-display text-base font-semibold text-white sm:text-lg";
  return (
    <footer className="bg-navy text-soft">
      {/* Phone: logo block on top, links in 2 columns. Desktop: 12-column row. */}
      <Container className="grid grid-cols-2 gap-x-6 gap-y-10 py-14 lg:grid-cols-12 lg:gap-8 lg:py-20">
        <div className="col-span-2 lg:col-span-3">
          <Link href="/" aria-label={`${site.name} – home`} className="inline-block">{logo}</Link>
          {footer.aboutText && <p className="mt-6 max-w-sm leading-relaxed">{footer.aboutText}</p>}
          {site.email && (
            <SmartLink href={site.emailLink} className={`mt-5 inline-flex items-center gap-2 ${linkCls}`}>
              <Mail aria-hidden className="size-4 text-brand" />{site.email}
            </SmartLink>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {social.followLabel && <span className="text-sm text-white">{social.followLabel}</span>}
            <SocialLinks links={social.links} itemClass="border border-line text-soft hover:border-brand hover:bg-brand hover:text-white" />
          </div>
        </div>

        {footer.columns.map((col, i) => (
          <div key={i} className="lg:col-span-2">
            <h2 className={heading}>{col.title}</h2>
            <ul className="mt-4 space-y-3 sm:mt-5">
              {col.links.map((l, j) => (
                <li key={j}><SmartLink href={l.link} className={linkCls}>{l.label}</SmartLink></li>
              ))}
            </ul>
          </div>
        ))}

        <div className="col-span-2 sm:col-span-1 lg:col-span-3">
          <h2 className={heading}>{footer.talkTitle}</h2>
          <p className="mt-4 leading-relaxed sm:mt-5">
            {footer.talkText}{" "}
            <SmartLink href={footer.talkLink} className="font-medium text-pale">{footer.talkLinkText}</SmartLink>
          </p>
          <ul className="mt-4 space-y-3">
            {footer.phone && (
              <li><SmartLink href={footer.phoneLink} className={`inline-flex items-center gap-2 ${linkCls}`}><Phone aria-hidden className="size-4 shrink-0 text-brand" />{footer.phone}</SmartLink></li>
            )}
            {footer.email && (
              <li><SmartLink href={footer.emailLink} className={`inline-flex items-center gap-2 [overflow-wrap:anywhere] ${linkCls}`}><Mail aria-hidden className="size-4 shrink-0 text-brand" />{footer.email}</SmartLink></li>
            )}
          </ul>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container className="py-6 text-center text-sm">{footer.copyright}</Container>
      </div>
    </footer>
  );
}
