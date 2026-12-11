import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheTag } from "next/cache";
import type { ExperienceRecord } from "@/content/types";
import { getDb } from "@/db";
import { experiences } from "@/db/schema";

type Opts = { includeDisabled?: boolean };

export async function getExperiences({ includeDisabled = false }: Opts = {}): Promise<ExperienceRecord[]> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const rows = await db.select().from(experiences).orderBy(asc(experiences.sortOrder));
  return includeDisabled ? rows : rows.filter((row) => row.enabled);
}

export async function getExperience(slug: string, { includeDisabled = false }: Opts = {}): Promise<ExperienceRecord | null> {
  "use cache";
  cacheTag("experiences");
  const db = await getDb();
  const [row] = await db.select().from(experiences).where(eq(experiences.slug, slug)).limit(1);
  return row && (includeDisabled || row.enabled) ? row : null;
}
