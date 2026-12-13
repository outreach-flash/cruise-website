import type { ExperienceRecord } from "../../content/types";
import { dateAvailability } from "../booking/availability";
import { addDays } from "./booking-stats";

type Health = Pick<ExperienceRecord, "enabled" | "placeholder" | "bookingOpensOn" | "bookingClosesOn" | "blockedDates">;

/** Soft warnings (never errors) for one experience; an empty list means nothing to look at. */
export function experienceWarnings(exp: Health, today: string, horizonDays = 30): string[] {
  const out: string[] = [];
  if (!exp.enabled) out.push("Switched off, hidden from the public site");
  else if (!Array.from({ length: horizonDays }, (_, i) => addDays(today, i)).some((d) => dateAvailability(exp, d, today) === "ok"))
    out.push(`No bookable dates in the next ${horizonDays} days`);
  if (exp.placeholder) out.push("Still showing placeholder content");
  return out;
}

const MIN = 60_000;
/** "5m", "3h", "2d": how long a request has been waiting. `stale` once it passes a day. */
export function waiting(createdAt: string, now: number): { label: string; stale: boolean } {
  const mins = Math.max(0, Math.floor((now - Date.parse(createdAt)) / MIN));
  if (mins < 60) return { label: `${mins}m`, stale: false };
  if (mins < 1440) return { label: `${Math.floor(mins / 60)}h`, stale: false };
  return { label: `${Math.floor(mins / 1440)}d`, stale: true };
}

/** Change against the previous period as a rounded percentage; null when there is nothing to compare with. */
export const percentChange = (now: number, before: number) => (before === 0 ? null : Math.round(((now - before) / before) * 100));

/** First bookable day within `horizonDays` of `today` (YYYY-MM-DD), or null. */
export function nextBookable(exp: Health, today: string, horizonDays = 60): string | null {
  for (let i = 0; i < horizonDays; i++) {
    const d = addDays(today, i);
    if (dateAvailability(exp, d, today) === "ok") return d;
  }
  return null;
}
