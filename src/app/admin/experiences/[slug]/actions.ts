"use server";

import { and, asc, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { getDb } from "@/db";
import { experiences, products } from "@/db/schema";
import { changedKeys } from "@/lib/admin/diff";
import { parseGroupForm, validateGroup } from "@/lib/admin/group-form";
import { moveInOrder } from "@/lib/admin/reorder";
import { pickPermitted } from "@/lib/auth/ability";
import { requireAbility } from "@/lib/auth/dal";
import { getAdminExperience } from "@/lib/data/experiences";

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

const LABELS: Record<string, string> = {
  title: "title", tripType: "subtitle", shortName: "short name", time: "time", meta: "card meta", description: "description",
  index: "index", chapter: "chapter copy", image: "photo",
};
const fieldName = (key: string) => LABELS[key.split(".")[0]] ?? key;

/**
 * The one write path for groups. `slug` is bound on the server by the page. Every call re-checks the session and the
 * field rules: keys the user may not update are dropped before merging. A hidden group may be saved half-filled; one
 * that is (or is being switched) live must pass the full check. Only fields whose value changed are written.
 */
async function save(slug: string, input: Record<string, unknown>): Promise<UpdateState> {
  const { user, ability } = await requireAbility("update", "Experience");
  const record = await getAdminExperience(slug);
  if (!record) return { ok: false, message: "Experience not found." };

  const permitted = pickPermitted(ability, "update", "Experience", input);
  const dropped = Object.keys(input).filter((key) => !(key in permitted));
  if (dropped.length) console.warn("[admin] dropped fields the user may not update", { userId: user.id, slug, dropped });

  const merged = { ...record, ...permitted } as typeof record;
  const result = validateGroup(merged, { draft: !merged.enabled });
  if (!result.ok) {
    const goingLive = permitted.enabled === true && !record.enabled;
    const missing = [...new Set(Object.keys(result.errors).map(fieldName))].join(", ");
    return {
      ok: false,
      errors: result.errors,
      message: goingLive ? `Fill in the ${missing} before switching this experience live.` : "Please fix the highlighted fields.",
    };
  }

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
  return save(slug, parseGroupForm(form));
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

/** Soft delete: the experience and all its products in one batch, so nothing is left bookable without its parent. */
export async function deleteExperience(slug: string): Promise<{ ok: boolean; message?: string }> {
  await requireAbility("manage", "Experience");
  const record = await getAdminExperience(slug);
  if (!record) return { ok: false, message: "Experience not found." };
  const now = new Date().toISOString();
  const db = await getDb();
  await db.batch([
    db.update(experiences).set({ deletedAt: now, updatedAt: now }).where(eq(experiences.slug, slug)),
    db.update(products).set({ deletedAt: now, updatedAt: now }).where(and(eq(products.experienceSlug, slug), isNull(products.deletedAt))),
  ]);
  updateTag("experiences");
  return { ok: true };
}

/** One step up or down the list; only the rows whose order changed are written. */
export async function moveExperience(slug: string, dir: "up" | "down"): Promise<{ ok: boolean; message?: string }> {
  await requireAbility("manage", "Experience");
  if (dir !== "up" && dir !== "down") return { ok: false, message: "Bad direction." };
  const db = await getDb();
  const rows = await db
    .select({ slug: experiences.slug, sortOrder: experiences.sortOrder })
    .from(experiences)
    .where(isNull(experiences.deletedAt))
    .orderBy(asc(experiences.sortOrder));
  const changes = moveInOrder(rows, slug, dir);
  if (!changes.length) return { ok: true };
  const [first, ...rest] = changes.map((c) => db.update(experiences).set({ sortOrder: c.sortOrder }).where(eq(experiences.slug, c.slug)));
  await db.batch([first, ...rest]);
  updateTag("experiences");
  return { ok: true };
}
