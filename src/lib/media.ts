/** Image records and URL helpers (safe to use on server and client). */
export type Media = {
  id: number;
  key: string;
  mime: string;
  width: number;
  height: number;
  alt: string;
  variants: { w: number; file: string }[];
};
export type MediaMap = Record<number, Media>;

export const mediaUrl = (m: Media, file: string) => `/uploads/images/${m.key}/${file}`;

/** Best single URL for an image, around the requested width. */
export function mediaSrc(m: Media, width = 1600): string {
  if (m.mime === "image/svg+xml" || m.variants.length === 0) return mediaUrl(m, "original.svg");
  const v = m.variants.find((x) => x.w >= width) ?? m.variants[m.variants.length - 1];
  return mediaUrl(m, v.file);
}

/** "url 480w, url 960w, …" for responsive images. */
export function mediaSrcSet(m: Media): string | undefined {
  if (m.mime === "image/svg+xml" || m.variants.length < 2) return undefined;
  return m.variants.map((v) => `${mediaUrl(m, v.file)} ${v.w}w`).join(", ");
}
