import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { MediaMap } from "@/lib/media";
import { articleDate, type Article } from "@/lib/news";
import { Img } from "./ui";

export function NewsCards({ articles, media }: { articles: Article[]; media: MediaMap }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {articles.map((a) => (
        <li key={a.id}>
          <Link href={`/news/${a.slug}/`} className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-white transition-shadow hover:shadow-[0_18px_40px_-24px_rgba(11,59,82,0.45)]">
            {a.coverMediaId && media[a.coverMediaId] ? (
              <Img media={media[a.coverMediaId]} width={800} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/10] w-full object-cover" />
            ) : <span aria-hidden className="block aspect-[16/10] w-full bg-light" />}
            <span className="flex flex-1 flex-col p-5">
              <span className="text-xs font-semibold text-cta">{[a.category, articleDate(a.publishedAt)].filter(Boolean).join(" · ")}</span>
              <span className="mt-2 font-display text-lg font-bold leading-snug text-navy group-hover:text-cta">{a.title}</span>
              {a.excerpt && <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-grey">{a.excerpt}</span>}
              <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-cta">Read more<ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" /></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
