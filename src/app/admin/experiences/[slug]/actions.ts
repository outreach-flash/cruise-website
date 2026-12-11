"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/db";
import { experiences } from "@/db/schema";
import { parseExperienceForm, validateExperience } from "@/lib/admin/experience-form";
import { pickPermitted } from "@/lib/auth/ability";
import { requireAbility } from "@/lib/auth/dal";
import { getExperience } from "@/lib/data/experiences";

export type UpdateState = { ok: boolean; errors?: Record<string, string>; message?: string } | undefined;

/**
 * `slug` is bound on the server by the edit page. Every call re-checks the session and the field rules:
 * keys the user may not update are dropped before merging, so an editor's forged price never reaches D1.
 */
export async function updateExperience(slug: string, _prev: UpdateState, form: FormData): Promise<UpdateState> {
  const { user, ability } = await requireAbility("update", "Experience");
  const record = await getExperience(slug, { includeDisabled: true });
  if (!record) return { ok: false, message: "Experience not found." };

  const submitted = parseExperienceForm(form);
  const permitted = pickPermitted(ability, "update", "Experience", submitted);
  const dropped = Object.keys(submitted).filter((key) => !(key in permitted));
  if (dropped.length) console.warn("[admin] dropped fields the user may not update", { userId: user.id, slug, dropped });

  const result = validateExperience({ ...record, ...permitted });
  if (!result.ok) return { ok: false, errors: result.errors, message: "Please fix the highlighted fields." };

  const changes = Object.fromEntries(Object.keys(permitted).map((key) => [key, result.data[key as keyof typeof result.data]]));
  const db = await getDb();
  await db
    .update(experiences)
    .set({ ...changes, updatedAt: new Date().toISOString() })
    .where(eq(experiences.slug, slug));
  updateTag("experiences");
  return { ok: true, message: "Saved." };
}
