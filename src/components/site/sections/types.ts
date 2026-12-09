import type { ReactNode } from "react";
import type { MediaMap } from "@/lib/media";
import type { SiteSettings } from "@/lib/types";

export type Crumb = { label: string; href?: string };

export type SectionProps<T = any> = {
  data: T;
  media: MediaMap;
  settings: SiteSettings;
  /** True for the first section on the page (it gets the page's main heading). */
  first: boolean;
  /** Sections drawn as part of this one (see `absorbs`). */
  partners: { type: string; data: any }[];
  /** Breadcrumb trail for the page: Home › … › this page. */
  crumbs: Crumb[];
  pageTitle: string;
};

/**
 * absorbs: section types drawn inside this one when they follow it directly.
 * underHeader: this section, when it opens a page, starts at the very top behind the transparent
 * header (photo/title banners). Otherwise PageSections adds a gap the height of the header.
 */
export type Renderer = ((p: SectionProps) => ReactNode | Promise<ReactNode>) & {
  absorbs?: string[];
  underHeader?: (data: any) => boolean;
};
