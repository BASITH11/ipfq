import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getSession()) redirect("/admin/");
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-white p-8 shadow-[0_20px_50px_-25px_rgba(11,59,82,0.4)]">
        <h1 className="font-display text-2xl font-bold text-navy">IPFQ admin</h1>
        <p className="mt-1 text-sm text-grey">Log in to edit the website.</p>
        <LoginForm />
      </div>
    </div>
  );
}
