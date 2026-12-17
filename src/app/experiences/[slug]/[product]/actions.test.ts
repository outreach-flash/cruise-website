import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductRecord } from "@/content/types";
import type { FieldDef } from "@/lib/booking/custom-fields";
import { todayISO } from "@/lib/booking/format";

const values = vi.fn<(row: unknown) => Promise<void>>(async () => {});
const fakeDb = { insert: () => ({ values }) };
let defs: FieldDef[] = [];
const exp = {
  slug: "x-dinner",
  experienceSlug: "x",
  enabled: true,
  bookingMode: "instant",
  bookingOpensOn: null,
  bookingClosesOn: null,
  blockedDates: [],
  priceRules: [],
  price: { from: 100, unit: "per_guest", currency: "INR" },
  options: { guests: { min: 1, max: 9 }, times: ["18:00"], timeLabel: "Time" },
} as unknown as ProductRecord;

let entry: { products: ProductRecord[] } | null = { products: [exp] };
let ip: string | null = null;
const limit = vi.fn(async () => ({ success: true }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(ip ? { "cf-connecting-ip": ip } : {}) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env: { BOOKING_LIMITER: { limit } } }) }));
vi.mock("@/db", () => ({ getDb: async () => fakeDb }));
vi.mock("@/lib/data/experiences", () => ({ getCatalogEntry: async () => entry }));
vi.mock("@/lib/data/booking-fields", () => ({ getBookingFields: async () => defs }));

import { submitBooking } from "./actions";

const TOO_MANY = "Too many requests. Please wait a minute and try again.";

const field = (f: Partial<FieldDef>): FieldDef => ({ key: "diet", label: "Diet", type: "text", options: [], filledBy: "customer", required: true, enabled: true, experiences: [], ...f });
const soon = () => new Date(new Date(`${todayISO()}T00:00:00Z`).getTime() + 10 * 86_400_000).toISOString().slice(0, 10);
const request = (custom?: Record<string, unknown>) => ({
  date: soon(), time: "18:00", durationId: "", packageId: "", extras: [], guests: 2,
  contact: { name: "Alex Doe", method: "email" as const, value: "alex@example.com" },
  ...(custom && { custom }),
});

beforeEach(() => {
  values.mockClear();
  ip = null;
  limit.mockResolvedValue({ success: true });
  defs = [field({})];
  entry = { products: [exp] };
});

describe("submitBooking product resolution", () => {
  it("rejects a product whose experience is no longer visible", async () => {
    entry = null;
    expect(await submitBooking("x", "x-dinner", request({ diet: "veg" }))).toMatchObject({ ok: false });
    expect(values).not.toHaveBeenCalled();
  });

  it("rejects a product slug from another experience", async () => {
    expect(await submitBooking("x", "y-lunch", request({ diet: "veg" }))).toMatchObject({ ok: false });
    expect(values).not.toHaveBeenCalled();
  });

  it("stores experience and product slugs", async () => {
    await submitBooking("x", "x-dinner", request({ diet: "veg" }));
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ experienceSlug: "x", productSlug: "x-dinner" }));
  });
});

describe("submitBooking with custom fields", () => {
  it("rejects a missing required answer and saves nothing", async () => {
    expect(await submitBooking("x", "x-dinner", request({ diet: "" }))).toEqual({ ok: false, errors: { "custom.diet": "This is required." } });
    expect(values).not.toHaveBeenCalled();
  });

  it("saves the cleaned answers with the booking", async () => {
    const result = await submitBooking("x", "x-dinner", request({ diet: " vegetarian " }));
    expect(result).toMatchObject({ ok: true, reference: expect.stringMatching(/^WL-/) });
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ custom: { diet: "vegetarian" } }));
  });

  it("drops answers for fields staff fill in, and for fields that do not exist", async () => {
    defs = [field({ required: false }), field({ key: "internal", filledBy: "staff", required: false })];
    await submitBooking("x", "x-dinner", request({ diet: "none", internal: "VIP", sneaky: "x" }));
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ custom: { diet: "none" } }));
  });
});

describe("submitBooking rate limit", () => {
  it("refuses an IP over the limit before touching the database", async () => {
    ip = "203.0.113.9";
    limit.mockResolvedValue({ success: false });
    expect(await submitBooking("x", "x-dinner", request({ diet: "veg" }))).toEqual({ ok: false, errors: { form: TOO_MANY } });
    expect(limit).toHaveBeenCalledWith({ key: "203.0.113.9" });
    expect(values).not.toHaveBeenCalled();
  });

  it("lets the booking through if the limiter itself fails", async () => {
    ip = "203.0.113.9";
    limit.mockRejectedValue(new Error("down"));
    expect(await submitBooking("x", "x-dinner", request({ diet: "veg" }))).toMatchObject({ ok: true });
  });
});
