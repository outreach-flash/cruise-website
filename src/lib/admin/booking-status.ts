import type { BOOKING_STATUSES } from "@/db/schema";

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

const OWN: readonly BookingStatus[] = ["new", "contacted", "confirmed", "cancelled"];
const PARTNER: readonly BookingStatus[] = ["new", "forwarded", "cancelled"];

/** Own products are handled by us; partner bookings are forwarded to the partner. */
export const statusesFor = (own: boolean): readonly BookingStatus[] => (own ? OWN : PARTNER);

/** Bookings made during the deploy window have an empty product slug; the client's own product shares its experience's slug. */
export const productKey = (b: { productSlug: string; experienceSlug: string }) => b.productSlug || b.experienceSlug;

/** What a status select offers: the allowed statuses, plus the current one if it falls outside them, so it never silently changes. */
export const statusOptions = (current: BookingStatus, own: boolean): readonly BookingStatus[] => {
  const allowed = statusesFor(own);
  return allowed.includes(current) ? allowed : [...allowed, current];
};
