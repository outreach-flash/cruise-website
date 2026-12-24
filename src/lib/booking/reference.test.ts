import { describe, expect, it } from "vitest";
import { createReference } from "./reference";

describe("createReference", () => {
  it("looks like WL-XXXXXX", () => {
    expect(createReference()).toMatch(/^WL-[A-Z0-9]{6}$/);
  });

  it("never uses characters that are confused when read aloud (0 O 1 I L)", () => {
    const sample = Array.from({ length: 500 }, () => createReference().slice(3)).join("");
    expect(sample).not.toMatch(/[01OIL]/);
  });

  it("takes a prefix and length", () => {
    expect(createReference("AB", 4)).toMatch(/^AB-[A-Z2-9]{4}$/);
  });

  it("rarely repeats (collisions are retried by the booking action, not expected)", () => {
    expect(new Set(Array.from({ length: 2000 }, () => createReference())).size).toBeGreaterThan(1995);
  });
});
