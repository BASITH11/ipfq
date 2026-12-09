import Link from "next/link";
import { count, eq, isNull } from "drizzle-orm";
import { AlertTriangle, ArrowRight, FileText, Mail, Settings } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { listPages, settingsStatus } from "@/lib/admin/queries";
import { getSmtpConfig, isConfigured } from "@/lib/mail";
import { Notice } from "@/components/admin/ui";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const pages = await listPages();
  const st = await settingsStatus();
  const [{ unread }] = await db.select({ unread: count() }).from(schema.contactMessages).where(isNull(schema.contactMessages.readAt));
  const [{ published }] = await db.select({ published: count() }).from(schema.articles).where(eq(schema.articles.status, "published"));
  const smtp = isConfigured(await getSmtpConfig());
  const pageChanges = pages.filter((p) => p.changes > 0);
  const flags = pages.reduce((n, p) => n + p.flags, 0) + Object.values(st.flags).reduce((a, b) => a + b, 0);

  const card = "rounded-2xl border border-border bg-white p-5";
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold text-navy">Dashboard</h1>
      {sp.password === "changed" && <Notice kind="ok">Your new password is saved.</Notice>}
      {!smtp && <Notice kind="info">Contact form messages are saved under “Messages”, but are not emailed yet. Set up <Link href="/admin/email/" className="font-semibold underline">Email settings</Link> to receive them by email.</Notice>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/admin/messages/" className={`${card} hover:border-cta`}>
          <Mail aria-hidden className="size-5 text-cta" />
          <p className="mt-3 font-display text-3xl font-bold text-navy">{unread}</p>
          <p className="text-sm text-grey">unread {Number(unread) === 1 ? "message" : "messages"}</p>
        </Link>
        <Link href="/admin/pages/" className={`${card} hover:border-cta`}>
          <FileText aria-hidden className="size-5 text-cta" />
          <p className="mt-3 font-display text-3xl font-bold text-navy">{pageChanges.length + (st.changed.length ? 1 : 0)}</p>
          <p className="text-sm text-grey">with unpublished changes</p>
        </Link>
        <div className={card}>
          <AlertTriangle aria-hidden className="size-5 text-amber-600" />
          <p className="mt-3 font-display text-3xl font-bold text-navy">{flags}</p>
          <p className="text-sm text-grey">details marked “needs real info”</p>
        </div>
      </div>

      {(pageChanges.length > 0 || st.changed.length > 0) && (
        <section className={card}>
          <h2 className="font-display text-lg font-bold text-navy">Waiting to be published</h2>
          <p className="text-sm text-grey">Visitors don't see these changes until you press “Publish”.</p>
          <ul className="mt-3 divide-y divide-border">
            {pageChanges.map((p) => (
              <li key={p.id}><Link href={`/admin/pages/${p.id}/`} className="flex items-center justify-between py-2.5 text-sm hover:text-cta"><span><b>{p.title}</b> – {p.changes} changed {p.changes === 1 ? "section" : "sections"}</span><ArrowRight aria-hidden className="size-4" /></Link></li>
            ))}
            {st.changed.length > 0 && <li><Link href="/admin/settings/" className="flex items-center justify-between py-2.5 text-sm hover:text-cta"><span><b>Site settings</b> – {st.changed.join(", ")}</span><ArrowRight aria-hidden className="size-4" /></Link></li>}
          </ul>
        </section>
      )}

      {flags > 0 && (
        <section className={card}>
          <h2 className="font-display text-lg font-bold text-navy">Needs real info</h2>
          <p className="text-sm text-grey">These details came from the old website theme (sample addresses, phone numbers, empty links). Replace them with IPFQ's real details, then press “Mark as checked”.</p>
          <ul className="mt-3 divide-y divide-border">
            {pages.filter((p) => p.flags).map((p) => (
              <li key={p.id}><Link href={`/admin/pages/${p.id}/`} className="flex items-center justify-between py-2.5 text-sm hover:text-cta"><span><b>{p.title}</b> – {p.flags}</span><ArrowRight aria-hidden className="size-4" /></Link></li>
            ))}
            {Object.entries(st.flags).filter(([, n]) => n).map(([k, n]) => (
              <li key={k}><Link href={`/admin/settings/${k}/`} className="flex items-center justify-between py-2.5 text-sm hover:text-cta"><span><b>Site settings › {k}</b> – {n}</span><ArrowRight aria-hidden className="size-4" /></Link></li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <h2 className="font-display text-lg font-bold text-navy">How editing works</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-grey">
          <li>Open <b>Pages</b>, choose a page, then a section, and change the text or images. Press <b>Save draft</b>.</li>
          <li>Press <b>Preview</b> on the page to see your draft exactly as visitors will.</li>
          <li>Press <b>Publish</b> to make the changes live. Until then visitors see the old version.</li>
          <li>Menu, footer, logo and social links are under <Link href="/admin/settings/" className="text-cta underline"><Settings aria-hidden className="inline size-3.5" /> Site settings</Link>.</li>
        </ol>
        <p className="mt-3 text-sm text-grey">News &amp; Articles: {Number(published)} published. The news area stays hidden on the website until at least one article is published.</p>
      </section>
    </div>
  );
}
