"use client";
import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { addSection, savePageDetails, type ActionResult } from "@/lib/admin/content-actions";
import { Notice, btn, inputCls, useCsrf } from "@/components/admin/ui";

export function AddSection({ pageId, types }: { pageId: number; types: { value: string; label: string; description: string }[] }) {
  const csrf = useCsrf();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("");
  const [res, setRes] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${btn.secondary} mt-3`}><Plus aria-hidden className="size-4" />Add a section</button>;
  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-border bg-white p-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy">What kind of section?</span>
        <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
          <option value="">Choose…</option>
          {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        {type && <span className="mt-1 block text-xs text-grey">{types.find((t) => t.value === type)?.description}</span>}
      </label>
      <p className="text-xs text-grey">It's added at the bottom of the page as a draft; move it with the arrows, and publish when ready.</p>
      {res?.error && <Notice kind="error">{res.error}</Notice>}
      <div className="flex gap-2">
        <button type="button" disabled={!type || pending} className={btn.primary} onClick={() => start(async () => {
          const f = new FormData(); f.set("_csrf", csrf); f.set("pageId", String(pageId)); f.set("type", type);
          setRes(await addSection(f));
        })}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Add section</button>
        <button type="button" onClick={() => setOpen(false)} className={btn.secondary}>Cancel</button>
      </div>
    </div>
  );
}

export function PageDetails({ id, title, metaDescription }: { id: number; title: string; metaDescription: string }) {
  const csrf = useCsrf();
  const [res, setRes] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="space-y-4 rounded-2xl border border-border bg-white p-5" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => setRes(await savePageDetails(f)));
    }}>
      <h2 className="font-display text-lg font-bold text-navy">Page details</h2>
      <input type="hidden" name="_csrf" value={csrf} /><input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy">Page title</span>
        <input name="title" defaultValue={title} required maxLength={255} className={inputCls} />
        <span className="mt-1 block text-xs text-grey">Shown in the browser tab and in the breadcrumb trail.</span>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy">Search engine description (optional)</span>
        <textarea name="metaDescription" defaultValue={metaDescription} maxLength={300} rows={2} className={`${inputCls} resize-y`} />
        <span className="mt-1 block text-xs text-grey">One or two sentences that Google may show under the page title.</span>
      </label>
      {res && (res.ok ? <Notice kind="ok">{res.message}</Notice> : <Notice kind="error">{res.error}</Notice>)}
      <button disabled={pending} className={btn.primary}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Save page details</button>
    </form>
  );
}
