"use client";
import { useActionState, useState } from "react";
import { Loader2, Save } from "lucide-react";
import type { AdminMedia } from "@/lib/admin/media-actions";
import { saveArticle, type FormState } from "@/lib/admin/other-actions";
import { ImageField } from "@/components/admin/MediaPicker";
import { CsrfField, Notice, btn, inputCls } from "@/components/admin/ui";

type A = { id: number; title: string; slug: string; category: string; excerpt: string; body: string; cover: number | ""; status: string };

export function ArticleForm({ article, library: lib0 }: { article: A | null; library: AdminMedia[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveArticle, {});
  const [library, setLibrary] = useState(lib0);
  const [cover, setCover] = useState<number | "">(article?.cover ?? "");
  const label = "mb-1.5 block text-sm font-semibold text-navy";
  const help = "mt-1 block text-xs text-grey";
  return (
    <form action={action} className="space-y-5 rounded-2xl border border-border bg-white p-4 sm:p-6">
      <CsrfField />
      <input type="hidden" name="id" value={article?.id ?? ""} />
      <input type="hidden" name="cover" value={cover} />
      <label className="block"><span className={label}>Title</span><input name="title" required maxLength={255} defaultValue={article?.title} className={inputCls} /></label>
      <label className="block"><span className={label}>Web address (optional)</span>
        <input name="slug" maxLength={120} defaultValue={article?.slug} className={inputCls} placeholder="made from the title if left empty" />
        <span className={help}>The last part of the address, e.g. “world-physiotherapy-day” gives /news/world-physiotherapy-day/.</span></label>
      <label className="block max-w-sm"><span className={label}>Category (optional)</span><input name="category" maxLength={100} defaultValue={article?.category} className={inputCls} /></label>
      <div><span className={label}>Cover image (optional)</span>
        <ImageField label="Cover image" value={cover} library={library} onChange={setCover} onUploaded={(m) => setLibrary((l) => [...l, m])} /></div>
      <label className="block"><span className={label}>Short summary (optional)</span><textarea name="excerpt" rows={2} maxLength={1000} defaultValue={article?.excerpt} className={`${inputCls} resize-y`} />
        <span className={help}>Shown on the article cards.</span></label>
      <label className="block"><span className={label}>Article text</span><textarea name="body" rows={14} defaultValue={article?.body} className={`${inputCls} resize-y leading-relaxed`} />
        <span className={help}>Leave an empty line between paragraphs.</span></label>
      <fieldset><legend className={label}>Status</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name="status" value="draft" defaultChecked={article?.status !== "published"} className="accent-cta" />Draft (not visible)</label>
          <label className="flex items-center gap-2"><input type="radio" name="status" value="published" defaultChecked={article?.status === "published"} className="accent-cta" />Published (visible on the website)</label>
        </div></fieldset>
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <button disabled={pending} className={btn.primary}>{pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}Save article</button>
    </form>
  );
}
