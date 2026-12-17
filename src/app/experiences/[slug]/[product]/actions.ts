"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { getBookingFields } from "@/lib/data/booking-fields";
import { findVisibleProduct } from "@/lib/catalog";
import { getCatalogEntry } from "@/lib/data/experiences";
import { fieldsFor, validateCustomValues } from "@/lib/booking/custom-fields";
import { createReference } from "@/lib/booking/reference";
import type { BookingRequest } from "@/lib/booking/schema";
import { todayISO } from "@/lib/booking/format";
import { FORM_ERROR, validateBookingRequest } from "@/lib/booking/validate-request";

export type SubmitResult = { ok: true; reference: string } | { ok: false; errors: Record<string, string> };

const isUnique = (e: unknown): boolean =>
  /UNIQUE constraint failed/i.test(String((e as Error)?.message)) || (Boolean((e as Error)?.cause) && isUnique((e as Error).cause));

const TOO_MANY = "Too many requests. Please wait a minute and try again.";

/** Per-IP brake on the public form. Fails open: a limiter outage must not stop real bookings. */
async function withinRateLimit(): Promise<boolean> {
  const ip = (await headers()).get("cf-connecting-ip");
  if (!ip) return true; // only Cloudflare sets this header; `next dev` has none
  const { env } = await getCloudflareContext({ async: true });
  return env.BOOKING_LIMITER.limit({ key: ip }).then((r) => r.success, () => true);
}

/** Public endpoint: slugs and input are untrusted; price and reference are always computed here. */
export async function submitBooking(experienceSlug: string, productSlug: string, input: BookingRequest): Promise<SubmitResult> {
  try {
    if (!(await withinRateLimit())) return { ok: false, errors: { form: TOO_MANY } };
    const exp =
      typeof experienceSlug === "string" && typeof productSlug === "string"
        ? findVisibleProduct(await getCatalogEntry(experienceSlug), productSlug)
        : null;
    const result = validateBookingRequest(exp, input, todayISO());
    if (!result.ok) return result;
    const { data, summary } = result;
    // Definitions come from the database, never from the browser: the guest only supplies answers.
    const defs = fieldsFor(await getBookingFields(), experienceSlug, "customer");
    const custom = validateCustomValues(defs, data.custom ?? {});
    if (Object.keys(custom.errors).length) {
      return { ok: false, errors: Object.fromEntries(Object.entries(custom.errors).map(([k, v]) => [`custom.${k}`, v])) };
    }
    const now = new Date().toISOString();
    const db = await getDb();
    for (let attempt = 0; attempt < 5; attempt++) {
      const reference = createReference();
      try {
        await db.insert(bookings).values({
          reference,
          experienceSlug,
          productSlug: exp!.slug,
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
          custom: custom.values,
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
