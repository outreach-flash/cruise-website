"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { BOOKING_STATUSES, bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import type { ActionState } from "../ActionForm";

/** `reference` is bound on the server by the booking page; the status comes from the form. */
export async function setBookingStatus(reference: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAbility("update", "Booking");
  const parsed = z
    .object({ reference: z.string().regex(/^WL-[A-Z0-9]{6}$/), status: z.enum(BOOKING_STATUSES) })
    .safeParse({ reference, status: form.get("status") });
  if (!parsed.success) return { ok: false, message: "Choose a valid status." };

  const result = await (await getDb())
    .update(bookings)
    .set({ status: parsed.data.status, updatedAt: new Date().toISOString() })
    .where(eq(bookings.reference, parsed.data.reference))
    .returning({ id: bookings.id });
  if (result.length !== 1) return { ok: false, message: "Booking not found." };
  refresh();
  return { ok: true, message: "Status saved." };
}
