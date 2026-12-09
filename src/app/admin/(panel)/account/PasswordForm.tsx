"use client";
import { useActionState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { changePasswordAction, type FormState } from "@/lib/admin/other-actions";
import { CsrfField, Notice, btn, inputCls } from "@/components/admin/ui";

export function PasswordForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const label = "mb-1.5 block text-sm font-semibold text-navy";
  return (
    <form action={action} className="max-w-md space-y-4 rounded-2xl border border-border bg-white p-4 sm:p-6">
      <CsrfField />
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <h2 className="font-display text-lg font-bold text-navy">Change password</h2>
      <label className="block"><span className={label}>Current password</span><input name="current" type="password" required autoComplete="current-password" className={inputCls} /></label>
      <label className="block"><span className={label}>New password</span><input name="password" type="password" required minLength={10} autoComplete="new-password" className={inputCls} />
        <span className="mt-1 block text-xs text-grey">At least 10 characters. A short sentence is easy to remember and hard to guess.</span></label>
      <label className="block"><span className={label}>New password again</span><input name="again" type="password" required autoComplete="new-password" className={inputCls} /></label>
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <button disabled={pending} className={btn.primary}>{pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <KeyRound aria-hidden className="size-4" />}Save new password</button>
    </form>
  );
}
