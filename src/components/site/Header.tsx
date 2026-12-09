import Link from "next/link";
import { Mail } from "lucide-react";
import type { SiteSettings } from "@/lib/types";
import type { MediaMap } from "@/lib/media";
import { Container, SmartLink, SocialLinks } from "./ui";
import { Logo } from "./Logo";
import { HeaderShell, MobileMenu, NavLinks } from "./Nav";

/** Light header: transparent over the top photo, white once scrolled (see HeaderShell). */
export async function Header({ settings, media }: { settings: SiteSettings; media: MediaMap }) {
  const { site, menu, social } = settings;
  const logoMedia = media[site.logoMenu] ?? media[site.logo];
  const logo = await Logo({ media: logoMedia, alt: site.name, className: "h-12 lg:h-14" });
  const logoSmall = await Logo({ media: logoMedia, alt: site.name, className: "h-10" });

  return (
    <>
      <a href="#main" className="sr-only z-[60] rounded bg-cta px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <HeaderShell>
        <Container className="flex h-full items-center justify-between gap-6">
          <Link href="/" className="shrink-0" aria-label={`${site.name} – home`}>{logo}</Link>
          <nav aria-label="Main" className="hidden lg:block"><NavLinks items={menu} /></nav>
          <MobileMenu
            items={menu}
            logo={logoSmall}
            followLabel={social.menuFollowLabel}
            social={<SocialLinks links={social.links} itemClass="bg-light text-navy hover:bg-cta hover:text-white" />}
            email={site.email ? (
              <SmartLink href={site.emailLink} className="inline-flex items-center gap-2 text-ink"><Mail aria-hidden className="size-4 text-cta" />{site.email}</SmartLink>
            ) : null}
          />
        </Container>
      </HeaderShell>
    </>
  );
}
