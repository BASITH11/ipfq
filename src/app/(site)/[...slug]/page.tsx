import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/content";
import { PageSections } from "@/components/site/PageSections";

// Each page is built on its first visit, then kept until the admin publishes a change
// (on-demand revalidation). Not pre-building the list of pages keeps memory use low
// and lets the site be built without a database connection.
export const revalidate = false;

type Params = { slug: string[] };
const toSlug = (parts: string[]) => parts.map((p) => decodeURIComponent(p)).join("/");

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const slug = toSlug((await params).slug);
  const page = await getPage(slug);
  if (!page) return {};
  return {
    title: page.title,
    description: page.metaDescription || undefined,
    alternates: { canonical: `/${slug}/` },
  };
}

export default async function InnerPage({ params }: { params: Promise<Params> }) {
  const slug = toSlug((await params).slug);
  if (!slug) notFound();
  const page = await getPage(slug);
  if (!page) notFound();
  return <PageSections page={page} />;
}
