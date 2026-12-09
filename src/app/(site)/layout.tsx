import type { ReactNode } from "react";
import type { Metadata } from "next";
import { getSettings, isPreview, loadMedia } from "@/lib/content";
import { mediaSrc } from "@/lib/media";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { PreviewBar } from "@/components/site/PreviewBar";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const media = await loadMedia({ favicon: settings.site.favicon });
  const fav = media[settings.site.favicon];
  return {
    metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
    title: { default: settings.site.name, template: `%s – ${settings.site.name}` },
    icons: fav ? { icon: mediaSrc(fav, 192), apple: mediaSrc(fav, 192) } : undefined,
    openGraph: { siteName: settings.site.name, type: "website" },
  };
}

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  const media = await loadMedia(settings.site);
  return (
    <>
      <Header settings={settings} media={media} />
      <main id="main">{children}</main>
      <Footer settings={settings} media={media} />
      {(await isPreview()) && <PreviewBar />}
    </>
  );
}
