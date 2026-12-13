import { describe, expect, it } from "vitest";
import { resolveChapterTimes } from "./voyage-video";

describe("resolveChapterTimes", () => {
  it("returns the configured times clamped into [0, duration]", () => {
    expect(resolveChapterTimes([-2, 8, 16, 99], 4, 30)).toEqual([0, 8, 16, 30]);
  });

  it("returns evenly spaced times when the config length mismatches count", () => {
    expect(resolveChapterTimes([5], 4, 30)).toEqual([0, 10, 20, 30]);
  });

  it("returns a single zero for a single chapter", () => {
    expect(resolveChapterTimes([12], 1, 30)).toEqual([0]);
  });

  it("handles a zero duration without NaN", () => {
    expect(resolveChapterTimes([8, 16, 24, 30], 4, 0)).toEqual([0, 0, 0, 0]);
  });
});
