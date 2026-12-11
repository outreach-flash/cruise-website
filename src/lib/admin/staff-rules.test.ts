import { describe, expect, it } from "vitest";
import { wouldLeaveNoOwner } from "./staff-rules";

const solo = [
  { id: "o1", role: "owner" },
  { id: "e1", role: "editor" },
];
const duo = [...solo, { id: "o2", role: "owner" }];

describe("wouldLeaveNoOwner", () => {
  it("is true when the only owner is demoted or removed", () => {
    expect(wouldLeaveNoOwner(solo, { userId: "o1", role: "editor" })).toBe(true);
    expect(wouldLeaveNoOwner(solo, { userId: "o1", remove: true })).toBe(true);
  });
  it("is false with two owners", () => {
    expect(wouldLeaveNoOwner(duo, { userId: "o1", role: "editor" })).toBe(false);
    expect(wouldLeaveNoOwner(duo, { userId: "o1", remove: true })).toBe(false);
  });
  it("is false for an editor change", () => {
    expect(wouldLeaveNoOwner(solo, { userId: "e1", role: "owner" })).toBe(false);
    expect(wouldLeaveNoOwner(solo, { userId: "e1", remove: true })).toBe(false);
  });
  it("is false when the owner keeps the owner role", () => {
    expect(wouldLeaveNoOwner(solo, { userId: "o1", role: "owner" })).toBe(false);
  });
  it("ignores users with any other role", () => {
    expect(wouldLeaveNoOwner([{ id: "o1", role: "owner" }, { id: "x", role: null }], { userId: "o1", remove: true })).toBe(true);
  });
});
