import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft, Trash2 } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { loadLibrary } from "@/lib/admin/queries";
import { deleteArticle } from "@/lib/admin/other-actions";
import { ActionButton, Notice } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";
import { ArticleForm } from "./ArticleForm";

export const metadata = { title: "Article" };

export default async function ArticleEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireAdminPage();
  const raw = (await params).id;
  const saved = (await searchParams).saved;
  const id = raw === "new" ? 0 : Number(raw);
  const [a] = id && Number.isInteger(id) ? await db.select().from(schema.articles).where(eq(schema.articles.id, id)).limit(1) : [];
  if (raw !== "new" && !a) notFound();
  const library = await loadLibrary();
  return (
    <div className="space-y-6">
      <Link href="/admin/news/" className="inline-flex items-center gap-1 text-sm text-grey hover:text-cta"><ChevronLeft aria-hidden className="size-4" />All articles</Link>
      <h1 className="font-display text-3xl font-bold text-navy">{a ? a.title : "New article"}</h1>
      {saved && <Notice kind="ok">Article saved.{a?.status === "published" ? <> It is live at <a href={`/news/${a.slug}/`} target="_blank" rel="noopener" className="font-semibold underline">/news/{a.slug}/</a>.</> : " It is a draft, so visitors don't see it."}</Notice>}
      <ArticleForm library={library} article={a ? { id: a.id, title: a.title, slug: a.slug, category: a.category, excerpt: a.excerpt, body: a.body, cover: a.coverMediaId ?? "", status: a.status } : null} />
      {a && (
        <div className="rounded-2xl border border-red-200 bg-white p-4 sm:p-6">
          <h2 className="font-display text-base font-bold text-red-800">Delete this article</h2>
          <div className="mt-3"><ActionButton action={deleteArticle} values={{ id: a.id }} label="Delete article" className={btn.danger} icon={<Trash2 aria-hidden className="size-4" />} confirm={`Delete “${a.title}” permanently?`} /></div>
        </div>
      )}
    </div>
  );
}
