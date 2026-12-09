"use client";
import { usePathname } from "next/navigation";

/** Shown only while the admin previews unpublished changes. */
export function PreviewBar() {
  const path = usePathname() ?? "/";
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-[80] flex flex-wrap items-center justify-center gap-3 bg-amber-400 px-4 py-2.5 text-sm font-semibold text-navy shadow-[0_-6px_20px_-10px_rgba(0,0,0,0.4)]">
      Preview: you are seeing unpublished changes. Visitors still see the published version.
      <form method="post" action={`/admin/preview/exit/?path=${encodeURIComponent(path)}`}>
        <button className="rounded-full bg-navy px-4 py-1.5 text-white hover:bg-cta">Exit preview</button>
      </form>
    </div>
  );
}
