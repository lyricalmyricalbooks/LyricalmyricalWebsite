import { describe, expect, it } from "vitest";
import { MARKET_HEADER_CSS, SHELF_HEADER_CSS } from "./headerLayout";
import { headerSearchLook, SEARCH_BOX_CSS } from "./headerPieces";

describe("the search box in the header", () => {
  it("never hides or restyles the box of the two search-box layouts, which come first in the page", () => {
    const boxRules = SEARCH_BOX_CSS.split("}").filter(r => /\.fm-hdr-searchbox[^,]*\{/.test(r) && !r.includes(`"rail"`));
    expect(boxRules.length).toBeGreaterThan(3);
    for (const rule of boxRules) expect(rule).toMatch(/:not\(\[data-hdr-layout="market"\]\):not\(\[data-hdr-layout="shelf"\]\)/);
    for (const css of [MARKET_HEADER_CSS, SHELF_HEADER_CSS]) expect(css).toContain(".fm-hdr-searchbox{display:flex;");
  });
  it("shows what each layout always drew until the owner picks", () => {
    expect(headerSearchLook({ headerLayout: "market" })).toBe("box");
    expect(headerSearchLook({ headerLayout: "shelf" })).toBe("box");
    expect(headerSearchLook({ headerLayout: "modern", headerActionsAsWords: true })).toBe("word");
    expect(headerSearchLook({ headerLayout: "market", headerSearch: "icon" })).toBe("icon");
  });
});
