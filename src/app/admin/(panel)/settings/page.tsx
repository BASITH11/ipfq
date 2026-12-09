import Link from "next/link";
import { AlertTriangle, ArrowRight, Upload, Undo2 } from "lucide-react";
import { requireAdminPage } from "@/lib/auth";
import { settingsStatus } from "@/lib/admin/queries";
import { SETTINGS } from "@/content/schemas";
import { discardSettings, publishSettings } from "@/lib/admin/content-actions";
import { ActionButton, Badge } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";

export const metadata = { title: "Site settings" };

export default async function SettingsHome() {
  await requireAdminPage();
  const st = await settingsStatus();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy">Site settings</h1>
          <p className="text-sm text-grey">Things shown on every page: logo, menu, social links and footer.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/admin/preview/?path=%2F" target="_blank" rel="noopener" className={btn.secondary}>Preview draft</a>
          <ActionButton action={publishSettings} label="Publish site settings" className={btn.primary} icon={<Upload aria-hidden className="size-4" />}
            confirm="Publish the site settings? Every page will show them right away." />
        </div>
      </div>
      {st.changed.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <span>Unpublished changes in: {st.changed.map((k) => SETTINGS[k]?.label ?? k).join(", ")}.</span>
          <ActionButton action={discardSettings} label="Discard changes" className={btn.small} icon={<Undo2 aria-hidden className="size-3.5" />}
            confirm="Throw away all unpublished changes to the site settings? This can't be undone." />
        </div>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
        {Object.entries(SETTINGS).map(([key, s]) => (
          <li key={key}>
            <Link href={`/admin/settings/${key}/`} className="flex items-center gap-4 px-5 py-4 hover:bg-light">
              <div className="min-w-0 flex-1"><p className="font-semibold text-navy">{s.label}</p><p className="text-sm text-grey">{s.description}</p></div>
              {st.changed.includes(key) && <Badge tone="blue">Changed</Badge>}
              {st.flags[key] > 0 && <Badge tone="amber"><AlertTriangle aria-hidden className="size-3" />{st.flags[key]}</Badge>}
              <ArrowRight aria-hidden className="size-4 text-grey" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
