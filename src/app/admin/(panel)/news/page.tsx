import Link from "next/link";
import { desc } from "drizzle-orm";
import { ArrowRight, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { Badge } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";

export const metadata = { title: "News & Articles" };

export default async function NewsAdmin() {
  await requireAdminPage();
  const rows = await db.select().from(schema.articles).orderBy(desc(schema.articles.updatedAt));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy">News &amp; Articles</h1>
          <p className="text-sm text-grey">The “News and Articles” area of the website stays hidden until at least one article is published.</p>
        </div>
        <Link href="/admin/news/new/" className={btn.primary}><Plus aria-hidden className="size-4" />New article</Link>
      </div>
      {rows.length === 0 ? <p className="rounded-2xl border border-border bg-white p-8 text-center text-grey">No articles yet.</p> : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/news/${a.id}/`} className="flex items-center gap-4 px-5 py-4 hover:bg-light">
                <div className="min-w-0 flex-1"><p className="truncate font-semibold text-navy">{a.title}</p><p className="truncate text-sm text-grey">/news/{a.slug}/</p></div>
                {a.status === "published" ? <Badge tone="green">Published</Badge> : <Badge>Draft</Badge>}
                <ArrowRight aria-hidden className="size-4 text-grey" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
