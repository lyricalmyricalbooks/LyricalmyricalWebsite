import { describe, expect, it } from "vitest";
import { EDGE_SHAPES, PHOTO_FRAMES, PHOTO_HANGS, finishingCss } from "./finishingTouches";

describe("finishing touches", () => {
  it("add nothing to a part until one is picked", () => {
    expect(finishingCss("a", "ImageWithTextSection", {})).toBe("");
    expect(finishingCss("a", "ImageWithTextSection", { edgeShape: "", photoFrame: "", photoHang: "", overlapAbove: 0 })).toBe("");
  });
  it("draw every choice offered, with every brace closed", () => {
    for (const [key, list] of [["edgeShape", EDGE_SHAPES], ["photoFrame", PHOTO_FRAMES], ["photoHang", PHOTO_HANGS]] as const) for (const { value } of list) if (value) {
      const css = finishingCss("a", "ImageWithTextSection", { [key]: value });
      expect(css, `${key} ${value}`).toContain("#section-a");
      expect(css.split("{").length, `${key} ${value}`).toBe(css.split("}").length);
    }
  });
  it("only shape a photo that stands in a frame, and ignore a value that is not a choice", () => {
    expect(finishingCss("a", "HeroSection", { photoFrame: "oval", photoHang: "more" })).toBe("");
    expect(finishingCss("a", "ImageWithTextSection", { edgeShape: "}x{", photoFrame: "url(x)", photoHang: "9" })).toBe("");
    expect(finishingCss('a"}b', "HeroSection", { edgeShape: "line" })).toContain("#section-ab{");
  });
});
