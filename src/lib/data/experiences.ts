import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { cacheTag } from "next/cache";
import type { ExperienceRecord, ProductRecord } from "@/content/types";
import { getDb } from "@/db";
import { experiences, products } from "@/db/schema";
import { buildCatalog, type CatalogEntry } from "@/lib/catalog";

export async function getCatalog(): Promise<CatalogEntry[]> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [exps, prods] = await Promise.all([db.select().from(experiences).where(isNull(experiences.deletedAt)),
    db.select().from(products).where(isNull(products.deletedAt)),
  ]);
  return buildCatalog(exps, prods);
}

export async function getCatalogEntry(experienceSlug: string): Promise<CatalogEntry | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [exps, prods] = await Promise.all([
    db.select().from(experiences).where(and(eq(experiences.slug, experienceSlug), isNull(experiences.deletedAt))),
    db.select().from(products).where(and(eq(products.experienceSlug, experienceSlug), isNull(products.deletedAt))),
  ]);
  return buildCatalog(exps, prods)[0] ?? null;
}

export async function getAdminExperiences(): Promise<(ExperienceRecord & { productCount: number })[]> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [exps, prods] = await Promise.all([
    db.select().from(experiences).where(isNull(experiences.deletedAt)).orderBy(asc(experiences.sortOrder)),
    db.select({ experienceSlug: products.experienceSlug }).from(products).where(isNull(products.deletedAt)),
  ]);
  return exps.map((e) => ({ ...e, productCount: prods.filter((p) => p.experienceSlug === e.slug).length }));
}

export async function getAdminExperience(slug: string): Promise<ExperienceRecord | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [row] = await db.select().from(experiences).where(and(eq(experiences.slug, slug), isNull(experiences.deletedAt))).limit(1);
  return row ?? null;
}

export async function getAdminProducts(experienceSlug: string): Promise<ProductRecord[]> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  return db
    .select()
    .from(products)
    .where(and(eq(products.experienceSlug, experienceSlug), isNull(products.deletedAt)))
    .orderBy(asc(products.sortOrder));
}

export async function getAdminProduct(slug: string): Promise<ProductRecord | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [row] = await db.select().from(products).where(and(eq(products.slug, slug), isNull(products.deletedAt))).limit(1);
  return row ?? null;
}

/** Includes deleted rows; for booking pages that must still show names. */
export async function getProductAnyState(slug: string): Promise<ProductRecord | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [row] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  return row ?? null;
}

/** Includes deleted rows; for booking pages that must still show names. */
export async function getExperienceAnyState(slug: string): Promise<ExperienceRecord | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [row] = await db.select().from(experiences).where(eq(experiences.slug, slug)).limit(1);
  return row ?? null;
}
