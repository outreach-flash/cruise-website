import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { products } from "@/db/schema";
import { addPartnerProduct, createTestDb, seedContent, type TestDb } from "@/test/db";

const t = vi.hoisted(() => ({ db: null as unknown as TestDb, role: "owner" as "owner" | "editor", tags: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, updateTag: (tag: string) => t.tags.push(tag) }));
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/data/media", () => ({ getMediaLibrary: async () => [] }));
vi.mock("@/lib/auth/dal", async () => {
  const { defineAbilityFor } = await import("@/lib/auth/ability");
  return {
    requireAbility: async () => {
      const user = { id: "u1", name: "Tester", email: "t@example.com", role: t.role };
      return { user, ability: defineAbilityFor(user) };
    },
  };
});

import { deleteProduct, moveProduct, setProductEnabled, setProductFeatured } from "./actions";
import { getCatalogEntry, getProductAnyState } from "@/lib/data/experiences";

const EXP = "golden-hour-cruise";
const PARTNER = `${EXP}-partner`;
const row = async (slug: string) => {
  const [r] = await t.db.select().from(products).where(eq(products.slug, slug));
  if (!r) throw new Error(`no product row ${slug}`);
  return r;
};
const order = async () => (await getCatalogEntry(EXP))!.products.map((p) => p.slug);

beforeEach(async () => {
  t.db = createTestDb().db;
  t.role = "owner";
  t.tags = [];
  await seedContent(t.db);
  await addPartnerProduct(t.db, EXP);
});

describe("hide, feature, delete: what the guest sees afterwards", () => {
  it("featuring a partner product moves it to the top and refreshes the cache", async () => {
    expect(await setProductFeatured(EXP, PARTNER, true)).toMatchObject({ ok: true });
    expect((await order())[0]).toBe(PARTNER);
    expect(t.tags).toContain("experiences");
  });

  it("un-featuring puts the client's own product back on top", async () => {
    await setProductFeatured(EXP, PARTNER, true);
    await setProductFeatured(EXP, PARTNER, false);
    expect((await order())[0]).toBe(EXP);
  });

  it("hiding removes it from guests but keeps the row; showing it again restores it", async () => {
    expect(await setProductEnabled(EXP, PARTNER, false)).toMatchObject({ ok: true });
    expect(await order()).toEqual([EXP]);
    expect((await row(PARTNER)).deletedAt).toBeNull();
    expect(await setProductEnabled(EXP, PARTNER, true)).toMatchObject({ ok: true });
    expect(await order()).toHaveLength(2);
  });

  it("refuses to switch an unfinished product live, and says what is missing", async () => {
    await t.db.update(products).set({ enabled: false, meetingPoint: { name: "", address: "", instructions: "" } }).where(eq(products.slug, PARTNER));
    expect(await setProductEnabled(EXP, PARTNER, true)).toMatchObject({ ok: false, message: expect.stringMatching(/before switching this product live/i) });
    expect((await row(PARTNER)).enabled).toBe(false);
  });

  it("delete is soft: the row stays, guests no longer see it, and admin lookups still resolve it", async () => {
    expect(await deleteProduct(EXP, PARTNER)).toEqual({ ok: true });
    expect((await row(PARTNER)).deletedAt).not.toBeNull();
    expect(await order()).toEqual([EXP]);
    expect((await getProductAnyState(PARTNER))?.deletedAt).not.toBeNull();
  });

  it("a deleted product reads as not found for further edits", async () => {
    await deleteProduct(EXP, PARTNER);
    expect(await deleteProduct(EXP, PARTNER)).toEqual({ ok: false, message: "Product not found." });
    expect(await setProductFeatured(EXP, PARTNER, true)).toMatchObject({ ok: false });
  });
});

describe("a product can only be changed through its own experience", () => {
  it("rejects a slug that belongs to a different experience", async () => {
    expect(await deleteProduct("casino-night", PARTNER)).toEqual({ ok: false, message: "Product not found." });
    expect((await row(PARTNER)).deletedAt).toBeNull();
    expect(await setProductEnabled("casino-night", PARTNER, false)).toMatchObject({ ok: false });
    expect((await row(PARTNER)).enabled).toBe(true);
  });
});

describe("reordering", () => {
  it("moves a product up and down within its experience", async () => {
    await addPartnerProduct(t.db, EXP, { slug: "third", sortOrder: 20 });
    expect(await order()).toEqual([EXP, PARTNER, "third"]);
    await moveProduct(EXP, "third", "up");
    expect(await order()).toEqual([EXP, "third", PARTNER]);
    await moveProduct(EXP, "third", "down");
    expect(await order()).toEqual([EXP, PARTNER, "third"]);
  });

  it("rejects an unknown product or a bad direction, and is a no-op at the end of the list", async () => {
    expect(await moveProduct(EXP, "nope", "up")).toEqual({ ok: false, message: "Product not found." });
    expect(await moveProduct(EXP, PARTNER, "sideways" as "up")).toEqual({ ok: false, message: "Bad direction." });
    expect(await moveProduct(EXP, PARTNER, "down")).toEqual({ ok: true });
    expect(await order()).toEqual([EXP, PARTNER]);
  });
});

describe("editor role", () => {
  it("cannot change featured (not an editor field): the real rule set drops it, nothing is written", async () => {
    t.role = "editor";
    // requireAbility(manage) denies in production by 404; here the stub always returns the real ability, so the
    // write path's pickPermitted is what protects the row.
    await setProductFeatured(EXP, PARTNER, true).catch(() => {});
    expect((await row(PARTNER)).featured).toBe(false);
  });
});
