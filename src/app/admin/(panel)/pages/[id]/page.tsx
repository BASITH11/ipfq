import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronLeft, Eye, EyeOff, Pencil, Upload, Undo2 } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { pagePath, sectionChanged } from "@/lib/admin/queries";
import { SECTION_TYPES } from "@/content/schemas";
import { discardPageDraft, moveSection, publishPage, toggleSection } from "@/lib/admin/content-actions";
import { ActionButton, Badge } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";
import { AddSection, PageDetails } from "./parts";

export const metadata = { title: "Edit page" };

export default async function PageEditor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const [page] = Number.isInteger(id) ? await db.select().from(schema.pages).where(eq(schema.pages.id, id)).limit(1) : [];
  if (!page) notFound();
  const secs = (await db.select().from(schema.sections).where(eq(schema.sections.pageId, id))).sort((a, b) => a.sortDraft - b.sortDraft || a.id - b.id);
  const changed = secs.filter(sectionChanged).length;
  const path = pagePath(page.slug);

  return (
    <div className="space-y-6">
      <Link href="/admin/pages/" className="inline-flex items-center gap-1 text-sm text-grey hover:text-cta"><ChevronLeft aria-hidden className="size-4" />All pages</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy">{page.title}</h1>
          <p className="text-sm text-grey">Address: <a href={path} target="_blank" rel="noopener" className="text-cta underline">{path}</a></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/admin/preview/?path=${encodeURIComponent(path)}`} target="_blank" rel="noopener" className={btn.secondary}><Eye aria-hidden className="size-4" />Preview draft</a>
          <ActionButton action={publishPage} values={{ pageId: id }} label="Publish" className={btn.primary} icon={<Upload aria-hidden className="size-4" />}
            confirm={`Publish all changes to “${page.title}”? Visitors will see them right away.`} />
        </div>
      </div>
      {changed > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <span>{changed} {changed === 1 ? "section has" : "sections have"} changes that visitors don't see yet.</span>
          <ActionButton action={discardPageDraft} values={{ pageId: id }} label="Discard changes" className={btn.small} icon={<Undo2 aria-hidden className="size-3.5" />}
            confirm="Throw away all unpublished changes on this page and go back to what is live? This can't be undone." />
        </div>
      ) : <p className="text-sm text-grey">Everything on this page is published.</p>}

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-navy">Sections (top to bottom)</h2>
        <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
          {secs.map((s, i) => {
            const flags = (() => { try { return (JSON.parse(s.dataDraft)._review ?? []).length; } catch { return 0; } })();
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${s.visibleDraft ? "" : "bg-paper"}`}>
                <span className="w-6 text-sm font-semibold text-grey">{i + 1}.</span>
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/sections/${s.id}/`} className="font-semibold text-navy hover:text-cta">{s.label}</Link>
                  <p className="text-xs text-grey">{SECTION_TYPES[s.type]?.label ?? s.type}</p>
                </div>
                {!s.visibleDraft && <Badge><EyeOff aria-hidden className="size-3" />Hidden</Badge>}
                {sectionChanged(s) && <Badge tone="blue">Changed</Badge>}
                {flags > 0 && <Badge tone="amber"><AlertTriangle aria-hidden className="size-3" />{flags}</Badge>}
                <div className="flex gap-1">
                  <ActionButton action={moveSection} values={{ id: s.id, dir: "up" }} label={<span className="sr-only">Move up</span>} icon={<ArrowUp aria-hidden className="size-3.5" />} className={btn.small} showResult={false} />
                  <ActionButton action={moveSection} values={{ id: s.id, dir: "down" }} label={<span className="sr-only">Move down</span>} icon={<ArrowDown aria-hidden className="size-3.5" />} className={btn.small} showResult={false} />
                  <ActionButton action={toggleSection} values={{ id: s.id }} label={s.visibleDraft ? "Hide" : "Show"} className={btn.small} showResult={false} />
                  {SECTION_TYPES[s.type] && <Link href={`/admin/sections/${s.id}/`} className={btn.small}><Pencil aria-hidden className="size-3.5" />Edit</Link>}
                </div>
              </li>
            );
          })}
        </ol>
        <AddSection pageId={id} types={Object.entries(SECTION_TYPES).map(([k, v]) => ({ value: k, label: v.label, description: v.description }))} />
      </section>

      <PageDetails id={id} title={page.title} metaDescription={page.metaDescription ?? ""} />
    </div>
  );
}
