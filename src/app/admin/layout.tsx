import type { ReactNode } from "react";
import type { Metadata } from "next";

// The admin is never shown in search engines.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s – Admin" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-paper text-ink">{children}</div>;
}
