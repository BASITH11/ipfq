"use client";
/** Editing screen for one section or one site setting. Saves to the DRAFT copy. */
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Save } from "lucide-react";
import type { Field } from "@/content/schemas";
import type { AdminMedia } from "@/lib/admin/media-actions";
import type { ActionResult } from "@/lib/admin/content-actions";
import { EditorProvider, Fields } from "./FieldEditor";
import { Notice, btn, inputCls, useCsrf } from "./ui";

type Props = {
  fields: Field[];
  initial: Record<string, any>;
  library: AdminMedia[];
  action: (f: FormData) => Promise<ActionResult>;
  hidden: Record<string, string | number>;
  /** Section only: name in the admin list, and shown/hidden. */
  section?: { label: string; visible: boolean };
  /** Settings stored as a plain list (the menu) are edited as { [listKey]: [...] }. */
  listKey?: string;
};

export function ContentEditor({ fields, initial, library: lib0, action, hidden, section, listKey }: Props) {
  const csrf = useCsrf();
  const router = useRouter();
  const [value, setValue] = useState<Record<string, any>>(initial);
  const [review, setReview] = useState<string[]>(Array.isArray(initial._review) ? initial._review : []);
  const [library, setLibrary] = useState(lib0);
  const [label, setLabel] = useState(section?.label ?? "");
  const [visible, setVisible] = useState(section?.visible ?? true);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  /** Everything that gets saved, as one string, to tell whether something changed since the last save. */
  const snapshot = (v: Record<string, any>, l: string, vis: boolean, r: string[]) => JSON.stringify([{ ...v, _review: undefined }, l, vis, r]);
  const saved = useRef(snapshot(initial, section?.label ?? "", section?.visible ?? true, Array.isArray(initial._review) ? initial._review : []));
  const dirty = snapshot(value, label, visible, review) !== saved.current;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = () => start(async () => {
    const f = new FormData();
    f.set("_csrf", csrf);
    for (const [k, v] of Object.entries(hidden)) f.set(k, String(v));
    const data = listKey ? value[listKey] : { ...value, _review: review };
    f.set("data", JSON.stringify(data));
    if (section) { f.set("label", label); f.set("visible", String(visible)); }
    const r = await action(f);
    setResult(r);
    if (r.ok) {
      saved.current = snapshot(value, label, visible, review);
      router.refresh();
    }
  });

  return (
    <EditorProvider library={library} setLibrary={setLibrary} review={review} setReview={setReview}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-6">
        {section && (
          <div className="grid gap-4 rounded-xl border border-border bg-paper p-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-navy">Name in the admin</span>
              <input value={label} onChange={(e) => setLabel(e.target.value)} className={inputCls} />
              <span className="mt-1 block text-xs text-grey">Only you see this name; it helps you find the section.</span>
            </label>
            <button type="button" onClick={() => setVisible((v) => !v)} className={btn.secondary} aria-pressed={!visible}>
              {visible ? <><Eye aria-hidden className="size-4" />Shown on the page</> : <><EyeOff aria-hidden className="size-4" />Hidden from the page</>}
            </button>
          </div>
        )}
        <Fields fields={fields} value={value} onChange={setValue} />
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <button type="submit" disabled={pending} className={btn.primary}>
            {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}Save draft
          </button>
          {dirty && !pending && <span className="text-sm font-medium text-amber-700">You have unsaved changes.</span>}
          {result && !dirty && (result.ok ? <Notice kind="ok">{result.message}</Notice> : <Notice kind="error">{result.error}</Notice>)}
          {result && !result.ok && dirty && <Notice kind="error">{result.error}</Notice>}
        </div>
      </form>
    </EditorProvider>
  );
}
