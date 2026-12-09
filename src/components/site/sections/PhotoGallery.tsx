"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type GalleryPhoto = { src: string; srcSet?: string; full: string; alt: string; width?: number; height?: number; caption?: string };

/**
 * Photo grid with a full-screen viewer: click a photo to see it large, use the arrows,
 * the keyboard (← → Esc) or swipe to move through the album.
 */
export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const touchX = useRef<number | null>(null);
  const count = photos.length;
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + count) % count)), [count]);

  useEffect(() => {
    if (open === null) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", onKey); };
  }, [open, go]);

  const close = () => { setOpen(null); lastFocus.current?.focus(); };
  const current = open === null ? null : photos[open];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {photos.map((p, i) => (
          <li key={i}>
            <button type="button" onClick={(e) => { lastFocus.current = e.currentTarget; setOpen(i); }}
              className="group block w-full overflow-hidden rounded-card bg-light text-left">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} srcSet={p.srcSet} sizes="(min-width: 1024px) 400px, 50vw" alt={p.alt} width={p.width} height={p.height}
                loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              <span className="sr-only">Open photo {i + 1} of {count}</span>
            </button>
            {p.caption && <p className="mt-2 text-sm text-grey">{p.caption}</p>}
          </li>
        ))}
      </ul>

      {current && (
        <div role="dialog" aria-modal="true" aria-label={`Photo ${open! + 1} of ${count}`}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/95 p-4 sm:p-10"
          onClick={(e) => { if (e.target === e.currentTarget) close(); }}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
            touchX.current = null;
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.full} alt={current.alt} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
          <p className="absolute left-1/2 top-5 -translate-x-1/2 text-sm text-soft">{open! + 1} / {count}</p>
          <button ref={closeRef} type="button" onClick={close}
            className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white text-navy hover:bg-light">
            <X aria-hidden className="size-5" /><span className="sr-only">Close</span>
          </button>
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-navy hover:bg-light sm:left-5">
                <ChevronLeft aria-hidden className="size-5" /><span className="sr-only">Previous photo</span>
              </button>
              <button type="button" onClick={() => go(1)} className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-navy hover:bg-light sm:right-5">
                <ChevronRight aria-hidden className="size-5" /><span className="sr-only">Next photo</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
