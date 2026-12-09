"use client";
/**
 * A Google map that only loads when it scrolls near the screen (so it does not slow the page),
 * with an "Open in Google Maps" button under it. 380px tall on desktop, 260px on phones.
 */
import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";

export function LazyMap({ embed, open, title, buttonText }: { embed: string; open: string | null; title: string; buttonText?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    if (!("IntersectionObserver" in window)) { setNear(true); return; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return (
    <div ref={box}>
      <div className="h-[260px] overflow-hidden rounded-[20px] border border-border bg-light lg:h-[380px]">
        {near && (
          <iframe key={embed} src={embed} title={title} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="block size-full border-0" />
        )}
      </div>
      {open && buttonText && (
        <a href={open} target="_blank" rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-cta px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-cta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta">
          {buttonText}<ExternalLink aria-hidden className="size-4" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}
