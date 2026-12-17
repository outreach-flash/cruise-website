import { describe, expect, it } from "vitest";
import { fieldsFor, guestFieldsFor, showValue, validateCustomValues, type FieldDef } from "./custom-fields";

const def = (d: Partial<FieldDef>): FieldDef => ({ key: "f", label: "F", type: "text", options: [], filledBy: "customer", required: false, enabled: true, experiences: [], ...d });

describe("fieldsFor", () => {
  const defs = [def({ key: "a" }), def({ key: "b", experiences: ["x"] }), def({ key: "c", enabled: false }), def({ key: "d", filledBy: "staff" })];
  it("keeps enabled fields that apply to the experience", () => expect(fieldsFor(defs, "y").map((d) => d.key)).toEqual(["a", "d"]));
  it("includes experience-specific fields", () => expect(fieldsFor(defs, "x").map((d) => d.key)).toEqual(["a", "b", "d"]));
  it("filters by who fills them in", () => expect(fieldsFor(defs, "x", "staff").map((d) => d.key)).toEqual(["d"]));
});

describe("validateCustomValues", () => {
  it("requires required fields and omits empty optional ones", () => {
    const r = validateCustomValues([def({ key: "a", required: true }), def({ key: "b" })], { a: "", b: "" });
    expect(r.errors).toEqual({ a: "This is required." });
    expect(r.values).toEqual({});
  });
  it("drops keys that have no definition", () => expect(validateCustomValues([def({ key: "a" })], { a: "hi", zzz: "x" }).values).toEqual({ a: "hi" }));
  it("checks numbers, dates and choices", () => {
    const defs = [def({ key: "n", type: "number" }), def({ key: "d", type: "date" }), def({ key: "c", type: "choice", options: ["a", "b"] })];
    expect(validateCustomValues(defs, { n: "abc", d: "2026-02-30x", c: "z" }).errors).toEqual({ n: "Enter a number.", d: "Enter a valid date.", c: "Choose one of the options." });
    expect(validateCustomValues(defs, { n: "3.5", d: "2026-12-31", c: "a" }).values).toEqual({ n: 3.5, d: "2026-12-31", c: "a" });
  });
  it("treats yes/no as an answer, and required means must be yes", () => {
    expect(validateCustomValues([def({ key: "y", type: "yesno" })], { y: "on" }).values).toEqual({ y: true });
    expect(validateCustomValues([def({ key: "y", type: "yesno", required: true })], { y: false }).errors).toEqual({ y: "This is required." });
  });
  it("limits length", () => expect(validateCustomValues([def({ key: "a" })], { a: "x".repeat(201) }).errors.a).toBe("That is too long."));
});

describe("showValue", () => {
  it("formats", () => expect([showValue(undefined), showValue(true), showValue(false), showValue(4)]).toEqual(["—", "Yes", "No", "4"]));
});

describe("guestFieldsFor", () => {
  it("scopes by the experience slug, so a product page under e1 gets e1's fields", () => {
    const defs = [def({ key: "diet", required: true, experiences: ["e1"] })];
    expect(guestFieldsFor(defs, "e1").map((f) => f.key)).toEqual(["diet"]);
    expect(guestFieldsFor(defs, "p2")).toEqual([]); // the old bug: product slug as scope
  });
});
