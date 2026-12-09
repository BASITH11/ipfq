import { requireAdminPage } from "@/lib/auth";
import { getSmtpConfig } from "@/lib/mail";
import { EmailForm } from "./EmailForm";

export const metadata = { title: "Email settings" };

export default async function EmailSettings() {
  await requireAdminPage();
  const c = await getSmtpConfig();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy">Email settings</h1>
        <p className="text-sm text-grey">So the website can email you each contact form message. Your email provider gives you these details (look for “SMTP settings”). Messages are always saved under “Messages” too.</p>
      </div>
      <EmailForm initial={{ host: c.host, port: c.port, secure: c.secure, user: c.user, from: c.from, to: c.to, hasPassword: !!c.password }} />
    </div>
  );
}
