"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FileText, Home, Image as ImageIcon, LogOut, Mail, Menu, Newspaper, Settings, UserRound, X, ExternalLink, Send } from "lucide-react";
import { logoutAction } from "@/lib/admin/other-actions";
import { CsrfField } from "./ui";

const NAV = [
  { href: "/admin/", label: "Dashboard", icon: Home, exact: true },
  { href: "/admin/pages/", label: "Pages", icon: FileText },
  { href: "/admin/settings/", label: "Site settings", icon: Settings },
  { href: "/admin/media/", label: "Image library", icon: ImageIcon },
  { href: "/admin/messages/", label: "Messages", icon: Mail, badge: "unread" as const },
  { href: "/admin/news/", label: "News & Articles", icon: Newspaper },
  { href: "/admin/email/", label: "Email settings", icon: Send },
  { href: "/admin/account/", label: "My account", icon: UserRound },
];

export function Sidebar({ username, unread }: { username: string; unread: number }) {
  const path = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const active = (href: string, exact?: boolean) => {
    const p = path.endsWith("/") ? path : path + "/";
    return exact ? p === href : p.startsWith(href) || (href === "/admin/pages/" && p.startsWith("/admin/sections/"));
  };
  const nav = (
    <nav aria-label="Admin" className="flex h-full flex-col">
      <div className="px-5 py-5">
        <p className="font-display text-lg font-bold text-white">IPFQ admin</p>
        <p className="text-xs text-soft">Logged in as {username}</p>
      </div>
      <ul className="flex-1 space-y-0.5 px-3">
        {NAV.map(({ href, label, icon: Icon, exact, badge }) => (
          <li key={href}>
            <Link href={href} onClick={() => setOpen(false)} aria-current={active(href, exact) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active(href, exact) ? "bg-white/10 text-white" : "text-soft hover:bg-white/5 hover:text-white"}`}>
              <Icon aria-hidden className="size-4" />{label}
              {badge && unread > 0 && <span className="ml-auto rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{unread}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className="space-y-1 border-t border-line px-3 py-4">
        <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-soft hover:bg-white/5 hover:text-white">
          <ExternalLink aria-hidden className="size-4" />View website
        </a>
        <form action={logoutAction}>
          <CsrfField />
          <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-soft hover:bg-white/5 hover:text-white">
            <LogOut aria-hidden className="size-4" />Log out
          </button>
        </form>
      </div>
    </nav>
  );
  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 lg:hidden">
        <p className="font-display font-bold text-white">IPFQ admin</p>
        <button type="button" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-lg text-white hover:bg-white/10" aria-label="Open menu"><Menu className="size-5" /></button>
      </div>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 bg-navy lg:block">{nav}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-navy">
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-4 grid size-9 place-items-center rounded-lg text-white hover:bg-white/10" aria-label="Close menu"><X className="size-5" /></button>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
