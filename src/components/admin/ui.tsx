"use client";
/** Small shared pieces for the admin screens. */
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

/** The CSRF token of the current login, added to every admin form. */
const CsrfContext = createContext("");
export const CsrfProvider = ({ token, children }: { token: string; children: ReactNode }) => <CsrfContext.Provider value={token}>{children}</CsrfContext.Provider>;
export const useCsrf = () => useContext(CsrfContext);
export const CsrfField = () => <input type="hidden" name="_csrf" value={useCsrf()} />;

import { btn } from "./styles";
export { btn, inputCls } from "./styles";

export function Notice({ kind, children }: { kind: "ok" | "error" | "info"; children: ReactNode }) {
  if (!children) return null;
  const cls = kind === "ok" ? "border-green-200 bg-green-50 text-green-800" : kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-sky-200 bg-sky-50 text-sky-900";
  const Icon = kind === "error" ? AlertTriangle : CheckCircle2;
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${cls}`}>
      {kind !== "info" && <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />}<span>{children}</span>
    </p>
  );
}

type Result = { ok?: boolean; error?: string; message?: string };

/**
 * A button that runs an admin action (with the CSRF token and the given values), optionally asks
 * for confirmation first, shows the result, and refreshes the screen.
 */
export function ActionButton({ action, values = {}, label, className = btn.secondary, confirm, icon, showResult = true }: {
  action: (f: FormData) => Promise<Result | void>; values?: Record<string, string | number>; label: ReactNode; className?: string;
  confirm?: string; icon?: ReactNode; showResult?: boolean;
}) {
  const csrf = useCsrf();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Result | null>(null);
  return (
    <span className="inline-flex flex-col gap-2">
      <button type="button" disabled={pending} className={className}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          const f = new FormData();
          f.set("_csrf", csrf);
          for (const [k, v] of Object.entries(values)) f.set(k, String(v));
          start(async () => {
            const r = (await action(f)) ?? { ok: true };
            setRes(r);
            router.refresh();
          });
        }}>
        {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : icon}{label}
      </button>
      {showResult && res?.error && <Notice kind="error">{res.error}</Notice>}
      {showResult && res?.ok && res.message && <Notice kind="ok">{res.message}</Notice>}
    </span>
  );
}

export function Badge({ tone = "grey", children }: { tone?: "grey" | "amber" | "green" | "blue" | "red"; children: ReactNode }) {
  const cls = { grey: "bg-slate-100 text-slate-700", amber: "bg-amber-100 text-amber-800", green: "bg-green-100 text-green-800", blue: "bg-sky-100 text-sky-800", red: "bg-red-100 text-red-800" }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}
