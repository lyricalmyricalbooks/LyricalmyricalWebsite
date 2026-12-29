import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { breakableTitle, phoneTitleFitCss } from "./titleBreaks";
import { soldOutHeartStyle } from "./SoldOutBadge";
import { phoneHeaderCss, tabletHeaderCss } from "./phoneHeader";

describe("long titles on narrow screens", () => {
  it("may break after an underscore or slash, and keeps the words as written", () => {
    const html = renderToStaticMarkup(<h3>{breakableTitle("Sistema_non_autorizzato")}</h3>);
    expect(html).toBe("<h3>Sistema_<wbr/>non_<wbr/>autorizzato</h3>");
    expect(html.replace(/<[^>]+>/g, "")).toBe("Sistema_non_autorizzato");
    expect(renderToStaticMarkup(<>{breakableTitle("Non_autorizzato", "capitalize")}</>)).toBe('Non_<wbr/><span style="text-transform:none">autorizzato</span>');
    expect(breakableTitle("The Hound")).toBe("The Hound");
    expect(breakableTitle(undefined)).toBe("");
  });
  it("shrinks a phone page title only when its longest word needs it", () => {
    expect(phoneTitleFitCss("h1", "Photographers and artists", "md")).toContain("min(36px, calc((100vw - 48px) / 10.4))");
    expect(phoneTitleFitCss("h1", "Artists", "md")).toBe("");
    expect(phoneTitleFitCss("h1", "Photographers", "md", 54)).toContain("min(54px,");
  });
});

describe("shop cards on phones", () => {
  it("moves the wishlist heart below a Sold out badge in the same corner only", () => {
    expect(soldOutHeartStyle({ soldOutBadgePosition: "top-right", soldOutBadgeSize: 17 })).toEqual({ top: 50 });
    expect(soldOutHeartStyle({ soldOutBadgePosition: "top-left" })).toBeUndefined();
    expect(soldOutHeartStyle({})).toBeUndefined();
    expect(soldOutHeartStyle({ soldOutBadgeStyle: "band", soldOutBadgePosition: "top-right" })).toBeUndefined();
  });
  it("keeps a large text logo clear of the header icons on tablets", () => {
    expect(tabletHeaderCss({ wordmarkStyle: "two-part", wordmarkSize: 3.1 })).toContain("font-size:min(3.1rem,4.4vw)");
    expect(tabletHeaderCss({ logoUrl: "x" })).not.toContain("font-size");
  });
  it("shows a long announcement in full", () => {
    expect(phoneHeaderCss({}).split("}")[0]).not.toMatch(/nowrap|ellipsis/);
  });
});
