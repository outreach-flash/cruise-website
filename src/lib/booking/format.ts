import type { Currency, Experience } from "@/content/types";

export function formatMoney(amount: number, currency: Currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

/** "From $65 / guest", "Price on request" */
export function formatFromPrice(experience: Pick<Experience, "price">): { label: string; value: string; suffix?: string } {
  const { from, unit, currency } = experience.price;
  if (unit === "quote" || from === null) return { label: "Price", value: "On request" };
  return {
    label: "From",
    value: formatMoney(from, currency),
    suffix: unit === "per_guest" ? "/ guest" : "/ charter",
  };
}

/** Local YYYY-MM-DD for <input type="date" min> */
export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function pluralGuests(count: number): string {
  return `${count} ${count === 1 ? "guest" : "guests"}`;
}
