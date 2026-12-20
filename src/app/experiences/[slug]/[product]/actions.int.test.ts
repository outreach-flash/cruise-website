import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { bookings, products } from "@/db/schema";
import { todayISO } from "@/lib/booking/format";
import { addPartnerProduct, createTestDb, seedContent, type TestDb } from "@/test/db";

const t = vi.hoisted(() => ({ db: null as unknown as TestDb }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, updateTag: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env: {} }) }));
vi.mock("@/db", () => ({ getDb: async () => t.db }));

import { submitBooking } from "./actions";

const EXP = "golden-hour-cruise";
const PARTNER = `${EXP}-partner`;
const soon = () => new Date(new Date(`${todayISO()}T00:00:00Z`).getTime() + 14 * 86_400_000).toISOString().slice(0, 10);

/** A request that the seeded product accepts, built from the product itself so it follows content changes. */
async function validRequest(slug: string) {
  const [p] = await t.db.select().from(products).where(eq(products.slug, slug));
  return {
    date: soon(),
    time: p?.options.times[0] ?? "",
    durationId: p?.options.durations?.[0]?.id ?? "",
    packageId: p?.options.package?.choices[0]?.id ?? "",
    extras: [],
    guests: p?.options.guests.min ?? 1,
    contact: { name: "Alex Doe", method: "email" as const, value: "alex@example.com" },
  };
}
const all = () => t.db.select().from(bookings);

beforeEach(async () => {
  t.db = createTestDb().db;
  await seedContent(t.db);
  await addPartnerProduct(t.db, EXP);
});

describe("submitBooking against a real database", () => {
  it("saves a booking for the client's own product as new, with a server-computed price", async () => {
    const res = await submitBooking(EXP, EXP, await validRequest(EXP));
    expect(res).toMatchObject({ ok: true });
    const [row] = await all();
    expect(row).toMatchObject({ experienceSlug: EXP, productSlug: EXP, status: "new", contactValue: "alex@example.com" });
    expect(row.reference).toMatch(/^WL-[A-Z0-9]{6}$/);
    expect(row.priceSummary).toMatchObject({ kind: expect.stringMatching(/priced|quote/) });
  });

  it("saves a booking for a partner product under that product's slug (not the experience's)", async () => {
    expect(await submitBooking(EXP, PARTNER, await validRequest(PARTNER))).toMatchObject({ ok: true });
    expect((await all())[0]).toMatchObject({ experienceSlug: EXP, productSlug: PARTNER, status: "new" });
  });

  it("ignores any price the browser sends", async () => {
    const forged = { ...(await validRequest(EXP)), price: 1, total: 1, priceSummary: { kind: "priced", total: 1 } };
    expect(await submitBooking(EXP, EXP, forged as never)).toMatchObject({ ok: true });
    const [row] = await all();
    expect(JSON.stringify(row.priceSummary)).not.toMatch(/"total":1[,}]/);
  });

  it("rejects a hidden product and writes nothing", async () => {
    await t.db.update(products).set({ enabled: false }).where(eq(products.slug, PARTNER));
    expect(await submitBooking(EXP, PARTNER, await validRequest(PARTNER))).toMatchObject({ ok: false });
    expect(await all()).toHaveLength(0);
  });

  it("rejects a soft-deleted product and writes nothing", async () => {
    await t.db.update(products).set({ deletedAt: "2026-01-01T00:00:00.000Z" }).where(eq(products.slug, PARTNER));
    expect(await submitBooking(EXP, PARTNER, await validRequest(PARTNER))).toMatchObject({ ok: false });
    expect(await all()).toHaveLength(0);
  });

  it("rejects a product under the wrong experience", async () => {
    expect(await submitBooking("casino-night", PARTNER, await validRequest(PARTNER))).toMatchObject({ ok: false });
    expect(await all()).toHaveLength(0);
  });

  it("rejects a past date and bad contact details", async () => {
    const base = await validRequest(EXP);
    expect(await submitBooking(EXP, EXP, { ...base, date: "2020-01-01" })).toMatchObject({ ok: false });
    expect(await submitBooking(EXP, EXP, { ...base, contact: { ...base.contact, value: "not-an-email" } })).toMatchObject({ ok: false });
    expect(await all()).toHaveLength(0);
  });

  it("gives every booking its own reference", async () => {
    const req = await validRequest(EXP);
    for (let i = 0; i < 25; i++) expect(await submitBooking(EXP, EXP, req)).toMatchObject({ ok: true });
    expect(new Set((await all()).map((b) => b.reference)).size).toBe(25);
  });
});
