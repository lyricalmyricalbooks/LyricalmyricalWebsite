import { describe, expect, it } from "vitest";
import { buildNavItems, headerNav, intoWholeOrder, navWord, splitNavigation, withShopLink } from "./navItems";

const categories = [
  { id: "cups", name: "Cups", showInNav: true },
  { id: "small", name: "Small cups", parentId: "cups", showInNav: true },
  { id: "bowls", name: "Bowls", showInNav: true },
];
const pages = [
  { id: "about", slug: "about", title: "About", status: "published", showInNav: true },
  { id: "history", slug: "history", title: "History", status: "published", showInNav: true },
];
const menus = { header: [{ id: "x", label: "Studio visits", type: "url", value: "https://visits.example" }] };
const names = (list: any[]) => list.map((i) => i.label);

describe("the menu as one list", () => {
  it("draws exactly what it drew before until the owner edits the list", () => {
    for (const navShopLink of [undefined, "link", "menu"]) {
      const design = { categories, menus, navShopLink, navOrder: ["page:about", "cat:bowls"] };
      const groups = splitNavigation(buildNavItems(categories, pages, design.navOrder), design);
      expect(headerNav(design, categories, pages, "Shop")).toEqual({ primary: withShopLink(groups.primary, design, "Shop"), secondary: groups.secondary });
    }
  });

  it("puts the Shop link and the owner's own links among the rest, in their order", () => {
    const design = { navOneList: true, menus, navShopLink: "link", secondaryNavKeys: [], navOrder: ["page:about", "menu:x", "shop", "cat:bowls", "cat:cups"] };
    const { primary } = headerNav(design, categories, pages, "Shop");
    // History is new since the owner arranged the list: it comes at the end.
    expect(names(primary)).toEqual(["About", "Studio visits", "Shop", "Bowls", "Cups", "History"]);
    expect(primary[1]).toMatchObject({ kind: "own", to: "https://visits.example" });
  });

  it("renames and hides links without touching the page or the category", () => {
    const design = { navOneList: true, secondaryNavKeys: [], navLinkOverrides: { "cat:cups": { label: "Mugs" }, "cat:small": { label: "Little ones" }, "page:about": { label: "Who we are" }, "page:history": { hidden: true }, "cat:bowls": { hidden: true } } };
    const { primary } = headerNav(design, categories, pages, "Shop");
    expect(names(primary)).toEqual(["Mugs", "Who we are"]);
    // Addresses and picks still go by the category's own name.
    expect((primary[0] as any).category.name).toBe("Cups");
    expect((primary[0] as any).children.map((c: any) => [c.name, navWord(c)])).toEqual([["Small cups", "Little ones"]]);
  });

  it("keeps the categories under Shop, with their own words, and leaves hidden ones out", () => {
    const design = { navOneList: true, navShopLink: "menu", secondaryNavKeys: [], navLinkOverrides: { "cat:cups": { label: "Mugs" }, "cat:bowls": { hidden: true } } };
    const { primary } = headerNav(design, categories, pages, "Shop");
    expect(names(primary)).toEqual(["Shop", "About", "History"]);
    expect((primary[0] as any).children.map(navWord)).toEqual(["Mugs"]);
  });

  it("the older order lists move only their own links", () => {
    const design = { navOneList: true, navOrder: ["menu:x", "page:about", "shop", "cat:bowls", "cat:cups"] };
    expect(intoWholeOrder(design, ["cat:cups", "page:about", "cat:bowls", "page:new"])).toEqual(["menu:x", "cat:cups", "shop", "page:about", "cat:bowls", "page:new"]);
    expect(intoWholeOrder({ navOrder: ["menu:x"] }, ["cat:cups"])).toEqual(["cat:cups"]);
  });

  it("the publisher row still follows the owner's choice", () => {
    const design = { navOneList: true, secondaryNavKeys: ["page:history"] };
    expect(names(headerNav(design, categories, pages, "Shop").secondary)).toEqual(["History"]);
  });
});
