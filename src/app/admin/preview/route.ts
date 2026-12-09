/** Opens a page of the website showing the DRAFT content (admin login required). */
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export async function GET(req: Request) {
  if (!(await getSession())) redirect("/admin/login/");
  const path = new URL(req.url).searchParams.get("path") ?? "/";
  // Only addresses on this website.
  const safe = /^\/(?!\/)[\w\-./]*$/.test(path) ? path : "/";
  (await draftMode()).enable();
  redirect(safe);
}
