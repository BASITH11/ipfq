"use client";
/**
 * Image chooser used by every image field: pick from the library, or upload a new image
 * (with optional crop and a short description for people who can't see images).
 */
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Search, Upload, X } from "lucide-react";
import { mediaSrc, type Media } from "@/lib/media";
import { uploadMedia, type AdminMedia } from "@/lib/admin/media-actions";
import { CropTool, type CropArea } from "./CropTool";
import { Notice, btn, inputCls, useCsrf } from "./ui";

export function Thumb({ media, className = "" }: { media?: Media; className?: string }) {
  if (!media) return <span className={`grid place-items-center bg-light text-xs text-grey ${className}`}>No image</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={mediaSrc(media, 480)} alt={media.alt || ""} loading="lazy" className={`bg-[repeating-conic-gradient(#eef2f5_0_25%,#fff_0_50%)] bg-[length:12px_12px] object-contain ${className}`} />;
}

/** Upload with optional crop. Calls onDone with the new image. */
export function Uploader({ onDone, onCancel }: { onDone: (m: AdminMedia) => void; onCancel?: () => void }) {
  const csrf = useCsrf();
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const crop = useRef<CropArea | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const isSvg = file?.type === "image/svg+xml";
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const onCrop = useCallback((c: CropArea | null) => { crop.current = c; }, []);

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-paper px-4 py-6 text-center text-sm text-grey hover:border-cta">
        <Upload aria-hidden className="size-6 text-cta" />
        <span><span className="font-semibold text-cta">Choose an image</span> (JPG, PNG, WebP, GIF or SVG, up to 10 MB)</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setError(""); setFile(f); crop.current = null;
            if (url) URL.revokeObjectURL(url);
            setUrl(f ? URL.createObjectURL(f) : "");
          }} />
      </label>
      {file && url && (
        <>
          {isSvg ? <Notice kind="info">SVG images are used as they are (no cropping needed).</Notice> : <CropTool key={url} src={url} onChange={onCrop} />}
          <label className="block text-sm">
            <span className="mb-1 block font-semibold text-navy">Short description (optional)</span>
            <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={500} className={inputCls} placeholder="e.g. IPFQ members at World Physiotherapy Day 2018" />
            <span className="mt-1 block text-xs text-grey">Read aloud to people who can't see images, and helps search engines.</span>
          </label>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="flex gap-2">
            <button type="button" disabled={pending} className={btn.primary}
              onClick={() => start(async () => {
                const f = new FormData();
                f.set("_csrf", csrf); f.set("file", file); f.set("alt", alt);
                f.set("crop", JSON.stringify(isSvg ? null : crop.current));
                const r = await uploadMedia(f);
                if (r.ok && r.media) { onDone(r.media); setFile(null); setUrl(""); setAlt(""); }
                else setError(r.error ?? "Upload failed.");
              })}>
              {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Upload aria-hidden className="size-4" />}Upload
            </button>
            {onCancel && <button type="button" className={btn.secondary} onClick={onCancel}>Cancel</button>}
          </div>
        </>
      )}
    </div>
  );
}

/** Modal: choose an image from the library or upload one. */
export function MediaPicker({ library, onSelect, onClose, onUploaded }: {
  library: AdminMedia[]; onSelect: (id: number) => void; onClose: () => void; onUploaded: (m: AdminMedia) => void;
}) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"library" | "upload">("library");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const sorted = [...library].sort((a, b) => b.id - a.id);
    return s ? sorted.filter((m) => m.originalName.toLowerCase().includes(s) || m.alt.toLowerCase().includes(s)) : sorted;
  }, [library, q]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Choose an image" className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div className="flex gap-1">
            {(["library", "upload"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === t ? "bg-light text-cta" : "text-grey hover:text-navy"}`}>
                {t === "library" ? "Image library" : "Upload new"}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full hover:bg-light" aria-label="Close"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto p-5">
          {tab === "upload" ? (
            <Uploader onDone={(m) => { onUploaded(m); onSelect(m.id); }} />
          ) : (
            <>
              <label className="relative mb-4 block">
                <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-grey" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name or description" className={`${inputCls} pl-9`} />
              </label>
              {list.length === 0 && <p className="py-8 text-center text-sm text-grey">No images found.</p>}
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {list.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => onSelect(m.id)} title={m.originalName}
                      className="group block w-full overflow-hidden rounded-lg border border-border text-left hover:border-cta focus-visible:border-cta">
                      <Thumb media={m} className="aspect-square w-full" />
                      <span className="block truncate px-2 py-1 text-[11px] text-grey group-hover:text-cta">{m.originalName}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** An image field: shows the chosen image with “Change” / “Remove”. */
export function ImageField({ value, library, onChange, onUploaded, label }: {
  value: number | ""; library: AdminMedia[]; onChange: (v: number | "") => void; onUploaded: (m: AdminMedia) => void; label: string;
}) {
  const [open, setOpen] = useState(false);
  const media = typeof value === "number" ? library.find((m) => m.id === value) : undefined;
  return (
    <div className="flex items-center gap-3">
      <Thumb media={media} className="size-20 shrink-0 rounded-lg border border-border" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn.small} onClick={() => setOpen(true)} aria-label={`${media ? "Change" : "Choose"} image: ${label}`}>
          <ImagePlus aria-hidden className="size-3.5" />{media ? "Change" : "Choose image"}
        </button>
        {value !== "" && <button type="button" className={btn.small} onClick={() => onChange("")}>Remove</button>}
        {media && <span className="w-full truncate text-xs text-grey">{media.originalName} · {media.width}×{media.height}</span>}
      </div>
      {open && <MediaPicker library={library} onUploaded={onUploaded} onClose={() => setOpen(false)} onSelect={(id) => { onChange(id); setOpen(false); }} />}
    </div>
  );
}
