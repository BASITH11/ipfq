import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { requireAdminPage } from "@/lib/auth";
import { listPages } from "@/lib/admin/queries";
import { Badge } from "@/components/admin/ui";

export const metadata = { title: "Pages" };

export default async function PagesList() {
  await requireAdminPage();
  const pages = await listPages();
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold text-navy">Pages</h1>
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
        {pages.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/pages/${p.id}/`} className="flex items-center gap-4 px-5 py-4 hover:bg-light">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-navy">{p.title}</p>
                <p className="truncate text-sm text-grey">{p.path} · {p.sections} sections</p>
              </div>
              {p.changes > 0 && <Badge tone="blue">Unpublished changes</Badge>}
              {p.flags > 0 && <Badge tone="amber"><AlertTriangle aria-hidden className="size-3" />{p.flags}</Badge>}
              <ArrowRight aria-hidden className="size-4 text-grey" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
