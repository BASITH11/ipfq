import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedArticles } from "@/lib/news";
import { loadMedia } from "@/lib/content";
import { Banner } from "@/components/site/sections/pages";
import { NewsCards } from "@/components/site/NewsCards";
import { Container } from "@/components/site/ui";

export const revalidate = false;
export const metadata: Metadata = { title: "News and Articles", alternates: { canonical: "/news/" } };

/** Exists only once at least one article is published. */
export default async function NewsIndex() {
  const articles = await getPublishedArticles();
  if (!articles.length) notFound();
  const media = await loadMedia(articles.map((a) => ({ cover: a.coverMediaId })));
  return (
    <>
      <Banner first title="News and Articles" crumbs={[{ label: "Home", href: "/" }, { label: "News and Articles" }]} />
      <section className="py-14 sm:py-20"><Container><NewsCards articles={articles} media={media} /></Container></section>
    </>
  );
}
