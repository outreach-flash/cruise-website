import { describe, expect, it } from "vitest";
import { statusesFor } from "./booking-status";

describe("statusesFor", () => {
  it("gives own products the contact flow", () => {
    expect(statusesFor(true)).toEqual(["new", "contacted", "confirmed", "cancelled"]);
  });
  it("gives partner products the forwarding flow", () => {
    expect(statusesFor(false)).toEqual(["new", "forwarded", "cancelled"]);
  });
});
