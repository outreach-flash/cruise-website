import { describe, expect, it } from "vitest";
import { changedKeys } from "./diff";

describe("changedKeys", () => {
  it("lists only keys whose values differ", () => {
    const before = { title: "A", price: { from: 10, unit: "per_guest" }, tags: ["x"] };
    const after = { title: "B", price: { unit: "per_guest", from: 10 }, tags: ["x"] };
    expect(changedKeys(before, after, ["title", "price", "tags"])).toEqual(["title"]);
  });
  it("sees array and nested changes", () => {
    expect(changedKeys({ a: [1, 2], o: { n: 1 } }, { a: [2, 1], o: { n: 2 } }, ["a", "o"])).toEqual(["a", "o"]);
  });
  it("treats null and a missing key as different from a value", () => {
    expect(changedKeys({ x: null }, { x: 5 }, ["x"])).toEqual(["x"]);
  });
});
