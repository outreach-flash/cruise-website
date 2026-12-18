"use server";

import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { changedKeys } from "@/lib/admin/diff";
import { parseProductForm, validateProduct } from "@/lib/admin/product-form";
import { moveInOrder } from "@/lib/admin/reorder";
import { uniqueSlug } from "@/lib/admin/slug";
import { pickPermitted } from "@/lib/auth/ability";
import { requireAbility } from "@/lib/auth/dal";
import { getAdminExperience, getAdminProduct } from "@/lib/data/experiences";
import { getMediaLibrary } from "@/lib/data/media";
import type { ActionState } from "../../../../ActionForm";
import type { UpdateState } from "../../actions";

const LABELS: Record<string, string> = { tripType: "subtitle", meetingPoint: "meeting point", company: "company" };
const fieldName = (key: string) => LABELS[key.split(".")[0]] ?? key.split(".")[0];

/** The product, only when it isn't deleted and belongs to the experience in the route (hidden products pass). */
async function ownedProduct(experienceSlug: string, slug: string) {
  const record = await getAdminProduct(slug);
  return record && record.experienceSlug === experienceSlug ? record : null;
}

/**
 * The one write path for products. `experienceSlug` and `slug` are bound on the server by the page. Every call
 * re-checks the session and the field rules: keys the user may not update are dropped before merging. A hidden
 * product may be saved half-filled; one that is (or is being switched) live must pass the full check. Only fields
 * whose value changed are written.
 */
async function save(experienceSlug: string, slug: string, input: Record<string, unknown>): Promise<UpdateState> {
  const { user, ability } = await requireAbility("update", "Product");
  const record = await ownedProduct(experienceSlug, slug);
  if (!record) return { ok: false, message: "Product not found." };

  const permitted = pickPermitted(ability, "update", "Product", input);
  const dropped = Object.keys(input).filter((key) => !(key in permitted));
  if (dropped.length) console.warn("[admin] dropped fields the user may not update", { userId: user.id, slug, dropped });

  const merged = { ...record, ...permitted } as typeof record;
  const result = validateProduct(merged, { draft: !merged.enabled, media: await getMediaLibrary() });
  if (!result.ok) {
    const goingLive = permitted.enabled === true && !record.enabled;
    const missing = [...new Set(Object.keys(result.errors).map(fieldName))].join(", ");
    return {
      ok: false,
      errors: result.errors,
      message: goingLive ? `Fill in the ${missing} before switching this product live.` : "Please fix the highlighted fields.",
    };
  }

  const next = result.data as Record<string, unknown>;
  const changed = changedKeys(record, next, Object.keys(permitted));
  if (!changed.length) return { ok: true, message: "No changes to save.", changed };

  const db = await getDb();
  await db
    .update(products)
    .set({ ...(Object.fromEntries(changed.map((key) => [key, next[key]])) as object), updatedAt: new Date().toISOString() })
    .where(eq(products.slug, slug));
  updateTag("experiences");

  const before = record as unknown as Record<string, unknown>;
  return { ok: true, message: "Saved.", changed, previous: Object.fromEntries(changed.map((key) => [key, before[key]])) };
}

export async function updateProduct(experienceSlug: string, slug: string, _prev: UpdateState, form: FormData): Promise<UpdateState> {
  return save(experienceSlug, slug, parseProductForm(form));
}

/**
 * Undo after a save. `previous` comes from the browser, so it takes the same road as a form submission: permission
 * filter, then validation. It overwrites whatever is stored now (last write wins).
 */
export async function restoreProduct(experienceSlug: string, slug: string, previous: Record<string, unknown>): Promise<UpdateState> {
  return save(experienceSlug, slug, previous);
}

/** The Live switch: saves straight away. Owner only, because `enabled` is not an editor field. */
export async function setProductEnabled(experienceSlug: string, slug: string, enabled: boolean): Promise<UpdateState> {
  await requireAbility("manage", "Product");
  return save(experienceSlug, slug, { enabled });
}

export async function setProductFeatured(experienceSlug: string, slug: string, featured: boolean): Promise<UpdateState> {
  await requireAbility("manage", "Product");
  return save(experienceSlug, slug, { featured });
}

export async function deleteProduct(experienceSlug: string, slug: string): Promise<{ ok: boolean; message?: string }> {
  await requireAbility("manage", "Product");
  if (!(await ownedProduct(experienceSlug, slug))) return { ok: false, message: "Product not found." };
  const now = new Date().toISOString();
  const db = await getDb();
  await db.update(products).set({ deletedAt: now, updatedAt: now }).where(eq(products.slug, slug));
  updateTag("experiences");
  return { ok: true };
}

/** One step up or down within its experience; only the rows whose order changed are written. */
export async function moveProduct(experienceSlug: string, slug: string, dir: "up" | "down"): Promise<{ ok: boolean; message?: string }> {
  await requireAbility("manage", "Product");
  if (dir !== "up" && dir !== "down") return { ok: false, message: "Bad direction." };
  if (!(await ownedProduct(experienceSlug, slug))) return { ok: false, message: "Product not found." };
  const db = await getDb();
  const rows = await db
    .select({ slug: products.slug, sortOrder: products.sortOrder })
    .from(products)
    .where(and(eq(products.experienceSlug, experienceSlug), isNull(products.deletedAt)))
    .orderBy(asc(products.sortOrder));
  const changes = moveInOrder(rows, slug, dir);
  if (!changes.length) return { ok: true };
  const [first, ...rest] = changes.map((c) => db.update(products).set({ sortOrder: c.sortOrder }).where(eq(products.slug, c.slug)));
  await db.batch([first, ...rest]);
  updateTag("experiences");
  return { ok: true };
}

const createSchema = z.object({
  title: z.string().trim().min(1, "Give the product a title.").max(80),
  company: z.string().trim().min(1, "Enter the company that runs it.").max(80),
  own: z.enum(["true", "false"]),
});

/** New products start hidden and blank: the owner fills them in, then switches them live. */
export async function createProduct(experienceSlug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAbility("manage", "Product");
  if (!(await getAdminExperience(experienceSlug))) return { ok: false, message: "Experience not found." };
  const parsed = createSchema.safeParse({ title: form.get("title"), company: form.get("company"), own: form.get("own") ?? "false" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const db = await getDb();
  // All products, deleted ones too: the slug is the primary key and is unique across experiences.
  const all = await db.select({ slug: products.slug }).from(products);
  const [last] = await db
    .select({ sortOrder: products.sortOrder })
    .from(products)
    .where(and(eq(products.experienceSlug, experienceSlug), isNull(products.deletedAt)))
    .orderBy(desc(products.sortOrder))
    .limit(1);
  const slug = uniqueSlug(parsed.data.title, new Set(all.map((r) => r.slug)));
  try {
    await db.insert(products).values({
      slug, experienceSlug, title: parsed.data.title, company: parsed.data.company, own: parsed.data.own === "true", featured: false,
      tripType: "", description: "", location: "", duration: "", highlight: "", overview: "",
      bookingMode: "quote", price: { from: null, unit: "quote", currency: "INR" },
      image: { src: "", alt: "", width: 0, height: 0 }, gallery: [], highlights: [], schedule: [], inclusions: [], exclusions: [],
      meetingPoint: { name: "", address: "", instructions: "" }, policies: [],
      options: { timeLabel: "", times: [], guests: { min: 1, max: 10, label: "Guests" } },
      blockedDates: [], priceRules: [], placeholder: false,
      enabled: false, sortOrder: (last?.sortOrder ?? -1) + 1, deletedAt: null, updatedAt: new Date().toISOString(),
    });
  } catch {
    return { ok: false, message: "Could not create it. Try again." };
  }
  updateTag("experiences");
  redirect(`/admin/experiences/${experienceSlug}/products/${slug}`);
}
