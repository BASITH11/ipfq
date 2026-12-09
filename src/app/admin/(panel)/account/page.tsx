import { requireAdminPage } from "@/lib/auth";
import { Notice } from "@/components/admin/ui";
import { PasswordForm } from "./PasswordForm";

export const metadata = { title: "My account" };

export default async function Account({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const s = await requireAdminPage({ allowPasswordChange: true });
  const first = (await searchParams).first || s.mustChangePassword;
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold text-navy">My account</h1>
      <p className="text-sm text-grey">Username: <b className="text-navy">{s.username}</b></p>
      {first && <Notice kind="info">Welcome! Please choose your own password before you start. The temporary password stops working once you do.</Notice>}
      <PasswordForm username={s.username} />
    </div>
  );
}
