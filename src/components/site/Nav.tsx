"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { LinkItem } from "@/lib/types";
import { realLink } from "@/lib/links";

const norm = (p: string) => "/" + p.replace(/^\/+|\/+$/g, "");
function isActive(pathname: string, link: string) {
  const l = realLink(link);
  if (!l || !l.startsWith("/")) return false;
  const a = norm(pathname), b = norm(l);
  return b === "/" ? a === "/" : a === b || a.startsWith(b + "/");
}

/**
 * Fixed header shell.
 * - Phone (< 768 px): always solid light blue (#EEF7FC) with a soft shadow.
 * - Tablet/desktop: transparent over the top photo; after 80 px of scrolling it fades (0.3 s) to
 *   solid light blue (#EEF7FC) with a soft shadow and a thin #D6E8F2 line. It is fixed the whole time, so nothing on the
 *   page moves when it changes.
 */
export function HeaderShell({ children }: { children: ReactNode }) {
  const [solid, setSolid] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const update = () => setSolid(window.scrollY > 80);
    update();
    // Turn on the fade only after the first check, so a page opened half-way down doesn't flash.
    const t = requestAnimationFrame(() => setReady(true));
    window.addEventListener("scroll", update, { passive: true });
    return () => { cancelAnimationFrame(t); window.removeEventListener("scroll", update); };
  }, []);
  return (
    <header
      data-solid={solid || undefined}
      className={`fixed inset-x-0 top-0 z-40 h-[var(--header-h)] border-b border-edge bg-light shadow-[0_8px_24px_-14px_rgba(11,59,82,0.35)] ${ready ? "transition-[background-color,box-shadow,border-color] duration-300 ease-out" : ""} ${solid ? "" : "md:border-transparent md:bg-transparent md:shadow-none"}`}
    >
      {children}
    </header>
  );
}

function NavItem({ item, className, onClick }: { item: LinkItem; className: string; onClick?: () => void }) {
  const pathname = usePathname() ?? "/";
  const href = realLink(item.link);
  const active = isActive(pathname, item.link);
  if (!href) return <span className={className}>{item.label}</span>;
  return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined} className={`${className} ${active ? "is-active" : ""}`}>
      {item.label}
    </Link>
  );
}

export function NavLinks({ items }: { items: LinkItem[] }) {
  return (
    <ul className="flex items-center gap-1">
      {items.map((item, i) => (
        <li key={i} className={item.highlight ? "ml-3" : ""}>
          <NavItem item={item}
            className={item.highlight
              ? "inline-flex rounded-full bg-cta px-6 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-cta-hover"
              : "relative px-4 py-2 text-[15px] font-medium text-navy transition-colors after:absolute after:inset-x-4 after:-bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-brand after:transition-transform hover:text-cta hover:after:scale-x-100 [&.is-active]:after:scale-x-100"} />
        </li>
      ))}
    </ul>
  );
}

type MobileProps = { items: LinkItem[]; logo: ReactNode; followLabel: string; social: ReactNode; email: ReactNode };
export function MobileMenu({ items, logo, followLabel, social, email }: MobileProps) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); openRef.current?.focus(); };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button ref={openRef} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-menu"
        className="grid size-11 place-items-center rounded-full border border-border bg-white text-navy hover:bg-light">
        <Menu aria-hidden className="size-6" />
        <span className="sr-only">Open menu</span>
      </button>

      {/* overflow-hidden: the closed panel sits off-screen and must not widen the page on phones */}
      <div className={`fixed inset-0 z-50 overflow-hidden transition ${open ? "visible" : "invisible"}`} aria-hidden={!open}>
        <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-navy/60 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} />
        <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu"
          className={`absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col bg-white text-ink shadow-2xl transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            {logo}
            <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-light">
              <X aria-hidden className="size-6" />
              <span className="sr-only">Close menu</span>
            </button>
          </div>
          <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4 py-4">
            <ul className="space-y-1">
              {items.map((item, i) => (
                <li key={i}>
                  <NavItem item={item} onClick={() => setOpen(false)}
                    className={item.highlight
                      ? "mt-3 block rounded-full bg-cta px-5 py-3 text-center text-lg font-semibold text-white"
                      : "block rounded-xl px-4 py-3 font-display text-lg font-medium text-navy hover:bg-light [&.is-active]:bg-light [&.is-active]:text-cta"} />
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-4 border-t border-border px-6 py-6">
            {email}
            {followLabel && <p className="font-display text-sm font-bold text-navy">{followLabel}</p>}
            {social}
          </div>
        </div>
      </div>
    </div>
  );
}
