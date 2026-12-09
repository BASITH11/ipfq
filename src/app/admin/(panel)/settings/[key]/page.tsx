import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { loadLibrary } from "@/lib/admin/queries";
import { SETTINGS } from "@/content/schemas";
import { saveSetting } from "@/lib/admin/content-actions";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { Notice } from "@/components/admin/ui";

export const metadata = { title: "Site settings" };

export default async function SettingEditor({ params }: { params: Promise<{ key: string }> }) {
  await requireAdminPage();
  const key = (await params).key;
  const def = SETTINGS[key];
  if (!def) notFound();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  const stored = row ? JSON.parse(row.draft) : def.isList ? [] : {};
  const library = await loadLibrary();
  return (
    <div className="space-y-6">
      <Link href="/admin/settings/" className="inline-flex items-center gap-1 text-sm text-grey hover:text-cta"><ChevronLeft aria-hidden className="size-4" />Site settings</Link>
      <div>
        <h1 className="font-display text-3xl font-bold text-navy">{def.label}</h1>
        <p className="text-sm text-grey">{def.description}</p>
      </div>
      <Notice kind="info">Changes are saved as a draft. Press “Publish site settings” on the Site settings screen to make them live.</Notice>
      <div className="rounded-2xl border border-border bg-white p-4 sm:p-6">
        {def.isList
          ? <ContentEditor fields={[def.isList]} initial={{ [def.isList.key]: stored }} listKey={def.isList.key} library={library} action={saveSetting} hidden={{ key }} />
          : <ContentEditor fields={def.fields} initial={stored} library={library} action={saveSetting} hidden={{ key }} />}
      </div>
    </div>
  );
}
