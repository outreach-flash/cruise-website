import { describe, expect, it } from "vitest";
import { activeFilterCount, effectiveSort, parseBookingQuery } from "./booking-query";

describe("parseBookingQuery", () => {
  it("reads valid values", () => {
    const q = parseBookingQuery({ status: "new", exp: "golden", method: "whatsapp", tripFrom: "2026-12-01", gmin: "2", gmax: "8", sort: "trip", dir: "desc", page: "3" });
    expect(q).toMatchObject({ status: "new", exp: "golden", method: "whatsapp", tripFrom: "2026-12-01", guestsMin: 2, guestsMax: 8, sort: "trip", dir: "desc", page: 3 });
  });
  it("drops junk instead of filtering on it", () => {
    const q = parseBookingQuery({ status: "x", method: "pigeon", tripFrom: "31-12-2026", recTo: "2026-02-30", gmin: "-1", gmax: "abc", sort: "price", page: "-4" });
    expect(q).toMatchObject({ status: undefined, method: undefined, tripFrom: "", recTo: "", guestsMin: undefined, guestsMax: undefined, sort: undefined, page: 1 });
  });
  it("takes the first of repeated params", () => expect(parseBookingQuery({ q: ["a", "b"] }).q).toBe("a"));
});

describe("effectiveSort", () => {
  it("works the new tab oldest first", () => expect(effectiveSort({ status: "new", sort: undefined, dir: undefined })).toEqual({ sort: "received", dir: "asc" }));
  it("shows other tabs newest first", () => expect(effectiveSort({ status: undefined, sort: undefined, dir: undefined })).toEqual({ sort: "received", dir: "desc" }));
  it("lets an explicit sort win, with natural directions", () => {
    expect(effectiveSort({ status: "new", sort: "guests", dir: undefined })).toEqual({ sort: "guests", dir: "desc" });
    expect(effectiveSort({ status: undefined, sort: "name", dir: undefined })).toEqual({ sort: "name", dir: "asc" });
    expect(effectiveSort({ status: undefined, sort: "trip", dir: "desc" })).toEqual({ sort: "trip", dir: "desc" });
  });
});

describe("activeFilterCount", () => {
  it("counts filters only", () => expect(activeFilterCount(parseBookingQuery({ status: "new", q: "x", exp: "a", gmin: "2" }))).toBe(2));
});
