/**
 * The untouched master copy of an image, for the crop tool. Admin only (login required);
 * these files are never available to visitors.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/auth";
import { originalsDir } from "@/lib/images";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("Not logged in", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
  if (!m || !/^[a-z0-9]{8,32}$/.test(m.key) || !/^original\.[a-z]+$/.test(m.originalFile)) return new Response("Not found", { status: 404 });
  const buf = await fs.readFile(path.join(originalsDir(), m.key, m.originalFile)).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": m.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
