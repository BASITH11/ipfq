"use client";
import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Crop, Loader2, Trash2, Upload, X } from "lucide-react";
import { deleteMedia, recropMedia, updateMediaAlt, type AdminMedia, type MediaResult } from "@/lib/admin/media-actions";
import { Thumb, Uploader } from "@/components/admin/MediaPicker";
import { CropTool, type CropArea } from "@/components/admin/CropTool";
import { Notice, btn, inputCls, useCsrf } from "@/components/admin/ui";

const kb = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

export function MediaLibrary({ library, usage }: { library: AdminMedia[]; usage: Record<number, string[]> }) {
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [q, setQ] = useState("");
  const list = library.filter((m) => !q || m.originalName.toLowerCase().includes(q.toLowerCase()) || m.alt.toLowerCase().includes(q.toLowerCase()));
  const sel = library.find((m) => m.id === selected);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setUploading((u) => !u)} className={btn.primary}><Upload aria-hidden className="size-4" />Upload image</button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name or description" className={`${inputCls} max-w-xs`} />
      </div>
      {uploading && (
        <div className="rounded-2xl border border-border bg-white p-5">
          <Uploader onDone={(m) => { setUploading(false); setSelected(m.id); router.refresh(); }} onCancel={() => setUploading(false)} />
        </div>
      )}
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {list.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => setSelected(m.id)} className={`block w-full overflow-hidden rounded-lg border bg-white text-left ${selected === m.id ? "border-cta ring-2 ring-cta/30" : "border-border hover:border-cta"}`}>
              <Thumb media={m} className="aspect-square w-full" />
              <span className="block truncate px-2 py-1 text-[11px] text-grey">{m.originalName}</span>
              {(usage[m.id]?.length ?? 0) === 0 && <span className="block px-2 pb-1 text-[10px] font-semibold text-amber-700">Not used</span>}
            </button>
          </li>
        ))}
      </ul>
      {sel && <Details key={sel.id} media={sel} usage={usage[sel.id] ?? []} onClose={() => setSelected(null)} onCreated={(id) => setSelected(id)} />}
    </div>
  );
}

function Details({ media, usage, onClose, onCreated }: { media: AdminMedia; usage: string[]; onClose: () => void; onCreated: (id: number) => void }) {
  const csrf = useCsrf();
  const router = useRouter();
  const [alt, setAlt] = useState(media.alt);
  const [cropping, setCropping] = useState(false);
  const crop = useRef<CropArea | null>(null);
  const onCrop = useCallback((c: CropArea | null) => { crop.current = c; }, []);
  const [res, setRes] = useState<MediaResult | null>(null);
  const [pending, start] = useTransition();
  const call = (fn: (f: FormData) => Promise<MediaResult>, values: Record<string, string>, after?: (r: MediaResult) => void) => start(async () => {
    const f = new FormData(); f.set("_csrf", csrf); f.set("id", String(media.id));
    for (const [k, v] of Object.entries(values)) f.set(k, v);
    const r = await fn(f); setRes(r); after?.(r); router.refresh();
  });
  const isSvg = media.mime === "image/svg+xml";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-3 sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={media.originalName} className="max-h-full w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold text-navy">{media.originalName}</h2>
            <p className="text-xs text-grey">{media.width} × {media.height} px · {kb(media.bytes)} · {media.mime.replace("image/", "").toUpperCase()}</p>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-light" aria-label="Close"><X className="size-5" /></button>
        </div>
        {cropping ? (
          <div className="space-y-3">
            <CropTool src={`/admin/media/${media.id}/master/`} onChange={onCrop} />
            <p className="text-xs text-grey">Cropping makes a new copy; this image and the places using it stay unchanged. Then choose the new copy where you want it.</p>
            <div className="flex gap-2">
              <button type="button" disabled={pending} className={btn.primary} onClick={() => call(recropMedia, { crop: JSON.stringify(crop.current) }, (r) => { if (r.ok && r.media) { setCropping(false); onCreated(r.media.id); } })}>
                {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save cropped copy
              </button>
              <button type="button" onClick={() => setCropping(false)} className={btn.secondary}>Cancel</button>
            </div>
          </div>
        ) : <Thumb media={media} className="max-h-[360px] w-full rounded-lg border border-border" />}

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-navy">Short description</span>
            <div className="flex gap-2">
              <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={500} className={inputCls} placeholder="What the image shows" />
              <button type="button" disabled={pending || alt === media.alt} className={btn.secondary} onClick={() => call(updateMediaAlt, { alt })}>Save</button>
            </div>
            <span className="mt-1 block text-xs text-grey">Read aloud to people who can't see images.</span>
          </label>
          <div>
            <p className="text-sm font-semibold text-navy">Used in</p>
            {usage.length ? <ul className="mt-1 list-disc pl-5 text-sm text-grey">{usage.map((u) => <li key={u}>{u}</li>)}</ul> : <p className="text-sm text-grey">Not used anywhere.</p>}
          </div>
          {res && (res.ok ? (res.message && <Notice kind="ok">{res.message}</Notice>) : <Notice kind="error">{res.error}</Notice>)}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {!isSvg && !cropping && <button type="button" className={btn.secondary} onClick={() => setCropping(true)}><Crop aria-hidden className="size-4" />Crop a copy</button>}
            <button type="button" disabled={pending || usage.length > 0} className={btn.danger} title={usage.length ? "Replace it where it's used first" : undefined}
              onClick={() => { if (window.confirm("Delete this image permanently?")) call(deleteMedia, {}, (r) => { if (r.ok) onClose(); }); }}>
              <Trash2 aria-hidden className="size-4" />Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
