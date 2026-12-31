// The right-click menu offers each part's own layouts as pictures, with the one in use marked.
import { describe, expect, it } from "vitest";
import { FOOTER_TILES } from "./footerPanel";
import { HEADER_TILES } from "./headerPanel";
import { layoutPicks } from "./layoutPictures";
import { SHOP_LAYOUTS } from "./shopPanel";

describe("layouts in the right-click menu", () => {
  it("offers the same ones as the panels, for the page that is open", () => {
    expect(layoutPicks("header", {}, "heroPage", [])?.picks.length).toBe(HEADER_TILES.length);
    expect(layoutPicks("footer", {}, "heroPage", [])?.picks.length).toBe(FOOTER_TILES.length);
    expect(layoutPicks("page", {}, "storefront", [])?.picks.length).toBe(SHOP_LAYOUTS.length);
    expect(layoutPicks("page", {}, "productPage", [])?.title).toBe("Book page layout");
    expect(layoutPicks("page", {}, "artistPage", [])?.title).toBe("Page layout");
    expect(layoutPicks("page", {}, "cartPage", [])).toBeNull();
  });
  it("marks one, and picking another moves the mark", () => {
    for (const [part, surface] of [["header", "heroPage"], ["footer", "heroPage"], ["page", "storefront"], ["page", "productPage"], ["page", "artistPage"]] as const) {
      const menu = layoutPicks(part, {}, surface, [])!, on = menu.picks.filter(p => p.on), other = menu.picks.find(p => !p.on && !p.needsPages)!;
      expect(on.length, menu.title).toBe(1);
      expect(new Set(menu.picks.map(p => p.id)).size, menu.title).toBe(menu.picks.length);
      const next = layoutPicks(part, other.write({}), surface, [])!;
      expect(next.picks.filter(p => p.on).map(p => p.id), menu.title).toEqual([other.id]);
    }
  });
});
