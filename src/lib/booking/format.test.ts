import { describe, expect, it } from "vitest";
import { formatDate, formatStamp, localStamp, todayISO } from "./format";

describe("India time helpers", () => {
  const lateUtc = "2026-12-13T19:05:00.000Z"; // 00:35 on 14 Dec in India

  it("rolls 'today' over at India midnight, not UTC or the browser's", () => {
    expect(todayISO(new Date(lateUtc))).toBe("2026-12-14");
  });

  it("groups stored UTC times by India day and hour", () => {
    expect(localStamp(lateUtc)).toBe("2026-12-14T00:35");
  });

  it("shows readable dates and timestamps instead of ISO strings", () => {
    expect(formatStamp(lateUtc)).toMatch(/^14 Dec 2026, 12:35\s?am IST$/i);
    expect(formatDate("2026-12-14")).toBe("Mon, 14 Dec 2026");
    expect(formatStamp("not a date")).toBe("");
  });
});
