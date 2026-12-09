"use server";
/**
 * Admin actions for the image library: upload (with optional crop), re-crop, alt text, delete.
 * Every upload goes through processImage(): real file type check, resize to WebP sizes, and an
 * untouched private master copy (used for re-cropping later without quality loss).
 */
import fs from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AuthError, requireAdminAction } from "@/lib/auth";
import { ImageError, MAX_UPLOAD_BYTES, deleteImageFiles, originalsDir, processImage } from "@/lib/images";
import { mediaUsage } from "./queries";
import type { Media } from "@/lib/media";

export type MediaResult = { ok: boolean; error?: string; media?: AdminMedia; message?: string };
export type AdminMedia = Media & { originalName: string; bytes: number; createdAt: string };

type Crop = { left: number; top: number; width: number; height: number };

function parseCrop(v: FormDataEntryValue | null): Crop | undefined {
  if (!v || typeof v !== "string" || v === "null") return undefined;
  try {
    const c = JSON.parse(v);
    const n = (x: unknown) => Math.round(Number(x));
    const crop = { left: n(c.left), top: n(c.top), width: n(c.width), height: n(c.height) };
    if (Object.values(crop).some((x) => !Number.isFinite(x) || x < 0) || crop.width < 1 || crop.height < 1) return undefined;
    return crop;
  } catch { return undefined; }
}

const toAdmin = (m: typeof schema.media.$inferSelect): AdminMedia => ({
  id: m.id, key: m.key, mime: m.mime, width: m.width, height: m.height, alt: m.alt, variants: JSON.parse(m.variants),
  originalName: m.originalName, bytes: m.bytes, createdAt: m.createdAt.toISOString(),
});

async function store(buffer: Buffer, name: string, alt: string, crop?: Crop) {
  const p = await processImage(buffer, { crop });
  const [r] = await db.insert(schema.media).values({
    key: p.key, originalName: name.slice(0, 255), originalFile: p.originalFile, mime: p.mime,
    width: p.width, height: p.height, bytes: p.bytes, alt: alt.slice(0, 500), variants: JSON.stringify(p.variants),
  });
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, Number((r as { insertId: number }).insertId))).limit(1);
  return toAdmin(m);
}

function fail(e: unknown): MediaResult {
  if (e instanceof ImageError || e instanceof AuthError) return { ok: false, error: e.message };
  if (e instanceof MediaError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "The image could not be saved. Please try another file." };
}
class MediaError extends Error {}

export async function uploadMedia(form: FormData): Promise<MediaResult> {
  try {
    await requireAdminAction(form);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Please choose an image file." };
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "The image is larger than 10 MB. Please use a smaller file." };
    const buf = Buffer.from(await file.arrayBuffer());
    const media = await store(buf, file.name || "upload", String(form.get("alt") ?? ""), parseCrop(form.get("crop")));
    return { ok: true, media, message: "Image uploaded." };
  } catch (e) { return fail(e); }
}

/** Makes a NEW cropped copy from the untouched master file. The original image stays as it is. */
export async function recropMedia(form: FormData): Promise<MediaResult> {
  try {
    await requireAdminAction(form);
    const id = Number(form.get("id"));
    const crop = parseCrop(form.get("crop"));
    if (!crop) return { ok: false, error: "Please choose the area to keep." };
    const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
    if (!m) return { ok: false, error: "This image no longer exists." };
    if (m.mime === "image/svg+xml") return { ok: false, error: "SVG images can't be cropped." };
    if (!/^[a-z0-9]{8,32}$/.test(m.key) || !/^original\.[a-z]+$/.test(m.originalFile)) throw new MediaError("The master copy of this image is missing.");
    const master = await fs.readFile(path.join(originalsDir(), m.key, m.originalFile)).catch(() => null);
    if (!master) throw new MediaError("The master copy of this image is missing, so it can't be re-cropped.");
    const name = m.originalName.replace(/(\.[a-z0-9]+)?$/i, "-cropped$1");
    const media = await store(master, name, m.alt, crop);
    return { ok: true, media, message: "A cropped copy was added to the library. Choose it where you want to use it." };
  } catch (e) { return fail(e); }
}

export async function updateMediaAlt(form: FormData): Promise<MediaResult> {
  try {
    await requireAdminAction(form);
    const id = Number(form.get("id"));
    const alt = String(form.get("alt") ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
    await db.update(schema.media).set({ alt }).where(eq(schema.media.id, id));
    revalidatePath("/", "layout");
    return { ok: true, message: "Description saved." };
  } catch (e) { return fail(e); }
}

export async function deleteMedia(form: FormData): Promise<MediaResult> {
  try {
    await requireAdminAction(form);
    const id = Number(form.get("id"));
    const used = await mediaUsage(id);
    if (used.length) return { ok: false, error: `This image is still used in: ${used.join("; ")}. Replace it there first.` };
    const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
    if (!m) return { ok: true };
    await db.delete(schema.media).where(eq(schema.media.id, id));
    await deleteImageFiles(m.key);
    return { ok: true, message: "Image deleted." };
  } catch (e) { return fail(e); }
}
