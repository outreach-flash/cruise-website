"use server";

import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { getExperience } from "@/lib/data/experiences";
import { createReference } from "@/lib/booking/reference";
import type { BookingRequest } from "@/lib/booking/schema";
import { FORM_ERROR, madridToday, validateBookingRequest } from "@/lib/booking/validate-request";

export type SubmitResult = { ok: true; reference: string } | { ok: false; errors: Record<string, string> };

const isUnique = (e: unknown): boolean =>
  /UNIQUE constraint failed/i.test(String((e as Error)?.message)) || (Boolean((e as Error)?.cause) && isUnique((e as Error).cause));

/** Public endpoint: slug and input are untrusted; price and reference are always computed here. */
export async function submitBooking(slug: string, input: BookingRequest): Promise<SubmitResult> {
  try {
    const exp = typeof slug === "string" ? await getExperience(slug) : null;
    const result = validateBookingRequest(exp, input, madridToday());
    if (!result.ok) return result;
    const { data, summary } = result;
    const now = new Date().toISOString();
    const db = await getDb();
    for (let attempt = 0; attempt < 5; attempt++) {
      const reference = createReference();
      try {
        await db.insert(bookings).values({
          reference,
          experienceSlug: exp!.slug,
          date: data.date,
          time: data.time,
          durationId: data.durationId || null,
          packageId: data.packageId || null,
          extras: data.extras,
          guests: data.guests,
          contactName: data.contact.name,
          contactMethod: data.contact.method,
          contactValue: data.contact.value,
          notes: data.contact.notes || null,
          priceSummary: summary,
          createdAt: now,
          updatedAt: now,
        });
        return { ok: true, reference };
      } catch (e) {
        if (!isUnique(e)) throw e;
      }
    }
    throw new Error("Could not allocate a unique booking reference");
  } catch (e) {
    console.error("submitBooking failed", e);
    return { ok: false, errors: { form: FORM_ERROR } };
  }
}
