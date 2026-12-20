import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { bookings, experiences, products } from "@/db/schema";
import { addPartnerProduct, createTestDb, seedContent, type TestDb } from "@/test/db";

const t = vi.hoisted(() => ({ db: null as unknown as TestDb }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, updateTag: () => {} }));
vi.mock("@/db", () => ({ getDb: async () => t.db }));

import { getAdminExperience, getAdminExperiences, getAdminProduct, getAdminProducts, getCatalog, getCatalogEntry, getExperienceAnyState, getProductAnyState } from "./experiences";

const NOW = "2026-02-02T00:00:00.000Z";
const SLUG = "golden-hour-cruise";

beforeEach(async () => {
  t.db = createTestDb().db;
  await seedContent(t.db);
});

describe("migrations", () => {
  it("build the schema the app queries (all four content experiences seed cleanly)", async () => {
    expect((await getCatalog()).map((e) => e.experience.slug)).toEqual(["the-aurelia", "golden-hour-cruise", "skyline-dinner-cruise", "casino-night"]);
  });

  it("enforce the unique booking reference", async () => {
    const row = {
      reference: "WL-AAAAAA", experienceSlug: SLUG, productSlug: SLUG, date: "2026-03-01", time: "18:00", extras: [], guests: 2,
      contactName: "A", contactMethod: "email", contactValue: "a@b.co", priceSummary: {} as never, createdAt: NOW, updatedAt: NOW,
    };
    await t.db.insert(bookings).values(row);
    // Drizzle wraps the driver error; the UNIQUE text sits on `cause`, which is where submitBooking's retry looks.
    const err = await t.db.insert(bookings).values(row).then(() => null, (e: Error) => e);
    expect(String((err?.cause as Error | undefined)?.message)).toMatch(/UNIQUE constraint failed/i);
  });
});

describe("guest catalog", () => {
  it("lists a partner product after the client's own, and keeps both under one experience", async () => {
    await addPartnerProduct(t.db, SLUG);
    const entry = await getCatalogEntry(SLUG);
    expect(entry?.products.map((p) => p.slug)).toEqual([SLUG, `${SLUG}-partner`]);
    expect(entry?.href).toBe(`/experiences/${SLUG}`); // 2+ products: the catalog page
  });

  it("goes straight to the product when an experience has just one", async () => {
    expect((await getCatalogEntry(SLUG))?.href).toBe(`/experiences/${SLUG}/${SLUG}`);
  });

  it("puts a featured partner product ahead of the client's own", async () => {
    await addPartnerProduct(t.db, SLUG, { featured: true });
    expect((await getCatalogEntry(SLUG))?.products[0].slug).toBe(`${SLUG}-partner`);
  });

  it("never sends admin-only company or own flags to guests", async () => {
    await addPartnerProduct(t.db, SLUG);
    for (const p of (await getCatalogEntry(SLUG))!.products) {
      expect(p).not.toHaveProperty("company");
      expect(p).not.toHaveProperty("own");
    }
  });

  it("hides a soft-deleted product", async () => {
    await addPartnerProduct(t.db, SLUG);
    await t.db.update(products).set({ deletedAt: NOW }).where(eq(products.slug, `${SLUG}-partner`));
    expect((await getCatalogEntry(SLUG))?.products.map((p) => p.slug)).toEqual([SLUG]);
  });

  it("hides a product the admin switched off, without deleting it", async () => {
    await addPartnerProduct(t.db, SLUG);
    await t.db.update(products).set({ enabled: false }).where(eq(products.slug, `${SLUG}-partner`));
    expect((await getCatalogEntry(SLUG))?.products.map((p) => p.slug)).toEqual([SLUG]);
    expect(await getAdminProduct(`${SLUG}-partner`)).not.toBeNull(); // still there for the admin
  });

  it("drops an experience with no visible products", async () => {
    await t.db.update(products).set({ enabled: false }).where(eq(products.experienceSlug, SLUG));
    expect(await getCatalogEntry(SLUG)).toBeNull();
    expect((await getCatalog()).some((e) => e.experience.slug === SLUG)).toBe(false);
  });

  it("drops a soft-deleted experience even if its products were left alive", async () => {
    await t.db.update(experiences).set({ deletedAt: NOW }).where(eq(experiences.slug, SLUG));
    expect(await getCatalogEntry(SLUG)).toBeNull();
  });

  it("orders experiences by the admin's sort order", async () => {
    await t.db.update(experiences).set({ sortOrder: 99 }).where(eq(experiences.slug, "the-aurelia"));
    expect((await getCatalog()).at(-1)?.experience.slug).toBe("the-aurelia");
  });
});

describe("admin reads", () => {
  it("counts only live products per experience", async () => {
    await addPartnerProduct(t.db, SLUG);
    await addPartnerProduct(t.db, SLUG, { slug: "gone", deletedAt: NOW });
    expect((await getAdminExperiences()).find((e) => e.slug === SLUG)?.productCount).toBe(2);
  });

  it("does not return deleted experiences or products", async () => {
    await addPartnerProduct(t.db, SLUG, { deletedAt: NOW });
    expect(await getAdminProducts(SLUG)).toHaveLength(1);
    await t.db.update(experiences).set({ deletedAt: NOW }).where(eq(experiences.slug, "casino-night"));
    expect(await getAdminExperience("casino-night")).toBeNull();
    expect((await getAdminExperiences()).map((e) => e.slug)).not.toContain("casino-night");
  });

  it("still returns a switched-off product so staff can turn it back on", async () => {
    await t.db.update(products).set({ enabled: false }).where(eq(products.slug, SLUG));
    expect((await getAdminProduct(SLUG))?.enabled).toBe(false);
  });
});

describe("deleted rows still resolve for existing bookings", () => {
  it("returns a soft-deleted product and experience by slug, so booking pages keep their names", async () => {
    await t.db.update(products).set({ deletedAt: NOW }).where(eq(products.slug, SLUG));
    await t.db.update(experiences).set({ deletedAt: NOW }).where(eq(experiences.slug, SLUG));
    expect((await getProductAnyState(SLUG))?.deletedAt).toBe(NOW);
    expect((await getExperienceAnyState(SLUG))?.deletedAt).toBe(NOW);
    expect(await getProductAnyState("nope")).toBeNull();
    expect(await getExperienceAnyState("nope")).toBeNull();
  });
});
