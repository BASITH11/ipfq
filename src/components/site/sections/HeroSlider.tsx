"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Slide = { image: ReactNode; title: string };
type Props = {
  slides: Slide[];
  /** The text block (intro, text band, buttons), rendered by the server. */
  content?: ReactNode;
  intervalMs?: number;
};

/**
 * Hero photo slider (no library).
 * - Tablet/desktop: 720 px tall from the very top of the page (behind the transparent header);
 *   the photo fills the width, with a light blue shade at the top (for the menu) and on the left
 *   (behind the text). The text is centred in the area below the header.
 * - Phone: below the white header, the whole photo in its real shape (1920:903, nothing cropped),
 *   then the text on white.
 * Auto-plays every 6 s; pauses on hover/focus and for visitors who prefer reduced motion.
 * Previous/next arrows, dots, and swipe on touch screens.
 */
export function HeroSlider({ slides, content, intervalMs = 6000 }: Props) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => { setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (paused || reduced || count < 2) return;
    const t = setTimeout(() => go(index + 1), intervalMs);
    return () => clearTimeout(t);
  }, [index, paused, reduced, count, go, intervalMs]);

  const arrow = "pointer-events-auto grid place-items-center rounded-full bg-white text-navy shadow-[0_6px_18px_-6px_rgba(11,59,82,0.45)] transition-colors hover:bg-light size-8 sm:size-10 md:size-12";
  const title = slides[index]?.title;

  return (
    <section
      aria-roledescription="carousel" aria-label="Highlights"
      className="relative overflow-hidden bg-white pt-[var(--header-h)] md:h-[720px] md:pt-0"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}
    >
      {/* Photos: real shape on phones; fill the whole hero from tablet up. */}
      <div
        className="relative aspect-[1920/903] w-full bg-light md:absolute md:inset-0 md:aspect-auto"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        {slides.map((s, i) => (
          <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`} aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${i === index ? "opacity-100" : "opacity-0"}`}>
            {s.image}
          </div>
        ))}

        {/* Light blue (#EEF7FC) shades (tablet/desktop only): ~92% on the far left fading to clear by
            75% across, and ~85% at the top (140 px) so the dark menu is readable on any photo. */}
        {/* Tablet: the text covers most of the width, so the shade reaches further across there. */}
        <div aria-hidden className="absolute inset-0 hidden md:block lg:hidden"
          style={{ background: "linear-gradient(90deg, rgba(238,247,252,.93) 0%, rgba(238,247,252,.86) 55%, rgba(238,247,252,.5) 80%, rgba(238,247,252,.12) 100%)" }} />
        <div aria-hidden className="absolute inset-0 hidden lg:block"
          style={{ background: "linear-gradient(90deg, rgba(238,247,252,.92) 0%, rgba(238,247,252,.86) 34%, rgba(238,247,252,.55) 54%, rgba(238,247,252,.1) 70%, rgba(238,247,252,0) 75%)" }} />
        <div aria-hidden className="absolute inset-x-0 top-0 hidden h-[140px] md:block"
          style={{ background: "linear-gradient(180deg, rgba(238,247,252,.85) 0%, rgba(238,247,252,.5) 45%, rgba(238,247,252,0) 100%)" }} />

        {title && (
          <p className="absolute bottom-10 right-4 max-w-[60%] rounded-full bg-navy/70 px-4 py-1.5 text-right text-sm text-white md:bottom-14 md:right-8">{title}</p>
        )}

        {count > 1 && (
          <>
            <div className="pointer-events-none absolute inset-x-2 top-1/2 z-10 flex -translate-y-1/2 justify-between sm:inset-x-3 md:inset-x-5">
              <button type="button" onClick={() => go(index - 1)} aria-label="Previous slide" className={arrow}>
                <ChevronLeft aria-hidden className="size-4 md:size-5" />
              </button>
              <button type="button" onClick={() => go(index + 1)} aria-label="Next slide" className={arrow}>
                <ChevronRight aria-hidden className="size-4 md:size-5" />
              </button>
            </div>
            <ol className="absolute inset-x-0 bottom-2.5 z-10 flex justify-center gap-1.5 md:bottom-7 md:gap-2">
              {slides.map((_, i) => (
                <li key={i}>
                  <button type="button" onClick={() => go(i)} aria-label={`Show slide ${i + 1}`} aria-current={i === index}
                    className="grid h-5 place-items-center px-0.5">
                    <span className={`block h-1.5 rounded-full transition-all md:h-2 ${i === index ? "w-6 bg-brand md:w-8" : "w-1.5 bg-[#d3dde3] shadow-[0_0_0_1px_rgba(11,59,82,0.08)] hover:bg-white md:w-2"}`} />
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>

      {/* Text: below the photo on phones; over the shaded left side from tablet up. */}
      {content && (
        <div className="relative md:pointer-events-none md:absolute md:inset-0 md:flex md:items-center md:pt-[var(--header-h)]">
          <div className="mx-auto w-full max-w-[1240px] px-5 py-9 sm:px-8 md:px-24 md:py-0 min-[1460px]:px-8">
            <div className="max-w-[600px] md:pointer-events-auto">{content}</div>
          </div>
        </div>
      )}
    </section>
  );
}
