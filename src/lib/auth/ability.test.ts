import { describe, expect, it } from "vitest";
import { defineAbilityFor, EDITOR_EXPERIENCE_FIELDS, EDITOR_PRODUCT_FIELDS, pickPermitted } from "./ability";
import type { StaffUser } from "./dal";

const user = (role: StaffUser["role"]): StaffUser => ({ id: "u", name: "n", email: "e@x.y", role });
const owner = defineAbilityFor(user("owner"));
const editor = defineAbilityFor(user("editor"));

describe("owner", () => {
  it("manages everything", () => {
    expect(owner.can("update", "Experience", "price")).toBe(true);
    expect(owner.can("update", "Experience", "enabled")).toBe(true);
    expect(owner.can("read", "Booking")).toBe(true);
    expect(owner.can("manage", "User")).toBe(true);
    expect(owner.can("manage", "Product")).toBe(true);
  });
});

describe("editor", () => {
  it("edits content fields only", () => {
    expect(editor.can("read", "Experience")).toBe(true);
    expect(editor.can("update", "Experience", "title")).toBe(true);
    for (const f of ["price", "enabled", "blockedDates", "bookingOpensOn", "options"])
      expect(editor.can("update", "Experience", f)).toBe(false);
  });
  it("has no access to bookings or users", () => {
    expect(editor.can("read", "Booking")).toBe(false);
    expect(editor.can("manage", "User")).toBe(false);
  });
  it("lists only content fields", () => {
    expect(EDITOR_EXPERIENCE_FIELDS).toEqual(["title", "tripType", "shortName", "meta", "description", "chapter", "image", "time", "index"]);
    expect(EDITOR_PRODUCT_FIELDS).toContain("gallery");
    expect(EDITOR_PRODUCT_FIELDS).not.toContain("price");
    for (const f of ["chapter", "shortName", "meta"]) expect(EDITOR_PRODUCT_FIELDS).not.toContain(f);
  });
  it("cannot create, delete, move or switch groups live", () => {
    expect(editor.can("manage", "Experience")).toBe(false);
    expect(editor.can("update", "Experience", "enabled")).toBe(false);
    expect(editor.can("update", "Experience", "sortOrder")).toBe(false);
  });
  it("edits product content only", () => {
    expect(editor.can("read", "Product")).toBe(true);
    expect(editor.can("update", "Product", "gallery")).toBe(true);
    for (const f of ["price", "enabled", "company", "own", "featured", "sortOrder"]) expect(editor.can("update", "Product", f)).toBe(false);
    expect(editor.can("manage", "Product")).toBe(false);
  });
});

describe("pickPermitted", () => {
  const input = { title: "x", price: { from: 1 }, enabled: false };
  it("drops fields an editor may not update", () => {
    expect(pickPermitted(editor, "update", "Experience", input)).toEqual({ title: "x" });
  });
  it("editor cannot update featured, own, company, enabled or price on Product", () => {
    const product = { title: "x", featured: true, own: true, company: "Acme", enabled: true, price: { from: 1 } };
    expect(pickPermitted(editor, "update", "Product", product)).toEqual({ title: "x" });
  });
  it("keeps every field for an owner", () => {
    expect(pickPermitted(owner, "update", "Experience", input)).toEqual(input);
  });
});
