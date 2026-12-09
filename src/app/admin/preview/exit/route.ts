/** Leaves preview: the website shows the published content again. */
import { draftMode } from "next/headers";

async function exit(req: Request) {
  (await draftMode()).disable();
  const back = new URL(req.url).searchParams.get("path") ?? "/";
  const safe = /^\/(?!\/)[\w\-./]*$/.test(back) ? back : "/";
  return new Response(null, { status: 303, headers: { Location: safe } });
}
export const GET = exit;
export const POST = exit;
