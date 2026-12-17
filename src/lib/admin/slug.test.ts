import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
  it("lowercases, strips punctuation and caps at 40 chars", () => {
    expect(slugify("  Sunset Dinner! & Co. ")).toBe("sunset-dinner-co");
    expect(slugify("a".repeat(60))).toHaveLength(40);
  });
});

describe("uniqueSlug", () => {
  it("returns the base when free", () => {
    expect(uniqueSlug("Sunset Dinner", new Set())).toBe("sunset-dinner");
  });
  it("adds a counter when taken", () => {
    expect(uniqueSlug("Sunset Dinner", new Set(["sunset-dinner"]))).toBe("sunset-dinner-2");
    expect(uniqueSlug("Sunset Dinner", new Set(["sunset-dinner", "sunset-dinner-2"]))).toBe("sunset-dinner-3");
  });
  it("falls back for titles with no letters", () => {
    expect(uniqueSlug("!!!", new Set())).toBe("item");
  });
});
