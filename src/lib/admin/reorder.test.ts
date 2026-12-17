import { describe, expect, it } from "vitest";
import { moveInOrder } from "./reorder";

const rows = [
  { slug: "a", sortOrder: 0 },
  { slug: "b", sortOrder: 1 },
  { slug: "c", sortOrder: 2 },
];

describe("moveInOrder", () => {
  it("swaps the middle row with the one above", () => {
    expect(moveInOrder(rows, "b", "up")).toEqual([{ slug: "b", sortOrder: 0 }, { slug: "a", sortOrder: 1 }]);
  });
  it("swaps with the one below", () => {
    expect(moveInOrder(rows, "b", "down")).toEqual([{ slug: "c", sortOrder: 1 }, { slug: "b", sortOrder: 2 }]);
  });
  it("does nothing at either end or for an unknown slug", () => {
    expect(moveInOrder(rows, "a", "up")).toEqual([]);
    expect(moveInOrder(rows, "c", "down")).toEqual([]);
    expect(moveInOrder(rows, "zzz", "up")).toEqual([]);
  });
  it("renumbers rows that share a sortOrder so the move is real", () => {
    const tied = [{ slug: "a", sortOrder: 0 }, { slug: "b", sortOrder: 0 }, { slug: "c", sortOrder: 0 }];
    expect(moveInOrder(tied, "c", "up")).toEqual([{ slug: "c", sortOrder: 1 }, { slug: "b", sortOrder: 2 }]);
  });
});
