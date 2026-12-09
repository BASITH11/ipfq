/** Small shared building blocks for the public site. */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { mediaSrc, mediaSrcSet, type Media } from "@/lib/media";
import { realLink, isExternal } from "@/lib/links";
import { SOCIAL_ICONS } from "./social-icons";

/* ---------- Images ---------- */

type ImgProps = {
  media: Media | undefined;
  /** Responsive hint, e.g. "(min-width: 1024px) 50vw, 100vw" */
  sizes?: string;
  className?: string;
  /** Used when the image has no alt text of its own. "" marks it as decorative. */
  fallbackAlt?: string;
  /** Above-the-fold images load immediately; everything else lazy-loads. */
  priority?: boolean;
  width?: number;
};
export function Img({ media, sizes = "100vw", className, fallbackAlt = "", priority, width = 1600 }: ImgProps) {
  if (!media) return null;
  const srcSet = mediaSrcSet(media);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={mediaSrc(media, width)}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      width={media.width || undefined}
      height={media.height || undefined}
      alt={media.alt || fallbackAlt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={className}
    />
  );
}

/* ---------- Text ---------- */

/** Plain text with "\n\n" = new paragraph and "\n" = line break. Never renders HTML. */
export function RichText({ text, className, paragraphClass }: { text: string; className?: string; paragraphClass?: string }) {
  if (!text) return null;
  return (
    <div className={className}>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className={paragraphClass}><Lines text={p} /></p>
      ))}
    </div>
  );
}

/** Keeps the line breaks of a text ("Indian Business and\nProfessional Council"). */
export function Lines({ text }: { text: string }) {
  return <>{text.split("\n").map((line, j) => (j === 0 ? line : [<br key={j} />, line]))}</>;
}

/* ---------- Links & buttons ---------- */

type SmartLinkProps = { href: string | null | undefined; className?: string; children: ReactNode; label?: string };
/** A real link when it goes somewhere; plain text (same look) when the link is empty or "#". */
export function SmartLink({ href, className, children, label }: SmartLinkProps) {
  const h = realLink(href);
  if (!h) return <span className={className}>{children}</span>;
  if (h.startsWith("/")) return <Link href={h} className={className} aria-label={label}>{children}</Link>;
  return (
    <a href={h} className={className} aria-label={label}
      {...(isExternal(h) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  );
}

const btnBase = "inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-[15px] font-semibold transition-colors";
export const btnStyles = {
  solid: `${btnBase} bg-cta text-white hover:bg-cta-hover`,
  outline: `${btnBase} border-2 border-cta text-cta hover:bg-cta hover:text-white`,
  light: `${btnBase} bg-white text-navy hover:bg-light`,
};

/** A button. When its link is empty or "#", the text still shows but nothing is clickable. */
export function Button({ text, href, variant = "solid", className = "" }: { text: string; href: string; variant?: keyof typeof btnStyles; className?: string }) {
  if (!text) return null;
  const live = realLink(href);
  return (
    <SmartLink href={href} className={`${btnStyles[variant]} ${live ? "" : "cursor-default"} ${className}`}>
      {text}
      {live && <ArrowRight aria-hidden className="size-4" />}
    </SmartLink>
  );
}

/* ---------- Headings ---------- */

export function Eyebrow({ children, dark, className = "" }: { children: ReactNode; dark?: boolean; className?: string }) {
  if (!children) return null;
  return (
    <p className={`mb-4 flex items-center gap-3 font-display text-sm font-semibold tracking-[0.08em] ${dark ? "text-pale" : "text-cta"} ${className}`}>
      <span aria-hidden className={`h-0.5 w-8 ${"bg-brand"}`} />
      {children}
    </p>
  );
}

export function SectionTitle({ eyebrow, title, dark, className = "" }: { eyebrow?: string; title?: string; dark?: boolean; className?: string }) {
  if (!eyebrow && !title) return null;
  return (
    <div className={className}>
      {eyebrow && <Eyebrow dark={dark}>{eyebrow}</Eyebrow>}
      {title && (
        <h2 className={`font-display text-[30px] font-bold leading-[1.12] tracking-tight sm:text-[38px] lg:text-[44px] ${dark ? "text-white" : "text-navy"}`}>
          <Lines text={title} />
        </h2>
      )}
    </div>
  );
}

/* ---------- Social ---------- */

export function SocialLinks({ links, className = "", itemClass = "" }: { links: { platform: string; url: string }[]; className?: string; itemClass?: string }) {
  const items = links.filter((l) => SOCIAL_ICONS[l.platform]);
  if (!items.length) return null;
  return (
    <ul className={`flex items-center gap-2 ${className}`}>
      {items.map((l) => {
        const icon = SOCIAL_ICONS[l.platform];
        return (
          <li key={l.platform}>
            <SmartLink href={l.url} label={icon.label} className={`grid size-9 place-items-center rounded-full transition-colors ${itemClass}`}>
              <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">{icon.shape}</svg>
              <span className="sr-only">{icon.label}</span>
            </SmartLink>
          </li>
        );
      })}
    </ul>
  );
}

export const Container = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto w-full max-w-[1240px] px-5 sm:px-8 ${className}`}>{children}</div>
);
