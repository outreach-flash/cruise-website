"use server";

import { eq, max } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { bookingFields } from "@/db/schema";
import { FIELD_TYPES } from "@/lib/booking/custom-fields";
import { requireAbility } from "@/lib/auth/dal";
import type { ActionState } from "../ActionForm";

const lines = (v: string) => [...new Set(v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];

const shared = z.object({
  label: z.string().trim().min(1, "Give the field a name.").max(80),
  filledBy: z.enum(["staff", "customer"]),
  options: z.string().max(2000).default("").transform(lines),
});

const clean = (form: FormData) => ({
  ...Object.fromEntries(form),
  experiences: form.getAll("experiences").filter((v): v is string => typeof v === "string"),
  required: form.has("required"),
  enabled: form.has("enabled"),
});

const slugKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "field";

export async function createBookingField(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAbility("manage", "BookingField");
  const parsed = shared.extend({ type: z.enum(FIELD_TYPES), required: z.boolean(), experiences: z.array(z.string().max(80)).max(50) }).safeParse(clean(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;
  if (d.type === "choice" && d.options.length < 2) return { ok: false, message: "A choice field needs at least two options, one per line." };

  const db = await getDb();
  const taken = new Set((await db.select({ key: bookingFields.key }).from(bookingFields)).map((r) => r.key));
  const base = slugKey(d.label);
  let key = base;
  for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;
  const [{ top }] = await db.select({ top: max(bookingFields.position) }).from(bookingFields);

  await db.insert(bookingFields).values({
    key, label: d.label, type: d.type, options: d.type === "choice" ? d.options : [], filledBy: d.filledBy,
    required: d.required, experiences: d.experiences, position: (top ?? 0) + 1, createdAt: new Date().toISOString(),
  });
  updateTag("booking-fields");
  return { ok: true, message: `Added “${d.label}”.` };
}

/** The key and type stay as created, so answers already saved keep their meaning. */
export async function updateBookingField(id: number, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAbility("manage", "BookingField");
  const parsed = shared.extend({ required: z.boolean(), enabled: z.boolean(), experiences: z.array(z.string().max(80)).max(50) }).safeParse(clean(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;

  const db = await getDb();
  const [row] = await db.select({ type: bookingFields.type }).from(bookingFields).where(eq(bookingFields.id, id)).limit(1);
  if (!row) return { ok: false, message: "That field no longer exists." };
  if (row.type === "choice" && d.options.length < 2) return { ok: false, message: "A choice field needs at least two options, one per line." };

  await db.update(bookingFields)
    .set({ label: d.label, filledBy: d.filledBy, required: d.required, enabled: d.enabled, experiences: d.experiences, ...(row.type === "choice" && { options: d.options }) })
    .where(eq(bookingFields.id, id));
  updateTag("booking-fields");
  return { ok: true, message: "Saved." };
}
