import { describe, expect, it } from "vitest";
import { googleFontHref } from "./fonts";
import { ownFontsCss } from "./ownFonts";
import { storefrontOverridesCss } from "./StorefrontOverrides";

const name = "Brandon Grotesque (yours)";
const design = { headingFont: name, ownFonts: [{ name, files: [{ url: "https://files.example/b.woff2", weight: "700" }, { url: "https://files.example/i.woff2", weight: "400", italic: true }] }] };

describe("the shop's own fonts", () => {
  it("are drawn from their own files on every page, and Google is never asked for them", () => {
    const css = storefrontOverridesCss(design);
    expect(css).toContain(`@font-face{font-family:'${name}';src:url("https://files.example/b.woff2");font-weight:700;font-style:normal;font-display:swap;}`);
    expect(css).toContain("font-style:italic");
    expect(googleFontHref(name)).not.toContain("google");
    expect(googleFontHref("Inter")).toContain("fonts.googleapis.com");
  });
  it("a website without one gets nothing extra, and a broken address never reaches the page", () => {
    expect(ownFontsCss({})).toBe("");
    expect(ownFontsCss({ ownFonts: [{ name, files: [{ url: 'https://x.example/a"}body{display:none', weight: "400" }] }] })).toBe("");
  });
});
