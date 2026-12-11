import { describe, expect, it } from "vitest";
import { bucketKeys, countByBucket, resolveRange, type BookingEvent } from "./booking-stats";

const ev = (c: string, s = "new", e = "a"): BookingEvent => ({ c, s, e });

describe("resolveRange", () => {
  it("covers 7 and 30 days ending today", () => {
    expect(resolveRange("7d", "2026-12-12")).toEqual({ from: "2026-12-06", to: "2026-12-12", grain: "day" });
    expect(resolveRange("30d", "2026-12-12").from).toBe("2026-11-13");
  });
  it("12m starts on the first of the month 11 months back, grouped by month", () => {
    expect(resolveRange("12m", "2026-12-12")).toEqual({ from: "2026-01-01", to: "2026-12-12", grain: "month" });
    expect(resolveRange("12m", "2026-03-05").from).toBe("2025-04-01");
  });
  it("custom swaps reversed dates and picks the grain by span", () => {
    expect(resolveRange("custom", "2026-12-12", { from: "2026-12-10", to: "2026-12-01" })).toMatchObject({ from: "2026-12-01", to: "2026-12-10", grain: "day" });
    expect(resolveRange("custom", "2026-12-12", { from: "2026-12-10", to: "2026-12-10" }).grain).toBe("hour");
    expect(resolveRange("custom", "2026-12-12", { from: "2026-01-01", to: "2026-12-10" }).grain).toBe("month");
  });
});

describe("countByBucket", () => {
  it("fills empty days with zero and ignores events outside the range", () => {
    const range = resolveRange("7d", "2026-12-12");
    const { keys, counts, total } = countByBucket([ev("2026-12-12T09:00:00Z"), ev("2026-12-12T10:00:00Z"), ev("2026-12-08T00:00:00Z"), ev("2026-11-01T00:00:00Z")], range);
    expect(keys).toHaveLength(7);
    expect(counts).toEqual([0, 0, 1, 0, 0, 0, 2]);
    expect(total).toBe(3);
  });
  it("buckets today by hour and a year by month, crossing a year boundary", () => {
    expect(countByBucket([ev("2026-12-12T09:30:00Z")], resolveRange("today", "2026-12-12")).counts[9]).toBe(1);
    expect(bucketKeys({ from: "2025-11-01", to: "2026-02-03", grain: "month" })).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});
