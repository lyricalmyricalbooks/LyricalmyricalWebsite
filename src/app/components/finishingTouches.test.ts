import { sectionMotionCss } from "./sectionMotion";
import { describe, expect, it } from "vitest";
import { EDGE_SHAPES, GROUNDS, PHOTO_FRAMES, PHOTO_HANGS, PHOTO_TOUCHES, TITLE_LOOKS, cutsEdge, finishingCss, hasTitle, touchFits, usesInk } from "./finishingTouches";

describe("finishing touches", () => {
  it("add nothing to a part until one is picked", () => {
    expect(finishingCss("a", "ImageWithTextSection", {})).toBe("");
    expect(finishingCss("a", "ImageWithTextSection", { edgeShape: "", photoFrame: "", photoHang: "", overlapAbove: 0 })).toBe("");
  });
  it("draw every choice offered, with every brace closed", () => {
    for (const [key, list] of [["edgeShape", EDGE_SHAPES], ["photoFrame", PHOTO_FRAMES], ["photoHang", PHOTO_HANGS], ["titleLook", TITLE_LOOKS], ["dotGround", GROUNDS], ["photoTouch", PHOTO_TOUCHES]] as const) for (const { value } of list) if (value) {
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
  it("cut an edge that can be seen: on a ground of its own, above the part that follows", () => {
    const z = (left: number) => Number(/z-index:(\d+)/.exec(finishingCss("a", "BigIntroSection", { edgeShape: "dots" }, { left }))![1]);
    expect(z(3)).toBeGreaterThan(z(2));
    expect(z(90)).toBeLessThan(50);
    for (const { value } of EDGE_SHAPES) expect(cutsEdge(value), value).toBe(!["", "line"].includes(value));
    expect(cutsEdge("constructor")).toBe(false);
  });
  it("print the second ink so it shows: not red on red", () => {
    const shop = { buttons: "#eb1919" }, look = { titleLook: "offset" };
    expect(finishingCss("a", "BigIntroSection", look, shop)).toContain("var(--btn-bg");
    expect(finishingCss("a", "BigIntroSection", { ...look, bgColor: "#eb1919", headingColor: "#000000" }, shop)).toContain("0 white");
    expect(finishingCss("a", "BigIntroSection", look, { ...shop, ground: "#eb1919", words: "#ffffff" })).toContain("0 black");
    expect(finishingCss("a", "ColourBandSection", look, shop)).toMatch(/0 (white|black)/);
    expect(finishingCss("a", "BigIntroSection", { ...look, touchInk: "#00ff00" }, shop)).toContain("#00ff00");
    expect(finishingCss("a", "BigIntroSection", { ...look, touchInk: "red}x{" }, shop)).not.toContain("x{");
  });
  it("keep letters readable on paper strips of any colour", () => {
    const strips = (touchInk: string) => /text-fill-color:([^;!}]+)/.exec(finishingCss("a", "BigIntroSection", { titleLook: "strips", touchInk }))![1];
    expect([strips("#ffee00"), strips("#101080")]).toEqual(["#000000", "#ffffff"]);
    // A title with two colours sets see-through letters on itself.
    expect(finishingCss("a", "ImageWithTextSection", { titleLook: "strips", headingGradientFrom: "#ffee00", headingGradientTo: "#ff0000" })).toContain("text-fill-color:#000000!important");
  });
  it("cut letters out of a colour they can be read on, over a photo too", () => {
    const letters = (type: string, s: any, on = {}) => /text-fill-color:([^;!}]+)/.exec(finishingCss("a", type, { titleLook: "strips", ...s }, on))![1];
    const cream = { words: "#1a1a1a" };
    expect(letters("PhotoOpeningSection", {}, cream)).toBe("black");
    expect(letters("BigIntroSection", { bgImageUrl: "x.jpg", headingColor: "#ffffff" }, cream)).toBe("#000000");
    expect(letters("BigIntroSection", { bgGradientFrom: "#eeeeee", bgGradientTo: "#dddddd" }, cream)).toBe("#ffffff");
    expect(letters("BigIntroSection", {}, cream)).toBe("var(--bg-color)");
  });
  it("leave a picture that follows the text where its layout put it, and a sticky part on top", () => {
    expect(finishingCss("a", "PageContentSection", { pageLayout: "side", photoTouch: "tape" })).toContain(":where(#section-a .pl-picture){position:relative}");
    expect(sectionMotionCss("a", { sticky: true }, true)).toContain("z-index:32");
  });
  it("are offered only where they would do something", () => {
    expect(hasTitle("MarqueeSection")).toBe(false);
    expect(touchFits("photoTouch", "PageContentSection", { pageLayout: "poster" })).toBe(true);
    expect(touchFits("photoTouch", "PageContentSection", { pageLayout: "columns" })).toBe(false);
    expect(touchFits("dotGround", "HeroSection")).toBe(false);
    expect(usesInk("BigIntroSection", { titleLook: "outline" })).toBe(false);
    expect(touchFits("touchInk", "GallerySection", { photoTouch: "tape" })).toBe(true);
  });
});
