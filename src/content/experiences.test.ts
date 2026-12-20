import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateProduct } from "@/lib/admin/product-form";
import { experiences } from "./experiences";
import { images } from "./images";

// The seed content is what a fresh database ships with, so a mistake here reaches the live site.
describe("seed content", () => {
  it("has four experiences with unique slugs", () => {
    expect(experiences).toHaveLength(4);
    expect(new Set(experiences.map((e) => e.slug)).size).toBe(experiences.length);
  });

  it("numbers experiences 01..04 in order, for the home page cards", () => {
    expect(experiences.map((e) => e.index)).toEqual(["01", "02", "03", "04"]);
  });

  it.each(experiences.map((e) => [e.slug, e] as const))("%s passes the same check the admin applies when a product goes live", (_slug, e) => {
    // The admin-only fields below are what scripts/seed-experiences.ts writes next to the content.
    const asStored = { ...e, company: "The Waterline", own: true, enabled: true, featured: false, blockedDates: [], priceRules: [], bookingOpensOn: null, bookingClosesOn: null };
    const result = validateProduct(asStored, { draft: false, media: [] });
    expect(result.ok ? {} : result.errors).toEqual({});
  });

  it.each(experiences.map((e) => [e.slug, e] as const))("%s has a usable price, schedule and guest range", (_slug, e) => {
    expect(e.options.times.length).toBeGreaterThan(0);
    expect(e.options.guests.min).toBeGreaterThanOrEqual(1);
    expect(e.options.guests.max).toBeGreaterThanOrEqual(e.options.guests.min);
    if (e.bookingMode === "instant") expect(e.price.from ?? 0).toBeGreaterThan(0);
  });

  it("only uses images that exist on disk", () => {
    const missing = Object.values(images)
      .map((i) => i.src)
      .filter((src) => !existsSync(`public${src}`));
    expect(missing).toEqual([]);
  });

  it("gives every image alt text and real dimensions", () => {
    for (const [name, i] of Object.entries(images)) {
      expect(i.alt.trim(), name).not.toBe("");
      expect(i.width, name).toBeGreaterThan(0);
      expect(i.height, name).toBeGreaterThan(0);
    }
  });
});
