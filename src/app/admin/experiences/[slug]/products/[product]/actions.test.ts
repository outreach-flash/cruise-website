import { beforeEach, describe, expect, it, vi } from "vitest";
import { images } from "@/content/images";

// A drizzle-shaped stub: the slug list, the last sortOrder, and the insert.
let inserted: Record<string, unknown>[] = [];
let allowed = true;
const chain = (rows: unknown[]) => Object.assign(Promise.resolve(rows), { where: () => chain(rows), orderBy: () => chain(rows), limit: async () => [{ sortOrder: 4 }] });
const db = {
  select: () => ({ from: () => chain([{ slug: "harbour-supper" }]) }),
  insert: () => ({ values: async (v: Record<string, unknown>) => void inserted.push(v) }),
};

vi.mock("@/lib/auth/dal", () => ({
  requireAbility: async () => {
    if (!allowed) throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
    return { user: { id: "o" }, ability: {} };
  },
}));
vi.mock("@/db", () => ({ getDb: async () => db }));
vi.mock("@/lib/data/experiences", () => ({ getAdminExperience: async (slug: string) => (slug === "golden-hour-cruise" ? { slug } : null), getAdminProduct: async () => null }));
vi.mock("next/cache", () => ({ updateTag: () => {} }));
// One uploaded photo exists in the media table.
const UPLOAD = `${"a".repeat(64)}-1600x900.webp`;
vi.mock("@/lib/data/media", () => ({ getMediaLibrary: async () => [{ key: UPLOAD, src: `/media/${UPLOAD}`, width: 1600, height: 900, alt: "" }] }));

import { addProduct } from "./actions";

const complete: [string, string][] = [
  ["company", "Harbour Co"], ["own", "true"], ["price.unit", "per_guest"], ["price.from", "2500"], ["bookingMode", "instant"],
  ["title", "Harbour Supper"], ["tripType", "Dinner cruise"], ["description", "Supper on the water."], ["highlight", "Lights"],
  ["overview", "A long evening."], ["location", "Marina"], ["duration", "2 hours"],
  ["image.key", Object.keys(images)[0]], ["image.alt", "A boat"],
  ["options.timeLabel", "Departure time"], ["options.times", "19:00"], ["options.guests.min", "1"], ["options.guests.max", "10"], ["options.guests.label", "Guests"],
  ["meetingPoint.name", "Gate 4"], ["meetingPoint.address", "Marina Rd"], ["meetingPoint.instructions", "Ask at the desk."],
];
const form = (fields: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of fields) f.append(k, v);
  return f;
};

beforeEach(() => {
  inserted = [];
  allowed = true;
});

describe("addProduct", () => {
  it("adds a complete product hidden, with a unique slug after the last one", async () => {
    const r = await addProduct("golden-hour-cruise", form([...complete, ["intent", "hidden"]]));
    expect(r).toEqual({ ok: true, slug: "harbour-supper-2", title: "Harbour Supper" });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ slug: "harbour-supper-2", experienceSlug: "golden-hour-cruise", enabled: false, featured: false, own: true, sortOrder: 5, company: "Harbour Co" });
    expect((inserted[0].gallery as unknown[]).length).toBe(1);
  });

  it("adds it live when Add & go live was pressed, and never featured", async () => {
    await addProduct("golden-hour-cruise", form([...complete, ["featured", "true"], ["intent", "live"]]));
    expect(inserted[0]).toMatchObject({ enabled: true, featured: false });
  });

  it("refuses an incomplete product, even a hidden one, and names what is missing", async () => {
    const r = await addProduct("golden-hour-cruise", form([...complete.filter(([k]) => !k.startsWith("meetingPoint") && k !== "image.key"), ["intent", "hidden"]]));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toBe("Fill in the main photo, gallery, meeting point first.");
      expect(Object.keys(r.errors ?? {})).toContain("meetingPoint.name");
    }
    expect(inserted).toHaveLength(0);
  });

  it("accepts an uploaded photo that is in the media table, and refuses one that is not", async () => {
    const withPhoto = (key: string) => form([...complete.filter(([k]) => k !== "image.key"), ["image.key", key], ["intent", "live"]]);
    expect(await addProduct("golden-hour-cruise", withPhoto(UPLOAD))).toMatchObject({ ok: true });
    expect(inserted[0]).toMatchObject({ image: { src: `/media/${UPLOAD}`, width: 1600, height: 900 } });
    const r = await addProduct("golden-hour-cruise", withPhoto(`${"b".repeat(64)}-1600x900.webp`));
    expect(r.ok).toBe(false);
    expect(inserted).toHaveLength(1);
  });

  it("refuses an unknown experience and a user who may not manage products", async () => {
    expect(await addProduct("nope", form(complete))).toEqual({ ok: false, message: "Experience not found." });
    allowed = false;
    await expect(addProduct("golden-hour-cruise", form(complete))).rejects.toThrow();
    expect(inserted).toHaveLength(0);
  });
});
