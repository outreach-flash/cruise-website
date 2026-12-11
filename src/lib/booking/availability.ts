import type { ExperienceRecord } from "@/content/types";

type Window = Pick<ExperienceRecord, "bookingOpensOn" | "bookingClosesOn" | "blockedDates">;

/** All dates are ISO `YYYY-MM-DD` strings, so plain string comparison orders them. */
export function dateAvailability(
  exp: Window,
  date: string,
  today: string,
): "ok" | "past" | "before_window" | "after_window" | "blocked" {
  if (date < today) return "past";
  if (exp.bookingOpensOn && date < exp.bookingOpensOn) return "before_window";
  if (exp.bookingClosesOn && date > exp.bookingClosesOn) return "after_window";
  if (exp.blockedDates.includes(date)) return "blocked";
  return "ok";
}

export function bookableRange(exp: Window, today: string): { min: string; max: string | null } {
  const min = exp.bookingOpensOn && exp.bookingOpensOn > today ? exp.bookingOpensOn : today;
  return { min, max: exp.bookingClosesOn };
}
