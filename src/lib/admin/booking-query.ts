import { BOOKING_STATUSES } from "../../db/schema";
import { contactMethods } from "../booking/schema";

export const SORTS = ["received", "trip", "guests", "name"] as const;
export type Sort = (typeof SORTS)[number];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
// Round-trip, because Date.parse accepts impossible days like 2026-02-30.
const day = (v: string) => (ISO.test(v) && !Number.isNaN(Date.parse(v)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v) ? v : "");
const int = (v: string) => (/^\d{1,4}$/.test(v) ? Number(v) : undefined);

/** Everything the bookings list can be filtered or sorted by, read from the URL. Bad values fall back to "no filter". */
export function parseBookingQuery(sp: Record<string, string | string[] | undefined>) {
  const status = BOOKING_STATUSES.find((s) => s === one(sp.status));
  const sort = SORTS.find((s) => s === one(sp.sort));
  return {
    status,
    q: one(sp.q).trim().slice(0, 80),
    exp: one(sp.exp).slice(0, 80),
    method: contactMethods.find((m) => m === one(sp.method)),
    tripFrom: day(one(sp.tripFrom)),
    tripTo: day(one(sp.tripTo)),
    recFrom: day(one(sp.recFrom)),
    recTo: day(one(sp.recTo)),
    guestsMin: int(one(sp.gmin)),
    guestsMax: int(one(sp.gmax)),
    sort,
    // "new" is worked oldest first; everything else newest first, unless the user picked a sort.
    dir: one(sp.dir) === "asc" ? ("asc" as const) : one(sp.dir) === "desc" ? ("desc" as const) : undefined,
    page: Math.max(1, Math.floor(Number(one(sp.page))) || 1),
    ref: one(sp.ref),
  };
}
export type BookingQuery = ReturnType<typeof parseBookingQuery>;

/** The effective sort column and direction after defaults. */
export function effectiveSort(q: Pick<BookingQuery, "status" | "sort" | "dir">) {
  const sort: Sort = q.sort ?? "received";
  const dir = q.dir ?? (!q.sort && q.status === "new" ? "asc" : sort === "name" || sort === "trip" ? "asc" : "desc");
  return { sort, dir };
}

/** Number of filters in force, ignoring status, search and sort (those have their own controls). */
export const activeFilterCount = (q: BookingQuery) =>
  [q.exp, q.method, q.tripFrom, q.tripTo, q.recFrom, q.recTo, q.guestsMin, q.guestsMax].filter((v) => v !== undefined && v !== "").length;
