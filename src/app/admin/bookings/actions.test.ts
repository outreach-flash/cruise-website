import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExperienceRecord } from "../../../content/types";

const batch = vi.fn();
let row: Record<string, unknown>;
const fakeDb = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => [row] }) }) }),
  update: () => ({ set: (values: unknown) => ({ where: () => ({ op: "update", values }) }) }),
  insert: () => ({ values: (values: unknown) => ({ op: "insert", values }) }),
  batch,
};
const exp = {
  slug: "x",
  price: { from: 100, unit: "per_guest", currency: "INR" },
  options: { guests: { min: 1, max: 9 }, times: ["18:00"], timeLabel: "Time", extras: [{ id: "dj", label: "DJ", price: 50, unit: "per_booking" }] },
  priceRules: [],
} as unknown as ExperienceRecord;

vi.mock("@/db", () => ({ getDb: async () => fakeDb }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireAbility: async () => ({ user: { id: "u1", name: "Sam" } }) }));
vi.mock("@/lib/data/booking-fields", () => ({ getBookingFields: async () => [] }));
vi.mock("@/lib/data/experiences", () => ({ getExperience: async () => exp }));

import { updateBooking } from "./actions";

const REF = "WL-ABC123";
const form = (entries: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
};

beforeEach(() => {
  batch.mockReset();
  row = {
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
    expect(update.values.priceSummary).toBe(row.priceSummary);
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
