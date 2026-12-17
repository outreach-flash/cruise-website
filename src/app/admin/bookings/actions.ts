"use server";

import { and, eq, isNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { BOOKING_STATUSES, bookingEvents, bookings } from "@/db/schema";
import { applyBookingEdit } from "@/lib/admin/booking-edit";
import { productKey, statusesFor } from "@/lib/admin/booking-status";
import { requireAbility } from "@/lib/auth/dal";
import { fieldsFor } from "@/lib/booking/custom-fields";
import { formatMoney } from "@/lib/booking/format";
import { priceBooking, type PriceSummary } from "@/lib/booking/pricing";
import { getBookingFields } from "@/lib/data/booking-fields";
import { getProductAnyState } from "@/lib/data/experiences";
import type { ActionState } from "../ActionForm";

const REFERENCE = /^WL-[A-Z0-9]{6}$/;
const money = (s: PriceSummary) => (s.kind === "priced" ? formatMoney(s.total, s.currency) : "Quote");

/** `reference` is bound on the server by the booking page; the status comes from the form. */
export async function setBookingStatus(reference: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireAbility("update", "Booking");
  const parsed = z.object({ reference: z.string().regex(REFERENCE), status: z.enum(BOOKING_STATUSES) }).safeParse({ reference, status: form.get("status") });
  if (!parsed.success) return { ok: false, message: "Choose a valid status." };

  const db = await getDb();
  const [row] = await db
    .select({ id: bookings.id, status: bookings.status, productSlug: bookings.productSlug, experienceSlug: bookings.experienceSlug })
    .from(bookings)
    .where(and(eq(bookings.reference, parsed.data.reference), isNull(bookings.deletedAt)))
    .limit(1);
  if (!row) return { ok: false, message: "Booking not found." };
  // Unchanged is a no-op even if the status is outside today's list (the own flag can change after a booking is made).
  if (row.status === parsed.data.status) return { ok: true, message: "Status saved." };
  // A product that cannot be found at all is treated as own.
  const product = await getProductAnyState(productKey(row));
  if (!statusesFor(product?.own ?? true).includes(parsed.data.status)) return { ok: false, message: "Choose a valid status." };

  const at = new Date().toISOString();
  await db.batch([
    db.update(bookings).set({ status: parsed.data.status, updatedAt: at }).where(eq(bookings.id, row.id)),
    db.insert(bookingEvents).values({ bookingId: row.id, at, actorId: user.id, actorName: user.name, changes: [{ field: "Status", from: row.status, to: parsed.data.status }] }),
  ]);
  refresh();
  return { ok: true, message: "Status saved." };
}

/**
 * Edits the parts of a booking staff may change (duration, package, extras, notes, staff-filled custom fields).
 * Everything else is never read from the form. The price is worked out again from the experience's current prices and
 * rules whenever the choices change, and the change log records who did it.
 */
export async function updateBooking(reference: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireAbility("update", "Booking");
  if (!REFERENCE.test(reference)) return { ok: false, message: "Booking not found." };

  const db = await getDb();
  const [b] = await db.select().from(bookings).where(and(eq(bookings.reference, reference), isNull(bookings.deletedAt))).limit(1);
  const exp = b && (await getProductAnyState(productKey(b)));
  if (!b || !exp) return { ok: false, message: "Booking not found." };

  const staffFields = fieldsFor(await getBookingFields(), b.experienceSlug, "staff");
  const str = (name: string) => (typeof form.get(name) === "string" ? (form.get(name) as string) : "");
  const result = applyBookingEdit(
    exp,
    { durationId: b.durationId, packageId: b.packageId, extras: b.extras, notes: b.notes, custom: b.custom },
    {
      durationId: str("durationId"),
      packageId: str("packageId"),
      extras: form.getAll("extras").filter((v): v is string => typeof v === "string"),
      notes: str("notes"),
      custom: Object.fromEntries(staffFields.map((f) => [f.key, f.type === "yesno" ? form.has(`custom.${f.key}`) : str(`custom.${f.key}`)])),
    },
    staffFields,
  );
  if (!result.ok) return { ok: false, message: Object.values(result.errors)[0] ?? "Check the highlighted fields." };
  if (!result.changes.length) return { ok: true, message: "No changes to save." };

  const { next, changes } = result;
  const choicesChanged = changes.some((c) => ["Duration", "Extras"].includes(c.field) || c.field === (exp.options.package?.label ?? "Package"));
  let priceSummary = b.priceSummary;
  if (choicesChanged) {
    priceSummary = priceBooking(exp, { date: b.date, time: b.time, durationId: next.durationId ?? "", packageId: next.packageId ?? "", extras: next.extras, guests: b.guests });
    if (money(priceSummary) !== money(b.priceSummary)) changes.push({ field: "Price", from: money(b.priceSummary), to: money(priceSummary) });
  }

  const at = new Date().toISOString();
  await db.batch([
    db.update(bookings).set({ ...next, priceSummary, updatedAt: at }).where(eq(bookings.id, b.id)),
    db.insert(bookingEvents).values({ bookingId: b.id, at, actorId: user.id, actorName: user.name, changes }),
  ]);
  refresh();
  return { ok: true, message: `Saved ${changes.length} ${changes.length === 1 ? "change" : "changes"}.` };
}

/** Owner only. Soft delete: the row stays, hidden from every list and page. */
export async function deleteBooking(reference: string): Promise<ActionState> {
  const { user } = await requireAbility("manage", "Booking");
  if (!REFERENCE.test(reference)) return { ok: false, message: "Booking not found." };

  const db = await getDb();
  const [row] = await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.reference, reference), isNull(bookings.deletedAt))).limit(1);
  if (!row) return { ok: false, message: "Booking not found." };

  const at = new Date().toISOString();
  await db.batch([
    db.update(bookings).set({ deletedAt: at, updatedAt: at }).where(eq(bookings.id, row.id)),
    db.insert(bookingEvents).values({ bookingId: row.id, at, actorId: user.id, actorName: user.name, changes: [{ field: "Deleted", from: null, to: at }] }),
  ]);
  refresh();
  return { ok: true, message: "Booking deleted." };
}
