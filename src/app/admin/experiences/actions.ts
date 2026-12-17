"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { experiences } from "@/db/schema";
import type { ActionState } from "../ActionForm";
import { uniqueSlug } from "@/lib/admin/slug";
import { requireAbility } from "@/lib/auth/dal";

/** New experiences start hidden and blank: the owner fills the copy, then switches them live. */
export async function createExperience(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAbility("manage", "Experience");
  const parsed = z.string().trim().min(1, "Give the experience a title.").max(80).safeParse(form.get("title"));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const db = await getDb();
  // All rows, deleted ones too: the slug is the primary key.
  const rows = await db.select({ slug: experiences.slug, sortOrder: experiences.sortOrder }).from(experiences).orderBy(desc(experiences.sortOrder));
  const slug = uniqueSlug(parsed.data, new Set(rows.map((r) => r.slug)));
  const sortOrder = (rows[0]?.sortOrder ?? -1) + 1;
  try {
    await db.insert(experiences).values({
      slug, title: parsed.data, tripType: "", index: String(rows.length + 1).padStart(2, "0"), shortName: "", time: "", meta: "", description: "",
      chapter: { headline: ["", ""], copy: "", cta: "" }, image: { src: "", alt: "", width: 0, height: 0 },
      enabled: false, sortOrder, deletedAt: null, updatedAt: new Date().toISOString(),
    });
  } catch {
    return { ok: false, message: "Could not create it. Try again." };
  }
  updateTag("experiences");
  redirect(`/admin/experiences/${slug}`);
}
