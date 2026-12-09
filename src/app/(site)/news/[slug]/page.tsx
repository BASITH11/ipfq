import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { articleDate, getArticle } from "@/lib/news";
import { loadMedia } from "@/lib/content";
import { Banner } from "@/components/site/sections/pages";
import { Container, Img } from "@/components/site/ui";

export const revalidate = false;
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await getArticle(decodeURIComponent((await params).slug));
  return a ? { title: a.title, description: a.excerpt || undefined, alternates: { canonical: `/news/${a.slug}/` } } : {};
}

export default async function ArticlePage({ params }: P) {
  const a = await getArticle(decodeURIComponent((await params).slug));
  if (!a) notFound();
  const media = a.coverMediaId ? await loadMedia({ cover: a.coverMediaId }) : {};
  const cover = a.coverMediaId ? media[a.coverMediaId] : undefined;
  return (
    <>
      <Banner first title={a.title} eyebrow={[a.category, articleDate(a.publishedAt)].filter(Boolean).join(" · ")}
        crumbs={[{ label: "Home", href: "/" }, { label: "News and Articles", href: "/news/" }, { label: a.title }]} />
      <article className="py-12 sm:py-16">
        <Container className="max-w-[820px]">
          {cover && <Img media={cover} width={1600} sizes="(min-width: 860px) 820px, 100vw" className="mb-10 w-full rounded-card" />}
          <div className="space-y-5 text-[17px] leading-relaxed text-ink">
            {a.body.split(/\n\s*\n/).filter((p) => p.trim()).map((p, i) => <p key={i} className="whitespace-pre-line">{p.trim()}</p>)}
          </div>
          <Link href="/news/" className="mt-12 inline-flex items-center gap-1 text-sm font-semibold text-cta hover:underline"><ChevronLeft aria-hidden className="size-4" />All news and articles</Link>
        </Container>
      </article>
    </>
  );
}
