import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ChevronLeft, Mail, Send, Trash2 } from "lucide-react";
import { db, schema } from "@/db";
import { requireAdminPage } from "@/lib/auth";
import { deleteMessage, resendMessage, setMessageRead } from "@/lib/admin/other-actions";
import { ActionButton, Badge } from "@/components/admin/ui";
import { btn } from "@/components/admin/styles";

export const metadata = { title: "Message" };

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const id = Number((await params).id);
  let [m] = Number.isInteger(id) ? await db.select().from(schema.contactMessages).where(eq(schema.contactMessages.id, id)).limit(1) : [];
  if (!m) notFound();
  // Opening a message marks it as read.
  if (!m.readAt) { await db.update(schema.contactMessages).set({ readAt: new Date() }).where(eq(schema.contactMessages.id, id)); m = { ...m, readAt: new Date() }; }
  const row = (k: string, v: string) => v ? <div className="grid gap-1 sm:grid-cols-[120px_1fr]"><dt className="text-sm font-semibold text-grey">{k}</dt><dd className="break-words text-ink">{v}</dd></div> : null;
  return (
    <div className="space-y-6">
      <Link href="/admin/messages/" className="inline-flex items-center gap-1 text-sm text-grey hover:text-cta"><ChevronLeft aria-hidden className="size-4" />All messages</Link>
      <div className="space-y-5 rounded-2xl border border-border bg-white p-5 sm:p-6">
        <h1 className="font-display text-2xl font-bold text-navy">Message from {m.name}</h1>
        <dl className="space-y-2">
          {row("Received", `${m.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC`)}
          {row("Email", m.email)}{row("Phone", m.phone)}{row("Company", m.company)}
        </dl>
        <p className="whitespace-pre-wrap rounded-xl bg-paper p-4 leading-relaxed text-ink">{m.message}</p>
        <p className="text-sm text-grey">
          Email to you: {m.emailStatus === "sent" ? <Badge tone="green">sent</Badge> : m.emailStatus === "failed" ? <Badge tone="red">failed</Badge> : <Badge>not sent</Badge>}
          {m.emailError && <span className="mt-1 block text-xs text-red-700">{m.emailError}</span>}
        </p>
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: your message to IPFQ")}`} className={btn.primary}><Mail aria-hidden className="size-4" />Reply by email</a>
          {m.emailStatus !== "sent" && <ActionButton action={resendMessage} values={{ id: m.id }} label="Send to my email again" icon={<Send aria-hidden className="size-4" />} />}
          <ActionButton action={setMessageRead} values={{ id: m.id, read: "false" }} label="Mark as unread" showResult={false} />
          <ActionButton action={deleteMessage} values={{ id: m.id }} label="Delete" className={btn.danger} icon={<Trash2 aria-hidden className="size-4" />} confirm="Delete this message permanently?" />
        </div>
      </div>
    </div>
  );
}
