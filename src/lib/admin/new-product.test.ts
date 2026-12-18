import { describe, expect, it } from "vitest";
import { experiences } from "../../content/experiences";
import { images } from "../../content/images";
import type { ProductRecord } from "../../content/types";
import {
  blankProduct, checkNewProduct, copyFromProduct, defaultSource, draftValues, missingForLive, missingLabels, prepareNewProduct, readStoredDraft, withDraft,
} from "./new-product";
import { validateProduct } from "./product-form";

const base: ProductRecord = {
  ...experiences.find((e) => e.slug === "golden-hour-cruise")!,
  experienceSlug: "golden-hour-cruise",
  company: "The Waterline", own: true, featured: false, deletedAt: null, enabled: true, sortOrder: 0,
  bookingOpensOn: null, bookingClosesOn: null, blockedDates: [], priceRules: [], updatedAt: "",
};
const product = (o: Partial<ProductRecord>): ProductRecord => ({ ...base, ...o });

const form = (fields: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of fields) f.append(k, v);
  return f;
};

/** Everything the dialog's required sections submit, filled in. */
const complete: [string, string][] = [
  ["company", "Harbour Co"], ["own", "false"], ["price.unit", "per_guest"], ["price.from", "2500"], ["bookingMode", "instant"],
  ["title", "Harbour Supper"], ["tripType", "Dinner cruise"], ["description", "Supper on the water."], ["highlight", "Lights"],
  ["overview", "A long evening."], ["location", "Marina"], ["duration", "2 hours"],
  ["image.key", Object.keys(images)[0]], ["image.alt", "A boat"],
  ["options.timeLabel", "Departure time"], ["options.times", "19:00"], ["options.guests.min", "1"], ["options.guests.max", "10"], ["options.guests.label", "Guests"],
  ["meetingPoint.name", "Gate 4"], ["meetingPoint.address", "Marina Rd"], ["meetingPoint.instructions", "Ask at the desk."],
];
const without = (...names: string[]) => complete.filter(([k]) => !names.includes(k));

describe("copyFromProduct", () => {
  it("keeps the content but clears title and company, and starts as a partner that is not featured", () => {
    const copy = copyFromProduct(product({ featured: true }));
    expect(copy).toMatchObject({ title: "", company: "", own: false, featured: false, enabled: false, slug: "" });
    expect(copy.overview).toBe(base.overview);
    expect(copy.options).toEqual(base.options);
    expect(copy.gallery).toEqual(base.gallery);
  });

  it("keeps the company empty when copying a partner product, and never shares nested objects", () => {
    const partner = product({ own: false, company: "Rival Cruises" });
    const copy = copyFromProduct(partner);
    expect(copy.company).toBe("");
    copy.options.times.push("23:00");
    expect(partner.options.times).not.toContain("23:00");
  });
});

describe("defaultSource", () => {
  const a = product({ slug: "a", own: false, sortOrder: 0 });
  const b = product({ slug: "b", own: true, sortOrder: 2 });
  const c = product({ slug: "c", own: true, sortOrder: 1 });

  it("picks the own product in catalog order", () => {
    expect(defaultSource([a, b, c])?.slug).toBe("c");
    expect(defaultSource([a, b, product({ ...c, featured: false }), product({ slug: "d", own: true, featured: true, sortOrder: 9 })])?.slug).toBe("d");
  });

  it("falls back to the first product, then to nothing (Blank)", () => {
    expect(defaultSource([product({ slug: "x", own: false, sortOrder: 3 }), a])?.slug).toBe("a");
    expect(defaultSource([])).toBeNull();
  });
});

describe("blankProduct", () => {
  it("starts with the agreed defaults", () => {
    const blank = blankProduct("golden-hour-cruise");
    expect(blank.options.timeLabel).toBe("Departure time");
    expect(blank.options.guests).toEqual({ min: 1, max: 10, label: "Guests" });
    expect(blank.price.unit).toBe("per_guest");
    expect(blank.bookingMode).toBe("instant");
    expect(blank.experienceSlug).toBe("golden-hour-cruise");
  });
});

describe("prepareNewProduct and checkNewProduct", () => {
  it("lets the main photo stand in as the first gallery photo", () => {
    const r = checkNewProduct(form(complete));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.gallery).toEqual([r.data.image]);
  });

  it("is never featured and takes enabled from the caller", () => {
    const p = prepareNewProduct({ featured: true } as Partial<ProductRecord>, true);
    expect(p).toMatchObject({ featured: false, enabled: true });
  });

  it("reports what is missing for a blank form", () => {
    const r = checkNewProduct(form([]));
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(missingLabels(r.errors)).toEqual([
        "Company", "Price", "Title", "Subtitle", "Short description", "Highlight", "Overview", "Location", "Duration", "Main photo", "Gallery", "Times", "Meeting point",
      ]);
  });

  it("names a single missing field", () => {
    const r = checkNewProduct(form(without("meetingPoint.name")));
    expect(r.ok ? [] : missingLabels(r.errors)).toEqual(["Meeting point"]);
  });
});

describe("missingLabels", () => {
  it("groups dotted keys under one label, in checklist order, and keeps unknown keys", () => {
    expect(missingLabels({ "meetingPoint.address": "Required.", "image.alt": "Required.", "options.guests.label": "Required.", "options.timeLabel": "Required.", form: "x" }))
      .toEqual(["Main photo", "Time question", "Guests label", "Meeting point", "form"]);
  });

  it("is empty for a complete stored product", () => {
    expect(missingForLive(base)).toEqual([]);
    expect(missingForLive(product({ overview: "", meetingPoint: { name: "", address: "", instructions: "" } }))).toEqual(["Overview", "Meeting point"]);
  });
});

describe("drafts", () => {
  it("round-trips the form through storage, skipping control state", () => {
    const values = draftValues(form([...complete, ["ui-main-photo", "on"]]));
    expect(values.some(([k]) => k.startsWith("ui-"))).toBe(false);
    const stored = readStoredDraft(JSON.stringify({ source: "blank", values }));
    expect(stored?.source).toBe("blank");
    const record = withDraft(blankProduct(), stored!.values);
    expect(record).toMatchObject({ title: "Harbour Supper", company: "Harbour Co", own: false });
    expect(validateProduct(prepareNewProduct(record), { draft: false }).ok).toBe(true);
  });

  it("ignores broken storage", () => {
    expect(readStoredDraft(null)).toBeNull();
    expect(readStoredDraft("{not json")).toBeNull();
    expect(readStoredDraft(JSON.stringify({ values: "x" }))).toBeNull();
  });
});
