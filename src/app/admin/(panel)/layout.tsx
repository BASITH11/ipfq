import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { count, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/auth";
import { Sidebar } from "@/components/admin/Sidebar";
import { CsrfProvider } from "@/components/admin/ui";

/** Every admin screen except the login page: requires a login. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/admin/login/");
  const [{ n }] = await db.select({ n: count() }).from(schema.contactMessages).where(isNull(schema.contactMessages.readAt));
  return (
    <CsrfProvider token={s.csrf}>
      <Sidebar username={s.username} unread={Number(n)} />
      <main className="lg:pl-64">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">{children}</div>
      </main>
    </CsrfProvider>
  );
}
