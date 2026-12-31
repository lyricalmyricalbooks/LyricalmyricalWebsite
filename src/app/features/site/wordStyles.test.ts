// The look of single words, set from the bar above them in Studio.
import { describe, expect, it } from "vitest";
import { mergeWordStyle, siteWordsCss, wordScale, wordStyleCss } from "./wordStyles";

describe("the look of words", () => {
  it("draws nothing until something is chosen", () => {
    expect(siteWordsCss({})).toBe("");
    expect(wordStyleCss("s1", { title: "Hello" })).toBe("");
    expect(mergeWordStyle(undefined, "footerAbout", { size: "M", bold: null, color: null })).toBeUndefined();
  });
  it("styles the shop's own words wherever they are, and keeps the biggest sizes on a phone's screen", () => {
    const css = siteWordsCss({ siteWords: { footerAbout: { size: "XXL", italic: true, color: "accent" } } });
    expect(css).toContain('[data-studio-copy="footerAbout"]');
    expect(css).toMatch(/zoom:2\.2!important;font-style:italic!important;color:var\(--accent\)!important/);
    expect(css).toMatch(/@media [^{]+\{[^{]+\{zoom:1\.3!important\}\}/);
  });
  it("lets phones have a size of their own", () => {
    expect([wordScale("L"), wordScale("L", undefined, true), wordScale("L", "S", true), wordScale("XL", "XL", true)]).toEqual(["1.3", undefined, "0.8", "1.7"]);
  });
  it("keeps a card's words apart from the section's own", () => {
    const css = wordStyleCss("s1", { wordStyles: { title: { bold: true } }, cards: [{ id: "c1", wordStyles: { title: { bold: false } } }] });
    expect(css).toContain(":not([data-fm-block] ");
    expect(css).toMatch(/\[data-fm-block="c1"\][^{]*\{font-weight:400!important\}/);
  });
  it("never lets a saved value write anything but a colour, a size or a style", () => {
    const css = siteWordsCss({ siteWords: { a: { color: "red}body{display:none", size: "9", italic: "x" }, "b]{}": { bold: true } } });
    expect(css).toBe("");
    expect(mergeWordStyle({ a: { bold: true } }, "a", { color: "url(x)", size: "L" })).toEqual({ a: { bold: true, size: "L" } });
  });
  it("goes back to nothing when the last choice is taken off", () => {
    expect(mergeWordStyle({ a: { bold: true } }, "a", { bold: null })).toBeUndefined();
    expect(mergeWordStyle({ a: { bold: true }, b: { italic: true } }, "a", { bold: null })).toEqual({ b: { italic: true } });
  });
});
