import { describe, expect, it } from "vitest";
import { experienceWarnings, nextBookable, percentChange, waiting } from "./dashboard";

const base = { enabled: true, placeholder: false, bookingOpensOn: null, bookingClosesOn: null, blockedDates: [] as string[] };

describe("experienceWarnings", () => {
  it("is quiet for a healthy experience", () => expect(experienceWarnings(base, "2026-06-01")).toEqual([]));
  it("flags a switched-off experience without also flagging dates", () =>
    expect(experienceWarnings({ ...base, enabled: false }, "2026-06-01")).toEqual(["Switched off, hidden from the public site"]));
  it("flags when the booking window has closed", () =>
    expect(experienceWarnings({ ...base, bookingClosesOn: "2026-05-31" }, "2026-06-01")).toEqual(["No bookable dates in the next 30 days"]));
  it("flags when the window opens beyond the horizon", () =>
    expect(experienceWarnings({ ...base, bookingOpensOn: "2026-09-01" }, "2026-06-01")).toHaveLength(1));
  it("flags placeholder content", () => expect(experienceWarnings({ ...base, placeholder: true }, "2026-06-01")).toEqual(["Still showing placeholder content"]));
});

describe("waiting", () => {
  const now = Date.parse("2026-06-10T12:00:00Z");
  it("formats minutes, hours and days", () => {
    expect(waiting("2026-06-10T11:55:00Z", now)).toEqual({ label: "5m", stale: false });
    expect(waiting("2026-06-10T09:00:00Z", now)).toEqual({ label: "3h", stale: false });
    expect(waiting("2026-06-08T12:00:00Z", now)).toEqual({ label: "2d", stale: true });
  });
});

describe("percentChange", () => {
  it("rounds and handles a zero base", () => {
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(3, 0)).toBeNull();
  });
});

describe("nextBookable", () => {
  const blocked = { ...base, blockedDates: ["2026-12-12", "2026-12-13"] };
  it("skips blocked days", () => expect(nextBookable(blocked, "2026-12-12")).toBe("2026-12-14"));
  it("returns null when nothing opens in the horizon", () =>
    expect(nextBookable({ ...base, bookingClosesOn: "2026-12-01" }, "2026-12-12")).toBeNull());
});
