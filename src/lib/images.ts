/**
 * Image processing for every image that enters the site (seed import and admin uploads).
 *
 * - Checks the REAL file type from its content (not the file name).
 * - Raster images: auto-rotated, optional crop, metadata stripped (no GPS etc.), resized into
 *   WebP variants (480/960/1600/2400 px wide, never larger than the original).
 * - The uploaded file is kept BYTE-FOR-BYTE unchanged as a private master copy in
 *   UPLOADS_DIR/originals/<key>/ (never served to visitors; used for re-cropping and backups).
 * - SVG: cleaned of scripts, event handlers and external references.
 * - Public files go into UPLOADS_DIR/images/<random key>/ — the random key is the only public name.
 */
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import sharp, { type Metadata as SharpMetadata } from "sharp";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const VARIANT_WIDTHS = [480, 960, 1600, 2400] as const;
const RASTER_FORMATS: Record<string, { mime: string; ext: string }> = {
  jpeg: { mime: "image/jpeg", ext: "jpg" },
  png: { mime: "image/png", ext: "png" },
  webp: { mime: "image/webp", ext: "webp" },
  gif: { mime: "image/gif", ext: "gif" },
};

export type Variant = { w: number; file: string };
export type ProcessedImage = {
  key: string;
  originalFile: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  variants: Variant[];
};

export class ImageError extends Error {}

export function uploadsDir(): string {
  return path.resolve(process.env.UPLOADS_DIR || "./uploads");
}
/** Public, served to visitors. */
export function imagesDir(): string {
  return path.join(uploadsDir(), "images");
}
/** Private master copies. NOT served by the web server. */
export function originalsDir(): string {
  return path.join(uploadsDir(), "originals");
}

/** Random, URL-safe, unguessable folder name. */
function newKey(): string {
  return crypto.randomBytes(12).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "x");
}

function looksLikeSvg(buf: Buffer): boolean {
  const head = buf.subarray(0, 1024).toString("utf8").replace(/^﻿/, "").trimStart();
  return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(head);
}

/** Remove anything executable from an SVG. Conservative: drops whole dangerous elements. */
export function sanitizeSvg(svg: string): string {
  let s = svg.replace(/^﻿/, "");
  s = s.replace(/<!DOCTYPE[\s\S]*?>/gi, "");
  s = s.replace(/<(script|foreignObject|iframe|embed|object|audio|video|use)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<(script|foreignObject|iframe|embed|object|audio|video|use)\b[^>]*\/?>/gi, "");
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // External / javascript links (internal "#id" references are fine).
  s = s.replace(/\s+(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, "");
  s = s.replace(/url\(\s*['"]?\s*(?!#)[^)]*\)/gi, "none");
  s = s.replace(/javascript:/gi, "");
  if (!/<svg[\s>]/i.test(s)) throw new ImageError("Invalid SVG file.");
  return s;
}

/** Validate and store an image. Throws ImageError with a friendly message if not acceptable. */
export async function processImage(input: Buffer, opts: { crop?: { left: number; top: number; width: number; height: number } } = {}): Promise<ProcessedImage> {
  if (input.length === 0) throw new ImageError("The file is empty.");
  if (input.length > MAX_UPLOAD_BYTES) throw new ImageError("The image is larger than 10 MB. Please use a smaller file.");

  const key = newKey();
  const dir = path.join(imagesDir(), key);
  const masterDir = path.join(originalsDir(), key);

  if (looksLikeSvg(input)) {
    const clean = sanitizeSvg(input.toString("utf8"));
    let width = 0, height = 0;
    try {
      const meta = await sharp(Buffer.from(clean)).metadata();
      width = meta.width ?? 0; height = meta.height ?? 0;
    } catch { throw new ImageError("This SVG file could not be read."); }
    await fs.mkdir(dir, { recursive: true });
    await fs.mkdir(masterDir, { recursive: true });
    await fs.writeFile(path.join(dir, "original.svg"), clean);
    await fs.writeFile(path.join(masterDir, "original.svg"), clean);
    return { key, originalFile: "original.svg", mime: "image/svg+xml", width, height, bytes: Buffer.byteLength(clean), variants: [] };
  }

  let meta: SharpMetadata;
  try { meta = await sharp(input).metadata(); } catch { throw new ImageError("This file is not a supported image. Please upload JPG, PNG, WebP, GIF or SVG."); }
  const fmt = meta.format ? RASTER_FORMATS[meta.format] : undefined;
  if (!fmt) throw new ImageError("Unsupported image type. Please upload JPG, PNG, WebP, GIF or SVG.");
  if ((meta.width ?? 0) * (meta.height ?? 0) > 60_000_000) throw new ImageError("The image dimensions are too large.");

  // Base pipeline: honour EXIF rotation, optional crop. Metadata is not copied to outputs.
  const base = () => {
    let p = sharp(input, { animated: false }).rotate();
    if (opts.crop) p = p.extract({
      left: Math.max(0, Math.round(opts.crop.left)), top: Math.max(0, Math.round(opts.crop.top)),
      width: Math.max(1, Math.round(opts.crop.width)), height: Math.max(1, Math.round(opts.crop.height)),
    });
    return p;
  };

  // Private master: the uploaded bytes, untouched.
  await fs.mkdir(masterDir, { recursive: true });
  const originalFile = `original.${fmt.ext}`;
  await fs.writeFile(path.join(masterDir, originalFile), input);

  // Working copy (rotated/cropped) in lossless form, used only to produce the variants.
  const workBuf = await base().png({ compressionLevel: 1 }).toBuffer();
  const info = await sharp(workBuf).metadata();
  const width = info.width ?? 0, height = info.height ?? 0;
  await fs.mkdir(dir, { recursive: true });

  const widths: number[] = VARIANT_WIDTHS.filter((w) => w < width);
  widths.push(Math.min(width, VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1]));
  const variants: Variant[] = [];
  for (const w of [...new Set(widths)].sort((a, b) => a - b)) {
    const file = `${w}.webp`;
    await sharp(workBuf).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80, effort: 5 }).toFile(path.join(dir, file));
    variants.push({ w, file });
  }

  return { key, originalFile, mime: fmt.mime, width, height, bytes: input.length, variants };
}

/** Delete an image's folder (used when an image is deleted from the media library). */
export async function deleteImageFiles(key: string): Promise<void> {
  if (!/^[a-z0-9]+$/.test(key)) return;
  await fs.rm(path.join(imagesDir(), key), { recursive: true, force: true });
  await fs.rm(path.join(originalsDir(), key), { recursive: true, force: true });
}
