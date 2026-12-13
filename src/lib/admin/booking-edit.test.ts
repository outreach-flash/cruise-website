import { describe, expect, it } from "vitest";
import type { ExperienceRecord } from "../../content/types";
import type { FieldDef } from "../booking/custom-fields";
import { applyBookingEdit, type Editable } from "./booking-edit";

const exp = {
  options: {
    durations: [{ id: "2h", label: "2 hours" }, { id: "3h", label: "3 hours" }],
    package: { label: "Boat", choices: [{ id: "std", label: "Standard" }, { id: "lux", label: "Luxury" }] },
    extras: [{ id: "dj", label: "DJ" }, { id: "cake", label: "Cake" }],
  },
} as unknown as ExperienceRecord;
const cur: Editable = { durationId: "2h", packageId: "std", extras: ["dj"], notes: null, custom: { diet: "veg", note: "x" } };
const input = (p: Partial<Parameters<typeof applyBookingEdit>[2]> = {}) => ({ durationId: "2h", packageId: "std", extras: ["dj"], notes: "", custom: {}, ...p });
const staff = (k: string): FieldDef => ({ key: k, label: k.toUpperCase(), type: "text", options: [], filledBy: "staff", required: false, enabled: true, experiences: [] });

describe("applyBookingEdit", () => {
  it("reports no changes for an untouched form", () => {
    const r = applyBookingEdit(exp, cur, input(), []);
    expect(r).toMatchObject({ ok: true, changes: [] });
  });
  it("logs changes with labels, not ids", () => {
    const r = applyBookingEdit(exp, cur, input({ durationId: "3h", extras: ["cake", "dj"], notes: " late " }), []);
    expect(r.ok && r.changes).toEqual([
      { field: "Duration", from: "2 hours", to: "3 hours" },
      { field: "Extras", from: "DJ", to: "DJ, Cake" },
      { field: "Notes", from: "—", to: "late" },
    ]);
  });
  it("rejects options the experience does not offer", () => {
    const r = applyBookingEdit(exp, cur, input({ durationId: "9h", packageId: "x", extras: ["fireworks"] }), []);
    expect(r).toEqual({ ok: false, errors: { durationId: expect.any(String), packageId: expect.any(String), extras: expect.any(String) } });
  });
  it("keeps a saved choice the experience no longer offers, so a notes edit changes nothing else", () => {
    const old: Editable = { ...cur, durationId: "1h", packageId: "gone", extras: ["dj", "removed"] };
    const r = applyBookingEdit(exp, old, input({ durationId: "1h", packageId: "gone", extras: ["dj", "removed"], notes: "hi" }), []);
    expect(r.ok && r.changes).toEqual([{ field: "Notes", from: "—", to: "hi" }]);
    expect(r.ok && r.next).toMatchObject({ durationId: "1h", packageId: "gone", extras: expect.arrayContaining(["dj", "removed"]) });
  });
  it("still rejects a new pick that is not offered, and lets staff swap away from a removed one", () => {
    const old: Editable = { ...cur, durationId: "1h" };
    expect(applyBookingEdit(exp, old, input({ durationId: "9h" }), []).ok).toBe(false);
    expect(applyBookingEdit(exp, old, input({ durationId: "3h" }), []).ok).toBe(true);
  });
  it("keeps customer answers, and only replaces staff-owned keys", () => {
    const r = applyBookingEdit(exp, cur, input({ custom: { note: "y" } }), [staff("note")]);
    expect(r.ok && r.next.custom).toEqual({ diet: "veg", note: "y" });
    expect(r.ok && r.changes).toEqual([{ field: "NOTE", from: "x", to: "y" }]);
  });
  it("removes a staff answer that was cleared", () => {
    const r = applyBookingEdit(exp, cur, input({ custom: { note: "" } }), [staff("note")]);
    expect(r.ok && r.next.custom).toEqual({ diet: "veg" });
  });
  it("prefixes custom errors", () => {
    const f = { ...staff("note"), required: true };
    expect(applyBookingEdit(exp, cur, input({ custom: { note: "" } }), [f])).toEqual({ ok: false, errors: { "custom.note": "This is required." } });
  });
  it("limits notes", () => expect(applyBookingEdit(exp, cur, input({ notes: "x".repeat(1001) }), []).ok).toBe(false));
});
