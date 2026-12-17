import { describe, expect, it } from "vitest";
import { experiences } from "../../content/experiences";
import { images } from "../../content/images";
import { parseGroupForm, validateGroup } from "./group-form";

const f = (fields: [string, string][]) => {
  const d = new FormData();
  for (const [k, v] of fields) d.append(k, v);
  return d;
};
const good = { ...experiences[0], enabled: true };
const blank = {
  title: "", tripType: "", index: "", shortName: "", time: "", meta: "", description: "",
  chapter: { headline: ["", ""], copy: "", cta: "" }, image: { src: "", alt: "", width: 0, height: 0 }, enabled: false,
};

describe("validateGroup", () => {
  it("accepts a complete group", () => {
    expect(validateGroup(good).ok).toBe(true);
  });
  it("requires title, description and an image", () => {
    const r = validateGroup(blank);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.title).toBeTruthy();
      expect(r.errors.description).toBeTruthy();
      expect(r.errors["image.src"]).toBeTruthy();
    }
  });
  it("needs both headline lines", () => {
    const r = validateGroup({ ...good, chapter: { ...good.chapter, headline: ["One", ""] } });
    expect(r.ok).toBe(false);
    expect(validateGroup({ ...good, chapter: { ...good.chapter, headline: ["One"] } }).ok).toBe(false);
  });
});

describe("parseGroupForm", () => {
  it("reads only submitted keys", () => {
    expect(parseGroupForm(f([["title", " Hi "]]))).toEqual({ title: "Hi" });
  });
  it("builds chapter and image", () => {
    const key = Object.keys(images)[0];
    const out = parseGroupForm(
      f([["chapter.headline1", "A"], ["chapter.headline2", "B"], ["chapter.copy", "c"], ["chapter.cta", "d"], ["image.key", key], ["image.alt", "alt"]]),
    );
    expect(out.chapter).toEqual({ headline: ["A", "B"], copy: "c", cta: "d" });
    expect(out.image?.alt).toBe("alt");
  });
});

describe("validateGroup draft", () => {
  it("lets a hidden group be half-filled but still type-checks", () => {
    expect(validateGroup(blank, { draft: true }).ok).toBe(true);
    expect(validateGroup({ ...blank, title: 5 }, { draft: true }).ok).toBe(false);
  });
});
