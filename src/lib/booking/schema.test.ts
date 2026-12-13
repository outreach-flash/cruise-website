import { describe, expect, it } from "vitest";
import { bookingRequestSchema, foldUnrenderedErrors, MAX_EXTRAS, reach } from "./schema";

const rendered = ["date", "time", "durationId", "packageId", "name", "value"];

describe("foldUnrenderedErrors", () => {
  it("keeps rendered keys and form untouched", () => {
    expect(foldUnrenderedErrors({ date: "a", form: "b" }, rendered)).toEqual({ date: "a", form: "b" });
  });
  it("folds guests and extras messages into form", () => {
    expect(foldUnrenderedErrors({ guests: "Guests must be 2-8.", extras: "Bad extra." }, rendered)).toEqual({
      form: "Guests must be 2-8. Bad extra.",
    });
  });
  it("appends to an existing form message and keeps rendered keys", () => {
    expect(foldUnrenderedErrors({ date: "d", notes: "Too long.", form: "F." }, rendered)).toEqual({ date: "d", form: "F. Too long." });
  });
});

describe("booking extras limit", () => {
  const base = { date: "2027-01-01", time: "10:00", guests: 2, contact: { name: "Ann", method: "email", value: "a@b.co" } };
  it("allows as many extras as the admin form does", () => {
    const extras = Array.from({ length: MAX_EXTRAS }, (_, i) => `e${i}`);
    expect(bookingRequestSchema.safeParse({ ...base, extras }).success).toBe(true);
    expect(bookingRequestSchema.safeParse({ ...base, extras: [...extras, "x"] }).success).toBe(false);
  });
});

describe("reach (dial code)", () => {
  it("prefixes the India code by default and keeps a number the guest typed with its own +code", () => {
    expect(reach({ method: "phone", value: " 98765 43210 ", dial: "+91" })).toBe("+91 98765 43210");
    expect(reach({ method: "whatsapp", value: "+44 7700 900123", dial: "+91" })).toBe("+44 7700 900123");
    expect(reach({ method: "whatsapp", value: "7700 900123", dial: "+44" })).toBe("+44 7700 900123");
  });

  it("leaves email and empty values alone", () => {
    expect(reach({ method: "email", value: "a@b.co", dial: "+91" })).toBe("a@b.co");
    expect(reach({ method: "phone", value: "", dial: "+91" })).toBe("");
  });
});
