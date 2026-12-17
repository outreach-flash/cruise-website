import { describe, expect, it } from "vitest";
import type { ExperienceRecord, ProductRecord } from "@/content/types";
import { buildCatalog, findVisibleProduct, orderProducts, specimenCode } from "./catalog";

const exp = (slug: string, o: Partial<ExperienceRecord> = {}) =>
  ({ slug, enabled: true, sortOrder: 0, deletedAt: null, ...o }) as ExperienceRecord;
const prod = (slug: string, experienceSlug: string, o: Partial<ProductRecord> = {}) =>
  ({
    slug,
    experienceSlug,
    enabled: true,
    deletedAt: null,
    featured: false,
    own: false,
    sortOrder: 0,
    price: { from: 100, unit: "per_guest", currency: "INR" },
    ...o,
  }) as ProductRecord;

describe("orderProducts", () => {
  it("sorts featured, then own, then sortOrder", () => {
    const list = [
      prod("c", "e", { sortOrder: 1 }),
      prod("b", "e", { own: true, sortOrder: 5 }),
      prod("a", "e", { featured: true, sortOrder: 9 }),
      prod("d", "e", { sortOrder: 0 }),
    ];
    expect(orderProducts(list).map((p) => p.slug)).toEqual(["a", "b", "d", "c"]);
  });
});

describe("buildCatalog", () => {
  it("drops hidden/deleted experiences and products, and experiences without visible products", () => {
    const catalog = buildCatalog(
      [exp("a"), exp("hidden", { enabled: false }), exp("gone", { deletedAt: "x" }), exp("empty"), exp("b", { sortOrder: -1 })],
      [
        prod("a1", "a"),
        prod("a2", "a", { enabled: false }),
        prod("a3", "a", { deletedAt: "x" }),
        prod("h1", "hidden"),
        prod("g1", "gone"),
        prod("e1", "empty", { enabled: false }),
        prod("b1", "b"),
      ],
    );
    expect(catalog.map((c) => c.experience.slug)).toEqual(["b", "a"]);
    expect(catalog[1].products.map((p) => p.slug)).toEqual(["a1"]);
  });

  it("links straight to the product when there is one, else to the experience", () => {
    const [one, many] = buildCatalog(
      [exp("e1"), exp("e2", { sortOrder: 1 })],
      [prod("p", "e1"), prod("x", "e2"), prod("y", "e2")],
    );
    expect(one.href).toBe("/experiences/e1/p");
    expect(many.href).toBe("/experiences/e2");
  });

  it("fromPrice is the cheapest non-null from, or null when all on request", () => {
    const cheap = { from: 50, unit: "per_guest", currency: "INR" } as const;
    const quote = { from: null, unit: "quote", currency: "INR" } as const;
    const [a, b] = buildCatalog(
      [exp("a"), exp("b", { sortOrder: 1 })],
      [prod("a1", "a"), prod("a2", "a", { price: cheap }), prod("a3", "a", { price: quote }), prod("b1", "b", { price: quote })],
    );
    expect(a.fromPrice).toEqual(cheap);
    expect(b.fromPrice).toBeNull();
  });
});

describe("guest data", () => {
  it("catalog products never expose company or own", () => {
    const catalog = buildCatalog([exp("a")], [prod("a1", "a", { own: true, company: "Acme" }), prod("a2", "a")]);
    const all = catalog.flatMap((e) => e.products);
    expect(all.length).toBeGreaterThan(0);
    for (const p of all) expect("company" in p || "own" in p).toBe(false);
  });
});

describe("findVisibleProduct / specimenCode", () => {
  it("finds visible products only", () => {
    const [entry] = buildCatalog([exp("a")], [prod("a1", "a"), prod("a2", "a", { enabled: false })]);
    expect(findVisibleProduct(entry, "a1")?.slug).toBe("a1");
    expect(findVisibleProduct(entry, "a2")).toBeNull();
    expect(findVisibleProduct(null, "a1")).toBeNull();
  });
  it("returns null for a product of another experience", () => {
    const [entryA] = buildCatalog([exp("a"), exp("b", { sortOrder: 1 })], [prod("a1", "a"), prod("b1", "b")]);
    expect(findVisibleProduct(entryA, "b1")).toBeNull();
  });
  it("formats specimen codes", () => {
    expect(specimenCode(0)).toBe("WL-01");
    expect(specimenCode(9)).toBe("WL-10");
    expect(specimenCode(11)).toBe("WL-12");
  });
});
