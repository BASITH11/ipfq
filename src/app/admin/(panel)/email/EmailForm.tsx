"use client";
import { useActionState } from "react";
import { Loader2, Save, Send } from "lucide-react";
import { saveEmailSettings, sendTestEmail, type FormState } from "@/lib/admin/other-actions";
import { CsrfField, Notice, btn, inputCls } from "@/components/admin/ui";

type Init = { host: string; port: number; secure: boolean; user: string; from: string; to: string; hasPassword: boolean };

export function EmailForm({ initial }: { initial: Init }) {
  const [saved, save, saving] = useActionState<FormState, FormData>(saveEmailSettings, {});
  const [tested, test, testing] = useActionState<FormState, FormData>(sendTestEmail, {});
  const label = "mb-1.5 block text-sm font-semibold text-navy";
  const help = "mt-1 block text-xs text-grey";
  return (
    <div className="space-y-6">
      <form action={save} className="space-y-5 rounded-2xl border border-border bg-white p-4 sm:p-6">
        <CsrfField />
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <label className="block"><span className={label}>Mail server</span><input name="host" defaultValue={initial.host} className={inputCls} placeholder="e.g. smtp.gmail.com" /></label>
          <label className="block"><span className={label}>Port</span><input name="port" type="number" defaultValue={initial.port} className={inputCls} /></label>
        </div>
        <label className="flex items-center gap-2.5 text-sm text-navy"><input type="checkbox" name="secure" defaultChecked={initial.secure} className="size-4 accent-cta" />Use a secure connection from the start (usually on for port 465, off for 587)</label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className={label}>Username</span><input name="user" defaultValue={initial.user} autoComplete="off" className={inputCls} /></label>
          <label className="block"><span className={label}>Password</span><input name="password" type="password" autoComplete="new-password" className={inputCls} placeholder={initial.hasPassword ? "saved – leave empty to keep" : ""} />
            <span className={help}>Stored encrypted.</span></label>
        </div>
        <label className="block"><span className={label}>Send from</span><input name="from" defaultValue={initial.from} className={inputCls} placeholder="IPFQ Website <info@example.com>" />
          <span className={help}>Usually must be an address of the account above.</span></label>
        <label className="block"><span className={label}>Send messages to</span><input name="to" defaultValue={initial.to} className={inputCls} placeholder="you@example.com" />
          <span className={help}>Where contact form messages go. Several addresses: separate with commas.</span></label>
        {saved.error && <Notice kind="error">{saved.error}</Notice>}
        {saved.ok && <Notice kind="ok">{saved.message}</Notice>}
        <button disabled={saving} className={btn.primary}>{saving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}Save</button>
      </form>
      <form action={test} className="space-y-3 rounded-2xl border border-border bg-white p-4 sm:p-6">
        <CsrfField />
        <h2 className="font-display text-lg font-bold text-navy">Test it</h2>
        <p className="text-sm text-grey">Save first, then send a test email to the “Send messages to” address.</p>
        {tested.error && <Notice kind="error">{tested.error}</Notice>}
        {tested.ok && <Notice kind="ok">{tested.message}</Notice>}
        <button disabled={testing} className={btn.secondary}>{testing ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Send aria-hidden className="size-4" />}Send test email</button>
      </form>
    </div>
  );
}
