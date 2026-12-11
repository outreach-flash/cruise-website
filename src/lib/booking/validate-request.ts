import type { ExperienceRecord } from "../../content/types";
import { dateAvailability } from "./availability";
import { priceBooking, type PriceSummary } from "./pricing";
import { bookingRequestSchema, type BookingRequest } from "./schema";

export type ValidationResult =
  | { ok: true; data: BookingRequest; summary: PriceSummary }
  | { ok: false; errors: Record<string, string> };

export const FORM_ERROR = "We couldn't send your request. Please try again.";

/** ISO date "today" in the departure city's time zone. */
export function madridToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
}

/** Server-side gate for a booking request: nothing from the client (price, slug, reference) is trusted. */
export function validateBookingRequest(exp: ExperienceRecord | null, input: unknown, today: string): ValidationResult {
  if (!exp || !exp.enabled) return { ok: false, errors: { form: "This experience isn't available for booking." } };

  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const { path, message } of parsed.error.issues) {
      const key = String((path[0] === "contact" ? path[1] : path[0]) ?? "form");
      errors[key] ??= message;
    }
    return { ok: false, errors };
  }
  const { website, ...data } = parsed.data;
  if (website) return { ok: false, errors: { form: FORM_ERROR } };

  const errors: Record<string, string> = {};
  const { options } = exp;
  if (dateAvailability(exp, data.date, today) !== "ok") errors.date = "That date isn't available. Please choose another.";
  if (!options.times.includes(data.time)) errors.time = "Please choose one of the listed times.";
  if (data.guests < options.guests.min || data.guests > options.guests.max)
    errors.guests = `Guests must be between ${options.guests.min} and ${options.guests.max}.`;
  if (options.durations ? !options.durations.some((d) => d.id === data.durationId) : data.durationId)
    errors.durationId = "Please choose a charter duration.";
  if (options.package ? !options.package.choices.some((c) => c.id === data.packageId) : data.packageId)
    errors.packageId = "Please choose a valid option.";
  if (data.extras.some((id) => !options.extras?.some((e) => e.id === id)) || new Set(data.extras).size !== data.extras.length)
    errors.extras = "One of the selected extras isn't available.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const { date, time, durationId, packageId, extras, guests } = data;
  return { ok: true, data, summary: priceBooking(exp, { date, time, durationId, packageId, extras, guests }) };
}
