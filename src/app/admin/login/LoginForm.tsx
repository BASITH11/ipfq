"use client";
import { useActionState, useState } from "react";
import { Loader2, LogIn } from "lucide-react";
import { loginAction, type FormState } from "@/lib/admin/other-actions";
import { Notice, btn, inputCls } from "@/components/admin/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(loginAction, {});
  // Kept after a wrong password (React empties the form after each try).
  const [username, setUsername] = useState("");
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy">Username</span>
        <input name="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required className={inputCls} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-navy">Password</span>
        <input name="password" type="password" autoComplete="current-password" required className={inputCls} />
      </label>
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <button disabled={pending} className={`${btn.primary} w-full`}>
        {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <LogIn aria-hidden className="size-4" />}Log in
      </button>
    </form>
  );
}
