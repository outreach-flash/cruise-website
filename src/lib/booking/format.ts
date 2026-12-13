import type { Currency, Experience } from "@/content/types";

export function formatMoney(amount: number, currency: Currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

/** "From ₹6,500 / guest", "Price on request" */
export function formatFromPrice(experience: Pick<Experience, "price">): { label: string; value: string; suffix?: string } {
  const { from, unit, currency } = experience.price;
  if (unit === "quote" || from === null) return { label: "Price", value: "On request" };
  return {
    label: "From",
    value: formatMoney(from, currency),
    suffix: unit === "per_guest" ? "/ guest" : "/ charter",
  };
}

/** The business runs on India time: "today", day boundaries and staff timestamps all use it. */
export const TIME_ZONE = "Asia/Kolkata";

/** Today's YYYY-MM-DD in India, so the browser's date picker and the server's checks agree. */
export function todayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** Stored UTC timestamp → India-local "YYYY-MM-DDTHH:mm", for grouping by India day and hour. */
export function localStamp(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Stored UTC timestamp → "13 Dec 2026, 4:05 pm IST". */
export function formatStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const text = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).format(date);
  return `${text} IST`;
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function pluralGuests(count: number): string {
  return `${count} ${count === 1 ? "guest" : "guests"}`;
}
