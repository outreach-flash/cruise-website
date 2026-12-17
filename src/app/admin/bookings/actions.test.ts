import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductRecord } from "../../../content/types";

const batch = vi.fn();
let row: Record<string, unknown> | undefined;
let own = true;
const fakeDb = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => (row ? [row] : []) }) }) }),
  update: () => ({ set: (values: unknown) => ({ where: () => ({ op: "update", values }) }) }),
  insert: () => ({ values: (values: unknown) => ({ op: "insert", values }) }),
  batch,
};
const exp = {
  slug: "x",
  price: { from: 100, unit: "per_guest", currency: "INR" },
  options: { guests: { min: 1, max: 9 }, times: ["18:00"], timeLabel: "Time", extras: [{ id: "dj", label: "DJ", price: 50, unit: "per_booking" }] },
  priceRules: [],
} as unknown as ProductRecord;

vi.mock("@/db", () => ({ getDb: async () => fakeDb }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));
const requireAbility = vi.fn(async () => ({ user: { id: "u1", name: "Sam" } }));
vi.mock("@/lib/auth/dal", () => ({ requireAbility: (...a: unknown[]) => requireAbility(...(a as [])) }));
vi.mock("@/lib/data/booking-fields", () => ({ getBookingFields: async () => [] }));
vi.mock("@/lib/data/experiences", () => ({ getProductAnyState: async () => ({ ...exp, own }) }));

import { deleteBooking, setBookingStatus, updateBooking } from "./actions";

const REF = "WL-ABC123";
const form = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

beforeEach(() => {
  batch.mockReset();
  requireAbility.mockClear();
  own = true;
  row = {
    status: "new", productSlug: "x", deletedAt: null,
    id: 7, reference: REF, experienceSlug: "x", date: "2030-06-15", time: "18:00", durationId: null, packageId: null,
    extras: [], guests: 2, notes: null, custom: {},
    priceSummary: { kind: "priced", currency: "INR", total: 200, lines: [] },
  };
});

describe("updateBooking", () => {
  it("re-prices when extras change, and writes the booking and its log together", async () => {
    const result = await updateBooking(REF, undefined, form([["extras", "dj"]]));
    expect(result).toEqual({ ok: true, message: "Saved 2 changes." });
    expect(batch).toHaveBeenCalledOnce();
    const [update, insert] = batch.mock.calls[0][0] as { values: Record<string, unknown> }[];
    expect(update.values).toMatchObject({ extras: ["dj"], priceSummary: { kind: "priced", total: 250 } });
    expect(insert.values).toMatchObject({ bookingId: 7, actorId: "u1", actorName: "Sam" });
    expect(insert.values.changes).toEqual([
      { field: "Extras", from: "—", to: "DJ" },
      { field: "Price", from: expect.stringContaining("200"), to: expect.stringContaining("250") },
    ]);
  });

  it("leaves the saved price alone when only notes change", async () => {
    const result = await updateBooking(REF, undefined, form([["notes", "Window table"]]));
    expect(result?.ok).toBe(true);
    const [update, insert] = batch.mock.calls[0][0] as { values: Record<string, unknown> }[];
    expect(update.values.priceSummary).toBe(row?.priceSummary);
    expect(insert.values.changes).toEqual([{ field: "Notes", from: "—", to: "Window table" }]);
  });

  it("writes nothing when nothing changed", async () => {
    expect(await updateBooking(REF, undefined, form([]))).toEqual({ ok: true, message: "No changes to save." });
    expect(batch).not.toHaveBeenCalled();
  });

  it("refuses an extra the experience does not offer", async () => {
    const result = await updateBooking(REF, undefined, form([["extras", "fireworks"]]));
    expect(result?.ok).toBe(false);
    expect(batch).not.toHaveBeenCalled();
  });

  it("never reads the locked fields from the form", async () => {
    await updateBooking(REF, undefined, form([["notes", "x"], ["guests", "99"], ["date", "2031-01-01"], ["contactName", "Mallory"]]));
    const [update] = batch.mock.calls[0][0] as { values: Record<string, unknown> }[];
    expect(Object.keys(update.values).sort()).toEqual(["custom", "durationId", "extras", "notes", "packageId", "priceSummary", "updatedAt"]);
  });
});

describe("setBookingStatus", () => {
  it("rejects contacted on a partner booking", async () => {
    own = false;
    expect(await setBookingStatus(REF, undefined, form([["status", "contacted"]]))).toEqual({ ok: false, message: "Choose a valid status." });
    expect(batch).not.toHaveBeenCalled();
  });
  it("rejects forwarded on an own booking", async () => {
    expect(await setBookingStatus(REF, undefined, form([["status", "forwarded"]]))).toEqual({ ok: false, message: "Choose a valid status." });
    expect(batch).not.toHaveBeenCalled();
  });
  it("accepts forwarded on a partner booking", async () => {
    own = false;
    expect(await setBookingStatus(REF, undefined, form([["status", "forwarded"]]))).toEqual({ ok: true, message: "Status saved." });
    expect(batch).toHaveBeenCalledOnce();
  });
  it("saving an unchanged out-of-list status is a no-op", async () => {
    own = false;
    row = { ...row, status: "contacted" }; // the product was switched to partner after this booking was made
    expect(await setBookingStatus(REF, undefined, form([["status", "contacted"]]))).toEqual({ ok: true, message: "Status saved." });
    expect(batch).not.toHaveBeenCalled();
  });
  it("treats a deleted booking as not found", async () => {
    row = undefined; // the query filters deleted rows, so none comes back
    expect(await setBookingStatus(REF, undefined, form([["status", "contacted"]]))).toEqual({ ok: false, message: "Booking not found." });
    expect(await updateBooking(REF, undefined, form([["notes", "x"]]))).toEqual({ ok: false, message: "Booking not found." });
  });
});

describe("deleteBooking", () => {
  it("sets deletedAt and logs it, after checking manage on Booking", async () => {
    expect(await deleteBooking(REF)).toEqual({ ok: true, message: "Booking deleted." });
    expect(requireAbility).toHaveBeenCalledWith("manage", "Booking");
    const [update, insert] = batch.mock.calls[0][0] as { values: Record<string, unknown> }[];
    expect(update.values).toMatchObject({ deletedAt: expect.any(String) });
    expect(insert.values.changes).toEqual([{ field: "Deleted", from: null, to: update.values.deletedAt }]);
  });
  it("does not delete when the caller is not an owner", async () => {
    requireAbility.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(deleteBooking(REF)).rejects.toThrow();
    expect(batch).not.toHaveBeenCalled();
  });
});
