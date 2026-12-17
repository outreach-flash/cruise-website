import { describe, expect, it } from "vitest";
import { experiences } from "../../content/experiences";
import type { ProductRecord } from "../../content/types";
import { priceBooking } from "./pricing";
import { validateBookingRequest } from "./validate-request";

const today = "2027-01-10";
const exp: ProductRecord = {
  ...experiences.find((e) => e.slug === "golden-hour-cruise")!,
  experienceSlug: "golden-hour-cruise",
  company: "",
  own: true,
  featured: false,
  deletedAt: null,
  enabled: true,
  sortOrder: 0,
  bookingOpensOn: null,
  bookingClosesOn: null,
  blockedDates: ["2027-02-01"], priceRules: [],
  updatedAt: "2027-01-01",
};
const base = {
  date: "2027-01-20",
  time: exp.options.times[0],
  durationId: "",
  packageId: "",
  extras: ["cava-bottle"],
  guests: 2,
  contact: { name: "Alex Doe", method: "email", value: "alex@example.com" },
};
const run = (over: object = {}, e: ProductRecord | null = exp) => validateBookingRequest(e, { ...base, ...over }, today);

describe("validateBookingRequest", () => {
  it("rejects missing experience", () => expect(run({}, null)).toMatchObject({ ok: false, errors: { form: expect.any(String) } }));
  it("rejects disabled experience", () => expect(run({}, { ...exp, enabled: false })).toMatchObject({ ok: false, errors: { form: expect.any(String) } }));
  it("rejects blocked date", () => expect(run({ date: "2027-02-01" })).toMatchObject({ ok: false, errors: { date: expect.any(String) } }));
  it("rejects past date", () => expect(run({ date: "2027-01-01" })).toMatchObject({ ok: false, errors: { date: expect.any(String) } }));
  it("rejects guests above max", () => expect(run({ guests: exp.options.guests.max + 1 })).toMatchObject({ ok: false, errors: { guests: expect.any(String) } }));
  it("rejects unknown package", () => expect(run({ packageId: "nope" })).toMatchObject({ ok: false, errors: { packageId: expect.any(String) } }));
  it("rejects unknown extra", () => expect(run({ extras: ["nope"] })).toMatchObject({ ok: false, errors: { extras: expect.any(String) } }));
  it("rejects unknown time", () => expect(run({ time: "03:00" })).toMatchObject({ ok: false, errors: { time: expect.any(String) } }));
  it("rejects honeypot", () => expect(run({ website: "http://spam" }).ok).toBe(false));
  it("maps contact errors to field names", () => expect(run({ contact: { ...base.contact, value: "x" } })).toMatchObject({ ok: false, errors: { value: expect.any(String) } }));
  it("accepts valid and prices on the server, ignoring a client total", () => {
    const r = run({ total: 1 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { date, time, durationId, packageId, extras, guests } = r.data;
    expect(r.summary).toEqual(priceBooking(exp, { date, time, durationId, packageId, extras, guests }));
    expect(r.data).not.toHaveProperty("total");
    expect(r.data).not.toHaveProperty("website");
  });
});
