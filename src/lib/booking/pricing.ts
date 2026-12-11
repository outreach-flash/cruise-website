import type { Experience } from "@/content/types";
import { formatMoney, pluralGuests } from "./format";

export interface BookingSelection {
  date: string;
  time: string;
  durationId: string;
  packageId: string;
  extras: string[];
  guests: number;
}

export interface PriceLine {
  label: string;
  detail?: string;
  /** null = included / on request */
  amount: number | null;
}

export type PriceSummary =
  | { kind: "priced"; lines: PriceLine[]; total: number; currency: Experience["price"]["currency"] }
  | { kind: "quote"; lines: PriceLine[] };

/**
 * Indicative pricing shown in the live summary.
 * Phase 1: the server recomputes this from CMS data before creating any order —
 * the client figure is never trusted.
 */
export function priceBooking(experience: Experience, selection: BookingSelection): PriceSummary {
  const { options, price } = experience;
  const guests = Math.max(0, selection.guests);
  const lines: PriceLine[] = [];

  if (price.unit === "quote" || price.from === null) {
    // Per-charter, quote-only: party size never changes the unit (PRD §7 check 3).
    const duration = options.durations?.find((d) => d.id === selection.durationId);
    lines.push({
      label: "Private charter",
      detail: [duration?.label, guests ? `up to ${pluralGuests(guests)}` : null].filter(Boolean).join(" · ") || "per charter",
      amount: null,
    });
    for (const id of selection.extras) {
      const extra = options.extras?.find((e) => e.id === id);
      if (extra) lines.push({ label: extra.label, detail: "added to quote", amount: null });
    }
    return { kind: "quote", lines };
  }

  const multiplierFor = (unit: "per_guest" | "per_booking" | undefined) => (unit === "per_booking" ? 1 : guests);

  lines.push({
    label: price.unit === "per_guest" ? `${pluralGuests(guests)} × ${formatMoney(price.from, price.currency)}` : "Charter",
    amount: price.unit === "per_guest" ? price.from * guests : price.from,
  });

  const pkg = options.package?.choices.find((c) => c.id === selection.packageId);
  if (pkg && pkg.price) {
    lines.push({
      label: pkg.label,
      detail: pkg.unit === "per_booking" ? "per booking" : `${guests} × ${formatMoney(pkg.price, price.currency)}`,
      amount: pkg.price * multiplierFor(pkg.unit),
    });
  }

  for (const id of selection.extras) {
    const extra = options.extras?.find((e) => e.id === id);
    if (!extra) continue;
    lines.push({
      label: extra.label,
      detail: extra.unit === "per_booking" ? "per booking" : `${guests} × ${formatMoney(extra.price ?? 0, price.currency)}`,
      amount: (extra.price ?? 0) * multiplierFor(extra.unit),
    });
  }

  const total = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  return { kind: "priced", lines, total, currency: price.currency };
}

/** One-line summary used by the compact mobile bar and the home planner. */
export function summarizePrice(experience: Experience, selection: BookingSelection): string {
  const summary = priceBooking(experience, selection);
  if (summary.kind === "quote") return "Quote requested";
  return formatMoney(summary.total, summary.currency);
}
