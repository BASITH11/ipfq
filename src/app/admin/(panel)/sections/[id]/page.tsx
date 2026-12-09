import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft, Eye, Trash2 } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { loadLibrary, pagePath } from "@/lib/admin/queries";
import { SECTION_TYPES } from "@/content/schemas";
import { deleteSection, saveSection } from "@/lib/admin/content-actions";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { ActionButton, Notice } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";

export const metadata = { title: "Edit section" };

export default async function SectionEditor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  const [sec] = Number.isInteger(id) ? await db.select().from(schema.sections).where(eq(schema.sections.id, id)).limit(1) : [];
  if (!sec) notFound();
  const [page] = await db.select().from(schema.pages).where(eq(schema.pages.id, sec.pageId)).limit(1);
  const def = SECTION_TYPES[sec.type];
  const library = await loadLibrary();
  const path = pagePath(page?.slug ?? "");

  return (
    <div className="space-y-6">
      <Link href={`/admin/pages/${sec.pageId}/`} className="inline-flex items-center gap-1 text-sm text-grey hover:text-cta"><ChevronLeft aria-hidden className="size-4" />{page?.title ?? "Page"}</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy">{sec.label}</h1>
          <p className="text-sm text-grey">{def?.label ?? sec.type}{def ? ` – ${def.description}` : ""}</p>
        </div>
        <a href={`/admin/preview/?path=${encodeURIComponent(path)}`} target="_blank" rel="noopener" className={btn.secondary}><Eye aria-hidden className="size-4" />Preview draft</a>
      </div>
      <Notice kind="info">Changes are saved as a draft. Visitors see them only after you press “Publish” on the page.</Notice>
      <div className="rounded-2xl border border-border bg-white p-4 sm:p-6">
        {def ? (
          <ContentEditor fields={def.fields} initial={JSON.parse(sec.dataDraft)} library={library} action={saveSection}
            hidden={{ id: sec.id }} section={{ label: sec.label, visible: sec.visibleDraft }} />
        ) : <p className="text-sm text-grey">This section can't be edited here.</p>}
      </div>
      <div className="rounded-2xl border border-red-200 bg-white p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-red-800">Delete this section</h2>
        <p className="mt-1 text-sm text-grey">Removes it from the page and from the live website right away. To remove it only temporarily, use “Hidden from the page” above instead.</p>
        <div className="mt-3">
          <ActionButton action={deleteSection} values={{ id: sec.id }} label="Delete section" className={btn.danger} icon={<Trash2 aria-hidden className="size-4" />}
            confirm={`Delete “${sec.label}” permanently? It disappears from the live website right away.`} />
        </div>
      </div>
    </div>
  );
}
