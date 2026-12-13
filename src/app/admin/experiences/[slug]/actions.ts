"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/db";
import { experiences } from "@/db/schema";
import { changedKeys } from "@/lib/admin/diff";
import { parseExperienceForm, validateExperience } from "@/lib/admin/experience-form";
import { pickPermitted } from "@/lib/auth/ability";
import { requireAbility } from "@/lib/auth/dal";
import { getExperience } from "@/lib/data/experiences";

export type UpdateState =
  | {
      ok: boolean;
      errors?: Record<string, string>;
      message?: string;
      /** Top-level fields that really changed. */
      changed?: string[];
      /** Their values before the save, so the page can offer Undo. */
      previous?: Record<string, unknown>;
    }
  | undefined;

/**
 * The one write path. `slug` is bound on the server by the edit page. Every call re-checks the session and the field
 * rules: keys the user may not update are dropped before merging, so an editor's forged price never reaches D1.
 * Only fields whose value changed are written.
 */
async function save(slug: string, input: Record<string, unknown>): Promise<UpdateState> {
  const { user, ability } = await requireAbility("update", "Experience");
  const record = await getExperience(slug, { includeDisabled: true });
  if (!record) return { ok: false, message: "Experience not found." };

  const permitted = pickPermitted(ability, "update", "Experience", input);
  const dropped = Object.keys(input).filter((key) => !(key in permitted));
  if (dropped.length) console.warn("[admin] dropped fields the user may not update", { userId: user.id, slug, dropped });

  const result = validateExperience({ ...record, ...permitted });
  if (!result.ok) return { ok: false, errors: result.errors, message: "Please fix the highlighted fields." };

  const next = result.data as Record<string, unknown>;
  const changed = changedKeys(record, next, Object.keys(permitted));
  if (!changed.length) return { ok: true, message: "No changes to save.", changed };

  const db = await getDb();
  await db
    .update(experiences)
    .set({ ...(Object.fromEntries(changed.map((key) => [key, next[key]])) as object), updatedAt: new Date().toISOString() })
    .where(eq(experiences.slug, slug));
  updateTag("experiences");

  const before = record as unknown as Record<string, unknown>;
  return { ok: true, message: "Saved.", changed, previous: Object.fromEntries(changed.map((key) => [key, before[key]])) };
}

export async function updateExperience(slug: string, _prev: UpdateState, form: FormData): Promise<UpdateState> {
  return save(slug, parseExperienceForm(form));
}

/** The header's Live switch: saves straight away. Owner only, because `enabled` is not an editor field. */
export async function setExperienceEnabled(slug: string, enabled: boolean): Promise<UpdateState> {
  return save(slug, { enabled });
}

/**
 * Undo after a save. `previous` comes from the browser, so it takes the same road as a form submission: permission
 * filter, then validation. It overwrites whatever is stored now (last write wins).
 */
export async function restoreExperience(slug: string, previous: Record<string, unknown>): Promise<UpdateState> {
  return save(slug, previous);
}
