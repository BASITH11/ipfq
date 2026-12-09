/**
 * Server-side check of everything the admin saves, using the field definitions in schemas.ts.
 * - Only known fields are taken from the form; other stored fields are kept as they were.
 * - Text is kept exactly as typed (only Windows line endings are normalised).
 * - Links may only be site addresses, http(s), mailto: or tel: (no javascript: etc.).
 * - Images must be existing media ids.
 */
import type { Field } from "./schemas";

export class ValidationError extends Error {}

const LIMIT_TEXT = 2_000;
const LIMIT_AREA = 20_000;

export function cleanLink(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (s === "" || s === "#") return s;
  if (s.length > 2000) throw new ValidationError("A link is too long.");
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(s)) return s;
  // A bare page address like "about/" or "portfolio/wpd-2017" is fine; anything with another scheme is not.
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) throw new ValidationError(`This link type is not allowed: ${s.slice(0, 40)}`);
  return s;
}

function cleanText(v: unknown, max: number, label: string): string {
  if (v == null) return "";
  if (typeof v !== "string") throw new ValidationError(`“${label}” must be text.`);
  const s = v.replace(/\r\n?/g, "\n");
  if (s.length > max) throw new ValidationError(`“${label}” is too long (max ${max} characters).`);
  return s;
}

export function cleanFields(fields: Field[], input: any, existing: any, imageIds: Set<number>): Record<string, unknown> {
  const src = input && typeof input === "object" ? input : {};
  const out: Record<string, unknown> = existing && typeof existing === "object" && !Array.isArray(existing) ? { ...existing } : {};
  for (const f of fields) out[f.key] = cleanValue(f, src[f.key], out[f.key], imageIds);
  if ("_review" in src) {
    const r = Array.isArray(src._review) ? src._review.filter((x: unknown) => typeof x === "string" && /^[\w.]{1,200}$/.test(x)) : [];
    if (r.length) out._review = [...new Set(r)]; else delete out._review;
  }
  return out;
}

function cleanValue(f: Field, v: any, prev: any, imageIds: Set<number>): unknown {
  switch (f.kind) {
    case "text": return cleanText(v, f.max ?? LIMIT_TEXT, f.label);
    case "textarea": return cleanText(v, f.max ?? LIMIT_AREA, f.label);
    case "link": return cleanLink(v);
    case "map": {
      const m = cleanText(v, LIMIT_TEXT, f.label).trim();
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(m) && !/^https?:\/\//i.test(m)) throw new ValidationError(`“${f.label}”: paste an address, coordinates or a Google Maps link.`);
      return m;
    }
    case "image": {
      if (v === "" || v == null) return "";
      const id = Number(v);
      if (!Number.isInteger(id) || !imageIds.has(id)) throw new ValidationError(`“${f.label}”: the chosen image no longer exists.`);
      return id;
    }
    case "select": return f.options.some((o) => o.value === v) ? v : (f.options.some((o) => o.value === prev) ? prev : f.options[0]?.value ?? "");
    case "boolean": return v === true || v === "true" || v === "on";
    case "number": {
      const n = Math.round(Number(v));
      if (!Number.isFinite(n)) return f.min ?? 0;
      return Math.min(f.max ?? n, Math.max(f.min ?? n, n));
    }
    case "group": return cleanFields(f.fields, v, prev, imageIds);
    case "list": {
      if (!Array.isArray(v)) return [];
      if (f.max && v.length > f.max) throw new ValidationError(`“${f.label}” can have at most ${f.max} items.`);
      const prevArr = Array.isArray(prev) ? prev : [];
      return v.map((item, i) => cleanFields(f.fields, item, prevArr[i], imageIds));
    }
    case "stringList": {
      if (!Array.isArray(v)) return [];
      if (f.max && v.length > f.max) throw new ValidationError(`“${f.label}” can have at most ${f.max} items.`);
      return v.map((x) => cleanText(x, LIMIT_AREA, f.label));
    }
  }
}

/** All image ids referenced by the submitted value (to check they exist). */
export function collectImageIds(fields: Field[], v: any, out = new Set<number>()): Set<number> {
  if (!v || typeof v !== "object") return out;
  for (const f of fields) {
    const x = v[f.key];
    if (f.kind === "image" && x !== "" && x != null && Number.isInteger(Number(x))) out.add(Number(x));
    else if (f.kind === "group") collectImageIds(f.fields, x, out);
    else if (f.kind === "list" && Array.isArray(x)) x.forEach((item) => collectImageIds(f.fields, item, out));
  }
  return out;
}

/** Default (empty) value for a new section of a type. */
export function emptyValue(fields: Field[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    out[f.key] =
      f.kind === "list" || f.kind === "stringList" ? [] :
      f.kind === "group" ? emptyValue(f.fields) :
      f.kind === "boolean" ? (f.default ?? false) :
      f.kind === "number" ? (f.min ?? 1) :
      f.kind === "select" ? (f.options[0]?.value ?? "") : "";
  }
  return out;
}
