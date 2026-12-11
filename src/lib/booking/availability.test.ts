import { describe, expect, it } from "vitest";
import { bookableRange, dateAvailability } from "./availability";

const today = "2027-01-10";
const none = { bookingOpensOn: null, bookingClosesOn: null, blockedDates: [] as string[] };

describe("dateAvailability", () => {
  it("rejects past dates", () => expect(dateAvailability(none, "2027-01-09", today)).toBe("past"));
  it("before window", () =>
    expect(dateAvailability({ ...none, bookingOpensOn: "2027-02-01" }, "2027-01-20", today)).toBe("before_window"));
  it("after window", () =>
    expect(dateAvailability({ ...none, bookingClosesOn: "2027-03-01" }, "2027-03-02", today)).toBe("after_window"));
  it("blocked", () =>
    expect(dateAvailability({ ...none, blockedDates: ["2027-01-15"] }, "2027-01-15", today)).toBe("blocked"));
  it("ok with no window", () => expect(dateAvailability(none, "2027-01-12", today)).toBe("ok"));
});

describe("bookableRange", () => {
  it("min is today when opens is past", () =>
    expect(bookableRange({ ...none, bookingOpensOn: "2027-01-01" }, today)).toEqual({ min: today, max: null }));
  it("min is opens when in future", () =>
    expect(bookableRange({ ...none, bookingOpensOn: "2027-02-01", bookingClosesOn: "2027-03-01" }, today)).toEqual({
      min: "2027-02-01",
      max: "2027-03-01",
    }));
});
