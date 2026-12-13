import { describe, expect, it } from "vitest";
import { experiences } from "../../content/experiences";
import { images } from "../../content/images";
import type { ExperienceRecord } from "../../content/types";
import { parseExperienceForm, validateExperience } from "./experience-form";

const form = (fields: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of fields) f.append(k, v);
  return f;
};

const record: ExperienceRecord = {
  ...experiences.find((e) => e.slug === "golden-hour-cruise")!,
  enabled: true,
  sortOrder: 2,
  bookingOpensOn: null,
  bookingClosesOn: null,
  blockedDates: [], priceRules: [],
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const choiceRow = (group: string, [id, label, description, price, unit]: string[]): [string, string][] => [
  [`${group}.id`, id],
  [`${group}.label`, label],
  [`${group}.description`, description],
  [`${group}.price`, price],
  [`${group}.unit`, unit],
];

const priceFields = (from: string, unit: string): [string, string][] => [
  ["price.from", from],
  ["price.unit", unit],
];

describe("parseExperienceForm", () => {
  it("only returns keys whose fields were submitted", () => {
    expect(parseExperienceForm(form([["title", " New title "]]))).toEqual({ title: "New title" });
  });

  it("trims multiline lists and drops blank lines", () => {
    const parsed = parseExperienceForm(form([["highlights", "  One \r\n\n  \nTwo  \n"]]));
    expect(parsed.highlights).toEqual(["One", "Two"]);
  });

  it("splits schedule lines on the dash", () => {
    const parsed = parseExperienceForm(form([["schedule", "18:30 — Boarding\nReturn — Back at Port Vell — tired\n"]]));
    expect(parsed.schedule).toEqual([
      { time: "18:30", label: "Boarding" },
      { time: "Return", label: "Back at Port Vell — tired" },
    ]);
  });

  it("reads blocked dates one per line", () => {
    expect(parseExperienceForm(form([["blockedDates", "2027-01-05\n\n2027-01-06"]])).blockedDates).toEqual([
      "2027-01-05",
      "2027-01-06",
    ]);
  });

  it("parses repeated choice rows and drops empty rows", () => {
    const parsed = parseExperienceForm(
      form([
        ["options.timeLabel", "Departure slot"],
        ["options.times", "18:30\n19:15"],
        ["options.guests.min", "1"],
        ["options.guests.max", "10"],
        ["options.guests.label", "Guests"],
        ["options.guests.note", ""],
        ["options.package.label", ""],
        ...choiceRow("options.extras", ["cava", "Cava", "", "38", "per_booking"]),
        ...choiceRow("options.extras", ["photo", "Photos", "Prints", "", ""]),
        ...choiceRow("options.extras", ["", "", "", "", ""]),
      ]),
    );
    expect(parsed.options).toEqual({
      timeLabel: "Departure slot",
      times: ["18:30", "19:15"],
      guests: { min: 1, max: 10, label: "Guests" },
      extras: [
        { id: "cava", label: "Cava", price: 38, unit: "per_booking" },
        { id: "photo", label: "Photos", description: "Prints" },
      ],
    });
  });

  it("builds images from library keys, keeping a custom alt", () => {
    const parsed = parseExperienceForm(
      form([
        ["image.key", "casino"],
        ["image.alt", ""],
        ["gallery", "sunset | Deck at dusk\nyacht"],
      ]),
    );
    expect(parsed.image).toEqual(images.casino);
    expect(parsed.gallery).toEqual([{ ...images.sunset, alt: "Deck at dusk" }, images.yacht]);
  });

  it("reads enabled and the booking window", () => {
    expect(
      parseExperienceForm(form([["enabled", "false"], ["bookingOpensOn", ""], ["bookingClosesOn", "2027-03-01"]])),
    ).toEqual({ enabled: false, bookingOpensOn: null, bookingClosesOn: "2027-03-01" });
  });
});

describe("validateExperience", () => {
  const merged = (fields: [string, string][]) => ({ ...record, ...parseExperienceForm(form(fields)) });

  it("accepts every seeded experience unchanged", () => {
    for (const e of experiences) expect(validateExperience({ ...record, ...e }), e.slug).toMatchObject({ ok: true });
  });

  it("rejects a bad date in blocked dates", () => {
    const result = validateExperience(merged([["blockedDates", "2027-01-05\n2027-02-30"]]));
    expect(result).toMatchObject({ ok: false, errors: { blockedDates: expect.any(String) } });
  });

  it("treats an empty price as null only when the unit is quote", () => {
    expect(validateExperience({ ...merged(priceFields("", "quote")), bookingMode: "quote" })).toMatchObject({
      ok: true,
      data: { price: { from: null, unit: "quote", currency: "INR" } },
    });
    expect(validateExperience(merged(priceFields("", "per_guest")))).toMatchObject({
      ok: false,
      errors: { "price.from": expect.any(String) },
    });
    expect(validateExperience(merged(priceFields("99", "per_guest")))).toMatchObject({
      ok: true,
      data: { price: { from: 99 } },
    });
  });

  it("rejects a negative price", () => {
    expect(validateExperience(merged(priceFields("-10", "per_guest")))).toMatchObject({
      ok: false,
      errors: { "price.from": expect.any(String) },
    });
  });

  it("rejects images that are not in the library", () => {
    const bad = { ...record, gallery: [{ ...images.yacht, src: "https://evil.example/x.jpg" }] };
    expect(validateExperience(bad)).toMatchObject({ ok: false, errors: { gallery: expect.any(String) } });
    expect(validateExperience(merged([["image.key", "nope"], ["image.alt", "x"]]))).toMatchObject({
      ok: false,
      errors: { image: expect.any(String) },
    });
  });

  it("rejects an empty title, guests max below min and duplicate choice ids", () => {
    const result = validateExperience({
      ...record,
      title: "",
      options: {
        ...record.options,
        guests: { ...record.options.guests, min: 5, max: 2 },
        extras: [
          { id: "a", label: "A" },
          { id: "a", label: "B" },
        ],
      },
    });
    expect(result).toMatchObject({
      ok: false,
      errors: { title: expect.any(String), "options.guests.max": expect.any(String), "options.extras": expect.any(String) },
    });
  });

  it("rejects a booking window that closes before it opens", () => {
    const result = validateExperience({ ...record, bookingOpensOn: "2027-03-01", bookingClosesOn: "2027-02-01" });
    expect(result).toMatchObject({ ok: false, errors: { bookingClosesOn: expect.any(String) } });
  });
});

describe("booking mode vs price unit", () => {
  it("requires quote mode exactly when the price unit is quote", () => {
    const quoteUnitInstant = validateExperience({ ...record, price: { from: null, unit: "quote", currency: "INR" }, bookingMode: "instant" });
    expect(quoteUnitInstant).toMatchObject({ ok: false, errors: { bookingMode: expect.stringContaining("quote") } });
    expect(validateExperience({ ...record, bookingMode: "quote" })).toMatchObject({ ok: false, errors: { bookingMode: expect.any(String) } });
    expect(validateExperience({ ...record, price: { from: null, unit: "quote", currency: "INR" }, bookingMode: "quote" })).toMatchObject({ ok: true });
  });
  it("drops duplicate blocked dates, keeping order", () => {
    expect(parseExperienceForm(form([["blockedDates", "2027-01-06\n2027-01-05\n2027-01-06"]])).blockedDates).toEqual(["2027-01-06", "2027-01-05"]);
  });
});

describe("price rules", () => {
  const merged = (fields: [string, string][]) => ({ ...record, ...parseExperienceForm(form(fields)) });
  const row = (kind: string, value: string, from = "2027-12-31", to = "2028-01-01") =>
    [["priceRules.present", "1"], ["priceRules.id", "new-year"], ["priceRules.label", "New Year"], ["priceRules.from", from], ["priceRules.to", to], ["priceRules.kind", kind], ["priceRules.value", value]] as [string, string][];
  it("parses rows and keeps a blank row out", () => {
    const parsed = parseExperienceForm(form([...row("percent", "30"), ["priceRules.id", ""], ["priceRules.label", ""], ["priceRules.from", ""], ["priceRules.to", ""], ["priceRules.kind", "percent"], ["priceRules.value", ""]])).priceRules;
    expect(parsed).toEqual([{ id: "new-year", label: "New Year", from: "2027-12-31", to: "2028-01-01", kind: "percent", value: 30 }]);
  });
  it("an empty list clears the rules", () => {
    expect(parseExperienceForm(form([["priceRules.present", "1"]])).priceRules).toEqual([]);
  });
  it("leaves rules alone when the form never mentions them", () => {
    expect(parseExperienceForm(form([["title", "x"]])).priceRules).toBeUndefined();
  });
  it("rejects an end before the start", () => {
    expect(validateExperience(merged(row("set", "500", "2028-01-02", "2028-01-01")))).toMatchObject({ ok: false, errors: { "priceRules.to": expect.any(String) } });
  });
  it("rejects a percent drop past -90", () => {
    expect(validateExperience(merged(row("percent", "-95")))).toMatchObject({ ok: false, errors: { "priceRules.value": expect.any(String) } });
  });
  it("accepts a valid rule", () => expect(validateExperience(merged(row("set", "500"))).ok).toBe(true));
});
