import "server-only";
import { cache } from "react";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export type Article = typeof schema.articles.$inferSelect;

/** Published articles, newest first. */
export const getPublishedArticles = cache(async (limit = 100): Promise<Article[]> =>
  db.select().from(schema.articles).where(eq(schema.articles.status, "published")).orderBy(desc(schema.articles.publishedAt), desc(schema.articles.id)).limit(limit));

export const getArticle = cache(async (slug: string): Promise<Article | null> => {
  const [a] = await db.select().from(schema.articles).where(and(eq(schema.articles.slug, slug), eq(schema.articles.status, "published"))).limit(1);
  return a ?? null;
});

export const articleDate = (d: Date | null) => d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Qatar" }) : "";
