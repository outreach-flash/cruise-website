import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { bookingEvents, bookings, products } from "@/db/schema";
import { addPartnerProduct, createTestDb, seedContent, type TestDb } from "@/test/db";

const t = vi.hoisted(() => ({ db: null as unknown as TestDb }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: () => {}, updateTag: () => {}, refresh: () => {} }));
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/auth/dal", () => ({ requireAbility: async () => ({ user: { id: "u1", name: "Tester", role: "owner" } }) }));

import { setBookingStatus } from "./actions";

const EXP = "golden-hour-cruise";
const PARTNER = `${EXP}-partner`;
const NOW = "2026-02-02T00:00:00.000Z";
const form = (status: string) => {
  const f = new FormData();
  f.set("status", status);
  return f;
};

/** Inserts a booking and returns its reference. */
async function book(productSlug: string, extra: Partial<typeof bookings.$inferInsert> = {}, reference = "WL-ABC234") {
  await t.db.insert(bookings).values({
    reference, experienceSlug: EXP, productSlug, date: "2026-03-01", time: "18:00", extras: [], guests: 2,
    contactName: "Alex", contactMethod: "email", contactValue: "a@b.co", priceSummary: {} as never, createdAt: NOW, updatedAt: NOW, ...extra,
  });
  return reference;
}
const statusOf = async (reference: string) => (await t.db.select().from(bookings).where(eq(bookings.reference, reference)))[0]?.status;
const events = () => t.db.select().from(bookingEvents);
const set = (reference: string, status: string) => setBookingStatus(reference, { ok: false, message: "" }, form(status));

beforeEach(async () => {
  t.db = createTestDb().db;
  await seedContent(t.db);
  await addPartnerProduct(t.db, EXP);
});

describe("status choices follow who operates the product", () => {
  it("lets a partner booking be marked forwarded, and logs who did it", async () => {
    const ref = await book(PARTNER);
    expect(await set(ref, "forwarded")).toMatchObject({ ok: true });
    expect(await statusOf(ref)).toBe("forwarded");
    expect(await events()).toEqual([expect.objectContaining({ actorId: "u1", actorName: "Tester", changes: [{ field: "Status", from: "new", to: "forwarded" }] })]);
  });

  it("refuses the client's own statuses on a partner booking", async () => {
    const ref = await book(PARTNER);
    for (const status of ["contacted", "confirmed"]) expect(await set(ref, status)).toMatchObject({ ok: false });
    expect(await statusOf(ref)).toBe("new");
    expect(await events()).toHaveLength(0);
  });

  it("lets the client's own booking be confirmed, and refuses forwarded", async () => {
    const ref = await book(EXP);
    expect(await set(ref, "forwarded")).toMatchObject({ ok: false });
    expect(await set(ref, "contacted")).toMatchObject({ ok: true });
    expect(await set(ref, "confirmed")).toMatchObject({ ok: true });
    expect(await statusOf(ref)).toBe("confirmed");
  });

  it("allows cancelling either kind", async () => {
    const own = await book(EXP, {}, "WL-OWN234");
    const partner = await book(PARTNER, {}, "WL-PRT234");
    expect(await set(own, "cancelled")).toMatchObject({ ok: true });
    expect(await set(partner, "cancelled")).toMatchObject({ ok: true });
  });
});

describe("bookings outlive their product", () => {
  it("keeps partner rules after the partner product is soft-deleted, and the booking stays in the database", async () => {
    const ref = await book(PARTNER);
    await t.db.update(products).set({ deletedAt: NOW }).where(eq(products.slug, PARTNER));
    expect(await set(ref, "confirmed")).toMatchObject({ ok: false });
    expect(await set(ref, "forwarded")).toMatchObject({ ok: true });
    expect(await statusOf(ref)).toBe("forwarded");
  });

  it("keeps working after the whole experience is soft-deleted", async () => {
    const ref = await book(EXP);
    await t.db.update(products).set({ deletedAt: NOW }).where(eq(products.experienceSlug, EXP));
    expect(await set(ref, "confirmed")).toMatchObject({ ok: true });
  });

  it("treats a booking whose product cannot be found as the client's own", async () => {
    const ref = await book("long-gone-product");
    expect(await set(ref, "confirmed")).toMatchObject({ ok: true });
  });

  it("treats an old booking with no product slug as the experience's own product", async () => {
    const ref = await book("");
    expect(await set(ref, "confirmed")).toMatchObject({ ok: true });
  });
});

describe("bad input", () => {
  it("is a no-op, with no log entry, when the status is unchanged", async () => {
    const ref = await book(EXP);
    expect(await set(ref, "new")).toMatchObject({ ok: true });
    expect(await events()).toHaveLength(0);
  });

  it("rejects unknown statuses and malformed references", async () => {
    const ref = await book(EXP);
    expect(await set(ref, "shipped")).toMatchObject({ ok: false });
    expect(await set("not-a-reference", "cancelled")).toMatchObject({ ok: false });
    expect(await statusOf(ref)).toBe("new");
  });

  it("cannot see a deleted booking", async () => {
    const ref = await book(EXP, { deletedAt: NOW });
    expect(await set(ref, "cancelled")).toEqual({ ok: false, message: "Booking not found." });
  });

  it("reports an unknown reference as not found", async () => {
    expect(await set("WL-ZZZZZZ", "cancelled")).toEqual({ ok: false, message: "Booking not found." });
  });
});
