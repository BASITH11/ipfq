"use client";
/**
 * Contact page "Locations": the office details on the left and ONE map on the right
 * (below on phones). With several offices, a button per office switches both.
 * The map only loads when it scrolls near the screen, so it does not slow the page down.
 */
import { useRef, useState, type KeyboardEvent } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { SmartLink } from "./ui";
import { LazyMap } from "./LazyMap";

export type MapOffice = {
  name?: string; email?: string; emailLink?: string; phone?: string; phoneLink?: string;
  mapLinkText?: string; mapLink?: string;
  /** Prepared on the server from the admin "Map location" field; null when the map is off. */
  embed: string | null; open: string | null;
};

export function OfficeMap({ offices, buttonText }: { offices: MapOffice[]; buttonText?: string }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const several = offices.length > 1;
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "Home" ? -i : e.key === "End" ? offices.length - 1 - i : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + offices.length) % offices.length;
    setActive(n);
    tabs.current[n]?.focus();
  };
  const o = offices[active];

  return (
    <div className="mt-12">
      {several && (
        <div role="tablist" aria-label="Offices" className="mb-5 flex flex-wrap justify-center gap-2 lg:justify-start">
          {offices.map((x, i) => (
            <button key={i} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`office-tab-${i}`} aria-controls="office-panel"
              aria-selected={i === active} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)} onKeyDown={(e) => onKey(e, i)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cta ${i === active ? "border-cta bg-cta text-white" : "border-border bg-white text-navy hover:border-cta hover:text-cta"}`}>
              <MapPin aria-hidden className="size-4" />{x.name || `Office ${i + 1}`}
            </button>
          ))}
        </div>
      )}

      <div id="office-panel" role={several ? "tabpanel" : undefined} aria-labelledby={several ? `office-tab-${active}` : undefined}
        className={`grid gap-6 rounded-card border border-border bg-white p-5 sm:p-8 lg:gap-10 ${o.embed ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
        {/* Every office's details are in the page (for search engines); only the chosen one is shown. */}
        <div className="self-center">
          {offices.map((x, i) => (
            <div key={i} hidden={i !== active}>
              {x.name && <h3 className="font-display text-2xl font-bold text-navy">{x.name}</h3>}
              <ul className="mt-5 space-y-3 text-grey">
                {x.email && <li><SmartLink href={x.emailLink} className="inline-flex items-center gap-3 [overflow-wrap:anywhere] hover:text-cta"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-light text-cta"><Mail aria-hidden className="size-4" /></span>{x.email}</SmartLink></li>}
                {x.phone && <li><SmartLink href={x.phoneLink} className="inline-flex items-center gap-3 hover:text-cta"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-light text-cta"><Phone aria-hidden className="size-4" /></span>{x.phone}</SmartLink></li>}
              </ul>
              {x.mapLinkText && (
                <SmartLink href={x.mapLink} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cta hover:underline">
                  <MapPin aria-hidden className="size-4" />{x.mapLinkText}
                </SmartLink>
              )}
            </div>
          ))}
        </div>

        {o.embed && <LazyMap embed={o.embed} open={o.open} title={o.name ? `Map: ${o.name}` : "Map"} buttonText={buttonText} />}
      </div>
    </div>
  );
}
