import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { Badge } from "@/components/admin/ui";

export const metadata = { title: "Messages" };

const emailBadge = (s: string) =>
  s === "sent" ? <Badge tone="green">Emailed</Badge> : s === "failed" ? <Badge tone="red">Email failed</Badge> : s === "not_configured" ? <Badge>Not emailed</Badge> : <Badge>Email pending</Badge>;

export default async function Messages() {
  await requireAdminPage();
  const rows = await db.select().from(schema.contactMessages).orderBy(desc(schema.contactMessages.createdAt)).limit(500);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy">Messages</h1>
        <p className="text-sm text-grey">Messages sent with the contact form on the website.</p>
      </div>
      {rows.length === 0 ? <p className="rounded-2xl border border-border bg-white p-8 text-center text-grey">No messages yet.</p> : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
          {rows.map((m) => (
            <li key={m.id}>
              <Link href={`/admin/messages/${m.id}/`} className={`flex items-center gap-4 px-5 py-3.5 hover:bg-light ${m.readAt ? "" : "bg-sky-50/60"}`}>
                <span aria-hidden className={`size-2 shrink-0 rounded-full ${m.readAt ? "bg-transparent" : "bg-brand"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-navy ${m.readAt ? "" : "font-bold"}`}>{m.name} <span className="font-normal text-grey">&lt;{m.email}&gt;</span></p>
                  <p className="truncate text-sm text-grey">{m.message}</p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="text-xs text-grey">{m.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC</p>
                  {emailBadge(m.emailStatus)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
