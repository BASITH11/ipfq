"use client";
/**
 * "Map location" field: type or paste a place and see the map update below it.
 * Short Google share links (maps.app.goo.gl/…) are expanded to the full link automatically.
 */
import { useEffect, useState } from "react";
import { ExternalLink, Loader2, MapPinOff } from "lucide-react";
import { expandMapLink } from "@/lib/admin/content-actions";
import { isShortMapLink, mapEmbedUrl, mapOpenUrl } from "@/lib/maps";
import { inputCls } from "./styles";
import { useCsrf } from "./ui";

export function MapField({ id, value, onChange, showMap }: { id: string; value: string; onChange: (v: string) => void; showMap?: boolean }) {
  const csrf = useCsrf();
  // The preview follows the typing after a short pause, so the map does not reload on every key.
  const [shown, setShown] = useState(value);
  const [expanding, setExpanding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setShown(value), 700);
    return () => clearTimeout(t);
  }, [value]);

  useEffect(() => {
    if (!isShortMapLink(value)) return;
    let cancelled = false;
    setExpanding(true);
    setError("");
    const f = new FormData();
    f.set("_csrf", csrf);
    f.set("url", value.trim());
    expandMapLink(f)
      .then((r) => {
        if (cancelled) return;
        if (r.ok && r.url) onChange(r.url);
        else setError(r.error ?? "This short link could not be opened.");
      })
      .catch(() => !cancelled && setError("This short link could not be opened. Check your internet connection."))
      .finally(() => !cancelled && setExpanding(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const embed = mapEmbedUrl(shown);
  const open = mapOpenUrl(shown);
  return (
    <div className="space-y-3">
      <input id={id} value={value} onChange={(e) => { setError(""); onChange(e.target.value); }} className={inputCls} spellCheck={false} placeholder="e.g. Doha, Qatar" />
      {expanding && <p className="flex items-center gap-1.5 text-xs text-grey"><Loader2 aria-hidden className="size-3.5 animate-spin" />Opening the short link…</p>}
      {error && <p role="alert" className="text-xs font-semibold text-red-700">{error}</p>}
      <div className="overflow-hidden rounded-[20px] border border-border bg-light">
        {embed ? (
          <iframe key={embed} src={embed} title="Map preview" loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="block h-[260px] w-full border-0" />
        ) : (
          <p className="flex h-[120px] items-center justify-center gap-2 px-4 text-center text-sm text-grey">
            <MapPinOff aria-hidden className="size-4 shrink-0" />
            {shown.trim() ? "This location could not be read. Try an address, coordinates or a full Google Maps link." : "Type a location to see the map here."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-grey">
        <span>{showMap === false ? "Map preview only: “Show map” is off, so visitors will not see this map." : "This is how the map will look on the Contact page."}</span>
        {open && <a href={open} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-cta hover:underline">Check in Google Maps<ExternalLink aria-hidden className="size-3" /></a>}
      </div>
    </div>
  );
}
