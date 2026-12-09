import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage, getSettings } from "@/lib/content";
import { PageSections } from "@/components/site/PageSections";

// Pages are pre-built and only rebuilt when the admin publishes (on-demand revalidation).
export const revalidate = false;

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("");
  if (!page) return {};
  const { site } = await getSettings();
  return {
    // "ipfqatar – ipfqatar", exactly like the original site.
    title: { absolute: `${page.title} – ${site.name}` },
    description: page.metaDescription || undefined,
    alternates: { canonical: "/" },
  };
}

export default async function HomePage() {
  const page = await getPage("");
  if (!page) notFound();
  return <PageSections page={page} />;
}
