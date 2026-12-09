"use client";
import { useActionState } from "react";
import { Send } from "lucide-react";
import { sendContactMessage, type ContactState } from "@/lib/actions/contact";

type Props = {
  namePlaceholder: string; emailPlaceholder: string; phonePlaceholder: string;
  companyPlaceholder: string; messagePlaceholder: string; consentText: string; buttonText: string;
};

const field = "w-full rounded-xl border border-border bg-white px-4 py-3.5 text-ink placeholder:text-grey/80 outline-none transition focus:border-cta focus:ring-2 focus:ring-cta/20 aria-[invalid=true]:border-red-500";

/** The contact form. Field labels are the placeholders from the admin (kept visible to screen readers). */
export function ContactFormClient(p: Props) {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, { status: "idle" });
  const err = (k: string) => state.fields?.[k];

  if (state.status === "ok" && state.message) {
    return <p role="status" className="rounded-card bg-light p-6 font-medium text-navy">{state.message}</p>;
  }

  const input = (name: string, placeholder: string, type = "text", required = false, autoComplete?: string) => (
    <div>
      <label htmlFor={`cf-${name}`} className="sr-only">{placeholder}</label>
      <input id={`cf-${name}`} name={name} type={type} placeholder={placeholder} required={required} autoComplete={autoComplete}
        aria-invalid={!!err(name)} aria-describedby={err(name) ? `cf-${name}-err` : undefined} className={field} />
      {err(name) && <p id={`cf-${name}-err`} className="mt-1.5 text-sm text-red-600">{err(name)}</p>}
    </div>
  );

  return (
    <form action={action} noValidate className="space-y-4">
      {/* Spam trap: hidden from people, robots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("name", p.namePlaceholder, "text", true, "name")}
        {input("email", p.emailPlaceholder, "email", true, "email")}
        {input("phone", p.phonePlaceholder, "tel", false, "tel")}
        {input("company", p.companyPlaceholder, "text", false, "organization")}
      </div>
      <div>
        <label htmlFor="cf-message" className="sr-only">{p.messagePlaceholder}</label>
        <textarea id="cf-message" name="message" rows={6} required placeholder={p.messagePlaceholder}
          aria-invalid={!!err("message")} className={`${field} resize-y`} />
        {err("message") && <p className="mt-1.5 text-sm text-red-600">{err("message")}</p>}
      </div>
      {p.consentText && (
        <div>
          <input type="hidden" name="consentShown" value="1" />
          <label className="flex items-start gap-3 text-sm text-grey">
            <input type="checkbox" name="consent" required className="mt-0.5 size-4 shrink-0 accent-cta" aria-invalid={!!err("consent")} />
            <span>{p.consentText}</span>
          </label>
          {err("consent") && <p className="mt-1.5 text-sm text-red-600">{err("consent")}</p>}
        </div>
      )}
      {state.status === "error" && state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button type="submit" disabled={pending}
        className="inline-flex items-center gap-2 rounded-full bg-cta px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-cta-hover disabled:opacity-60">
        {p.buttonText}<Send aria-hidden className="size-4" />
      </button>
    </form>
  );
}
