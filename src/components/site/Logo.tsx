import fs from "node:fs/promises";
import path from "node:path";
import { imagesDir } from "@/lib/images";
import type { Media } from "@/lib/media";
import { Img } from "./ui";

/** Reads an uploaded SVG (already cleaned of scripts when it was uploaded) for inline drawing. */
async function readSvg(media: Media): Promise<string | null> {
  if (media.mime !== "image/svg+xml") return null;
  try {
    const svg = await fs.readFile(path.join(imagesDir(), media.key, "original.svg"), "utf8");
    return svg.replace(/<svg\b/, '<svg aria-hidden="true" focusable="false" style="height:100%;width:auto;display:block"');
  } catch { return null; }
}

/**
 * The site logo. On dark backgrounds an SVG logo is drawn inline so its dark lettering can be
 * shown in white (see `.logo-on-dark` in globals.css). The logo file itself is never changed.
 * A non-SVG logo on a dark background is shown in white with a CSS filter.
 */
export async function Logo({ media, alt, onDark, className = "" }: { media: Media | undefined; alt: string; onDark?: boolean; className?: string }) {
  if (!media) return <span className={`font-display text-xl font-bold ${onDark ? "text-white" : "text-navy"}`}>{alt}</span>;
  const svg = onDark ? await readSvg(media) : null;
  if (svg) return <span role="img" aria-label={media.alt || alt} className={`logo-on-dark block ${className}`} dangerouslySetInnerHTML={{ __html: svg }} />;
  return <Img media={media} fallbackAlt={alt} width={480} sizes="240px" priority className={`${className} w-auto ${onDark ? "brightness-0 invert" : ""}`} />;
}

/**
 * A one-colour icon drawn in the given colour (e.g. white on a dark tile, blue on a light tile).
 * SVG icons are recoloured on screen only; other image types are shown as they are.
 */
export async function TintedIcon({ media, color, className = "" }: { media: Media | undefined; color: string; className?: string }) {
  if (!media) return null;
  const svg = await readSvg(media);
  if (!svg) return <Img media={media} width={96} sizes="32px" className={`${className} object-contain`} />;
  return (
    <span aria-hidden className={`svg-tint block ${className}`} style={{ ["--tint" as string]: color }}
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}
