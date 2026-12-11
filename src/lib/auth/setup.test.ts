import { describe, expect, it } from "vitest";
import { parseSetupForm, setupTokenMatches } from "./setup";

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const valid = { name: "Ana", email: " Ana@Example.com ", password: "correct horse battery" };

describe("setupTokenMatches", () => {
  it("matches only the exact token", async () => {
    expect(await setupTokenMatches("local-setup-token", "local-setup-token")).toBe(true);
    expect(await setupTokenMatches("local-setup-tokeN", "local-setup-token")).toBe(false);
    expect(await setupTokenMatches("", "local-setup-token")).toBe(false);
  });
  it("is always closed when the token is unset or empty", async () => {
    expect(await setupTokenMatches("", "")).toBe(false);
    expect(await setupTokenMatches("", undefined)).toBe(false);
  });
});

describe("parseSetupForm", () => {
  it("normalises the email", () => {
    expect(parseSetupForm(form(valid))).toEqual({ ok: true, data: { ...valid, email: "ana@example.com" } });
  });
  it("rejects short passwords, bad emails and empty names", () => {
    expect(parseSetupForm(form({ ...valid, password: "elevenchars" })).ok).toBe(false);
    expect(parseSetupForm(form({ ...valid, email: "nope" })).ok).toBe(false);
    expect(parseSetupForm(form({ ...valid, name: "  " })).ok).toBe(false);
  });
});
