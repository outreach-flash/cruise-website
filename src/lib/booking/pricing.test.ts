import { describe, expect, it } from "vitest";
import type { Experience, PriceRule } from "../../content/types";
import { priceBooking, ruleFor } from "./pricing";

const rule = (r: Partial<PriceRule>): PriceRule => ({ id: "r", label: "New Year", from: "2026-12-31", to: "2027-01-01", kind: "percent", value: 30, ...r });
const exp = (priceRules: PriceRule[], unit: "per_guest" | "per_charter" | "quote" = "per_guest") =>
  ({ price: { from: unit === "quote" ? null : 100, unit, currency: "INR" }, options: { guests: { min: 1, max: 9, label: "" }, times: [], timeLabel: "" }, priceRules }) as unknown as Experience & { priceRules: PriceRule[] };
const sel = (date: string) => ({ date, time: "", durationId: "", packageId: "", extras: [], guests: 2 });
const total = (e: ReturnType<typeof exp>, date: string) => {
  const s = priceBooking(e, sel(date));
  return s.kind === "priced" ? s.total : null;
};

describe("price rules", () => {
  it("leaves other dates alone", () => expect(total(exp([rule({})]), "2026-12-30")).toBe(200));
  it("applies a percent change on the range, both ends included", () => {
    expect(total(exp([rule({})]), "2026-12-31")).toBe(260);
    expect(total(exp([rule({})]), "2027-01-01")).toBe(260);
  });
  it("sets a flat base price", () => expect(total(exp([rule({ kind: "set", value: 150 })]), "2026-12-31")).toBe(300));
  it("takes the first matching rule", () => expect(ruleFor([rule({ id: "a" }), rule({ id: "b", value: 5 })], "2026-12-31")?.id).toBe("a"));
  it("charters use the rule as the flat price", () => expect(total(exp([rule({ kind: "set", value: 900 })], "per_charter"), "2026-12-31")).toBe(900));
  it("quote experiences ignore rules", () => expect(priceBooking(exp([rule({})], "quote"), sel("2026-12-31")).kind).toBe("quote"));
  it("labels the base line with the rule", () => {
    const s = priceBooking(exp([rule({})]), sel("2026-12-31"));
    expect(s.lines[0].detail).toBe("New Year");
  });
});
