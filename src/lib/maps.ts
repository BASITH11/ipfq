/**
 * Turns what was typed in the admin "Map location" field into a Google Maps embed.
 * Accepted: a street address, coordinates ("25.2854, 51.5310") or a Google Maps link
 * (a full link; short maps.app.goo.gl links are expanded by the admin when pasted).
 * No API key is needed: the embed uses https://www.google.com/maps?q=…&output=embed.
 */

const COORDS = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;
const GOOGLE_HOST = /(^|\.)google\.[a-z.]{2,6}$/i;
const SHORT_HOST = /^(maps\.app\.goo\.gl|goo\.gl)$/i;

const validCoords = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

function parseUrl(s: string): URL | null {
  if (!/^https?:\/\//i.test(s)) return null;
  try { return new URL(s); } catch { return null; }
}

/** True for a short Google Maps share link (maps.app.goo.gl/…), which must be expanded first. */
export function isShortMapLink(input: string): boolean {
  const u = parseUrl(input.trim());
  return !!u && SHORT_HOST.test(u.hostname);
}

/** True for any link that Google Maps can open (used to decide whether to open the link itself). */
export function isGoogleMapsLink(input: string): boolean {
  const u = parseUrl(input.trim());
  return !!u && (SHORT_HOST.test(u.hostname) || (GOOGLE_HOST.test(u.hostname) && /\/maps/.test(u.pathname)) || /^maps\.google\./i.test(u.hostname));
}

/** The place to show: "lat,lng" or an address. Null when nothing usable was typed. */
export function mapQuery(input: string | null | undefined): string | null {
  const s = (input ?? "").trim();
  if (!s) return null;

  const c = s.match(COORDS);
  if (c) return validCoords(+c[1], +c[2]) ? `${+c[1]},${+c[2]}` : null;

  const u = parseUrl(s);
  if (!u) return s.length <= 300 ? s : null; // a plain address
  if (!isGoogleMapsLink(s) || SHORT_HOST.test(u.hostname)) return null;

  // The exact pin of a place link: …!3d40.7255397!4d-74.0018723
  const pin = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pin && validCoords(+pin[1], +pin[2])) return `${+pin[1]},${+pin[2]}`;
  const q = u.searchParams.get("q") ?? u.searchParams.get("query") ?? u.searchParams.get("destination");
  if (q?.trim()) return q.trim();
  const place = u.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/);
  if (place) return decodeURIComponent(place[1].replace(/\+/g, " "));
  const at = u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (at && validCoords(+at[1], +at[2])) return `${+at[1]},${+at[2]}`;
  return null;
}

/** Address of the embedded map, or null. */
export function mapEmbedUrl(input: string | null | undefined): string | null {
  const q = mapQuery(input);
  return q ? `https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed` : null;
}

/** Where "Open in Google Maps" goes: the pasted Google link itself, otherwise a search for the place. */
export function mapOpenUrl(input: string | null | undefined): string | null {
  const s = (input ?? "").trim();
  if (isGoogleMapsLink(s)) return s;
  const q = mapQuery(s);
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : null;
}
