"use client";
/**
 * Builds an editing form from the field definitions (src/content/schemas.ts).
 *
 * “Needs real info” flags: some imported details were theme placeholders (e.g. a New York
 * address). Those fields show an amber badge until you fix them and press “Mark as checked”.
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import type { Field } from "@/content/schemas";
import type { AdminMedia } from "@/lib/admin/media-actions";
import { ImageField } from "./MediaPicker";
import { MapField } from "./MapField";
import { btn, inputCls } from "./ui";

type Ctx = {
  library: AdminMedia[];
  addMedia: (m: AdminMedia) => void;
  review: string[];
  clearReview: (path: string) => void;
  /** Moves/removes flags when list items move or are removed. */
  remapReview: (listPath: string, map: (i: number) => number | null) => void;
};
const EditorCtx = createContext<Ctx | null>(null);

function emptyFor(fields: Field[]): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const f of fields) o[f.key] = f.kind === "list" || f.kind === "stringList" ? [] : f.kind === "group" ? emptyFor(f.fields) : f.kind === "boolean" ? (f.default ?? false) : f.kind === "number" ? (f.min ?? 1) : f.kind === "select" ? f.options[0]?.value ?? "" : "";
  return o;
}

function ReviewBadge({ path }: { path: string }) {
  const ctx = useContext(EditorCtx)!;
  const flagged = ctx.review.includes(path) || ctx.review.some((p) => p.startsWith(path + "."));
  if (!flagged) return null;
  const exact = ctx.review.includes(path);
  return (
    <span className="ml-2 inline-flex flex-wrap items-center gap-1.5 align-middle">
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <AlertTriangle aria-hidden className="size-3" />Needs real info
      </span>
      {exact && (
        <button type="button" onClick={() => ctx.clearReview(path)} className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-navy hover:bg-light">
          <Check aria-hidden className="size-3" />Mark as checked
        </button>
      )}
    </span>
  );
}

function FieldRow({ field, value, onChange, path, siblings }: { field: Field; value: any; onChange: (v: any) => void; path: string; siblings?: Record<string, any> }) {
  const ctx = useContext(EditorCtx)!;
  const id = `f-${path.replace(/\./g, "-")}`;
  const head = (
    <span className="mb-1.5 block text-sm font-semibold text-navy">
      {field.label}<ReviewBadge path={path} />
    </span>
  );
  const help = field.help && <span className="mt-1 block text-xs text-grey">{field.help}</span>;

  switch (field.kind) {
    case "text":
    case "link":
      return (
        <label htmlFor={id} className="block">
          {head}
          <input id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputCls} inputMode={field.kind === "link" ? "url" : undefined} spellCheck={field.kind !== "link"} />
          {help}
        </label>
      );
    case "textarea":
      return (
        <label htmlFor={id} className="block">
          {head}
          <textarea id={id} value={value ?? ""} rows={field.rows ?? 5} onChange={(e) => onChange(e.target.value)} className={`${inputCls} resize-y leading-relaxed`} />
          {help}
        </label>
      );
    case "number":
      return (
        <label htmlFor={id} className="block max-w-[160px]">
          {head}
          <input id={id} type="number" min={field.min} max={field.max} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} className={inputCls} />
          {help}
        </label>
      );
    case "select":
      return (
        <label htmlFor={id} className="block max-w-sm">
          {head}
          <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputCls}>
            {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {help}
        </label>
      );
    case "boolean":
      return (
        <div>
          <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-semibold text-navy">
            {/* An on/off switch (a styled checkbox, so keyboards and screen readers handle it as one). */}
            <input type="checkbox" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
            <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors peer-checked:bg-cta peer-focus-visible:ring-2 peer-focus-visible:ring-cta peer-focus-visible:ring-offset-2 after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
            <span>{field.label}<span className="ml-1.5 text-xs font-normal text-grey">{value ? "On" : "Off"}</span></span>
            <ReviewBadge path={path} />
          </label>
          {help}
        </div>
      );
    case "map":
      return (
        <div>
          <label htmlFor={id}>{head}</label>
          <MapField id={id} value={typeof value === "string" ? value : ""} onChange={onChange} showMap={siblings?.showMap} />
          {help}
        </div>
      );
    case "image":
      return (
        <div>
          {head}
          <ImageField label={field.label} value={typeof value === "number" ? value : ""} library={ctx.library} onUploaded={ctx.addMedia} onChange={onChange} />
          {help}
        </div>
      );
    case "group":
      return (
        <fieldset className="rounded-xl border border-border p-4">
          <legend className="px-1 font-display text-base font-bold text-navy">{field.label}<ReviewBadge path={path} /></legend>
          <Fields fields={field.fields} value={value ?? {}} onChange={onChange} path={path} />
        </fieldset>
      );
    case "list":
    case "stringList":
      return <ListField field={field} value={Array.isArray(value) ? value : []} onChange={onChange} path={path} />;
  }
}

function ListField({ field, value, onChange, path }: { field: Extract<Field, { kind: "list" | "stringList" }>; value: any[]; onChange: (v: any[]) => void; path: string }) {
  const ctx = useContext(EditorCtx)!;
  const [open, setOpen] = useState<Set<number>>(() => new Set(value.length <= 3 ? value.map((_, i) => i) : []));
  const full = field.max !== undefined && value.length >= field.max;

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    ctx.remapReview(path, (k) => (k === i ? j : k === j ? i : k));
    setOpen((o) => new Set([...o].map((k) => (k === i ? j : k === j ? i : k))));
    onChange(next);
  };
  const remove = (i: number) => {
    if (!window.confirm(`Remove this ${field.itemLabel.toLowerCase()}? (You can still discard all unsaved changes by leaving without saving.)`)) return;
    ctx.remapReview(path, (k) => (k === i ? null : k > i ? k - 1 : k));
    setOpen((o) => new Set([...o].filter((k) => k !== i).map((k) => (k > i ? k - 1 : k))));
    onChange(value.filter((_, k) => k !== i));
  };
  const add = () => {
    const item = field.kind === "list" ? emptyFor(field.fields) : "";
    setOpen((o) => new Set([...o, value.length]));
    onChange([...value, item]);
  };
  const title = (item: any, i: number) => {
    if (field.kind === "stringList") return String(item || "").slice(0, 80) || `${field.itemLabel} ${i + 1}`;
    const first = field.fields.find((f) => (f.kind === "text" || f.kind === "textarea") && item?.[f.key]);
    return first ? String(item[first.key]).slice(0, 80) : `${field.itemLabel} ${i + 1}`;
  };

  return (
    <div>
      <span className="mb-2 block text-sm font-semibold text-navy">{field.label} <span className="font-normal text-grey">({value.length})</span><ReviewBadge path={path} /></span>
      {field.help && <span className="mb-2 block text-xs text-grey">{field.help}</span>}
      <ol className="space-y-2">
        {value.map((item, i) => {
          const isOpen = open.has(i);
          return (
            <li key={i} className="rounded-xl border border-border bg-white">
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n; })}
                  aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm">
                  <ChevronDown aria-hidden className={`size-4 shrink-0 text-grey transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                  <span className="shrink-0 text-xs font-semibold text-grey">{i + 1}.</span>
                  <span className="truncate font-medium text-navy">{title(item, i)}</span>
                  <ReviewBadge path={`${path}.${i}`} />
                </button>
                <button type="button" className={btn.small} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${field.itemLabel} ${i + 1} up`}><ArrowUp className="size-3.5" /></button>
                <button type="button" className={btn.small} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${field.itemLabel} ${i + 1} down`}><ArrowDown className="size-3.5" /></button>
                <button type="button" className={`${btn.small} text-red-700`} onClick={() => remove(i)} aria-label={`Remove ${field.itemLabel} ${i + 1}`}><Trash2 className="size-3.5" /></button>
              </div>
              {isOpen && (
                <div className="border-t border-border p-3 sm:p-4">
                  {field.kind === "stringList" ? (
                    <textarea value={item ?? ""} rows={2} aria-label={`${field.itemLabel} ${i + 1}`} onChange={(e) => onChange(value.map((x, k) => (k === i ? e.target.value : x)))} className={`${inputCls} resize-y`} />
                  ) : (
                    <Fields fields={field.fields} value={item ?? {}} path={`${path}.${i}`} onChange={(v) => onChange(value.map((x, k) => (k === i ? v : x)))} />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={add} disabled={full} className={`${btn.small} mt-2`}>
        <Plus aria-hidden className="size-3.5" />Add {field.itemLabel.toLowerCase()}
      </button>
      {full && <span className="ml-2 text-xs text-grey">Maximum reached.</span>}
    </div>
  );
}

export function Fields({ fields, value, onChange, path = "" }: { fields: Field[]; value: Record<string, any>; onChange: (v: Record<string, any>) => void; path?: string }) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <FieldRow key={f.key} field={f} value={value?.[f.key]} siblings={value} path={path ? `${path}.${f.key}` : f.key}
          onChange={(v) => onChange({ ...value, [f.key]: v })} />
      ))}
    </div>
  );
}

/** Provides the image library and the review flags to all fields below it. */
export function EditorProvider({ library, setLibrary, review, setReview, children }: {
  library: AdminMedia[]; setLibrary: (fn: (l: AdminMedia[]) => AdminMedia[]) => void;
  review: string[]; setReview: (fn: (r: string[]) => string[]) => void; children: ReactNode;
}) {
  const ctx: Ctx = {
    library,
    addMedia: (m) => setLibrary((l) => [...l.filter((x) => x.id !== m.id), m]),
    review,
    clearReview: (p) => setReview((r) => r.filter((x) => x !== p)),
    remapReview: (listPath, map) => setReview((r) => r.flatMap((p) => {
      if (!p.startsWith(listPath + ".")) return [p];
      const rest = p.slice(listPath.length + 1);
      const m = rest.match(/^(\d+)(.*)$/);
      if (!m) return [p];
      const ni = map(Number(m[1]));
      return ni === null ? [] : [`${listPath}.${ni}${m[2]}`];
    })),
  };
  return <EditorCtx.Provider value={ctx}>{children}</EditorCtx.Provider>;
}
