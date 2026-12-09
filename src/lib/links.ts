/**
 * Link rules for the public site.
 * A link that is empty or just "#" goes nowhere. Its text is still shown (content is never
 * dropped), but as plain text instead of a dead clickable link, until a real link is set in admin.
 */
export function realLink(href: string | null | undefined): string | null {
  const h = (href ?? "").trim();
  if (h === "" || h === "#") return null;
  if (/^javascript:/i.test(h)) return null;
  return h;
}

export const isExternal = (href: string) => /^https?:\/\//i.test(href);
