// Which menu links lead to a page, category or book, as Studio's pages and the admin's Design page read them.
import { describe, expect, it } from "vitest";
import { parseStudioLocation, studioHash } from "../../lib/studioLocation";
import { editFooterLink, findFooterLink, footerGroupRows } from "./footerPanel";
import { leadsTo, linksTo, menuPlaces, menuRowsFor, menuWords } from "./menuPlaces";

const pages = [
  { id: "p1", title: "About", slug: "about", status: "published", showInNav: true },
  { id: "p2", title: "Stockists", slug: "stockists", status: "published", showInNav: false, showInFooter: true },
  { id: "p3", title: "Plans", slug: "plans", status: "draft", showInNav: true },
] as any[];
const design = {
  categories: [{ id: "zines", name: "Zines", showInNav: true }],
  storefront: { catalogLayoutStyle: "modern", navShopLink: "menu" },
  menus: { header: [{ id: "m1", label: "Small things", type: "url", value: "/collections/zines", children: [{ id: "m2", label: "The Salt Road", type: "url", value: "/books/salt-road" }] }] },
};
const shop = { design, settings: {}, pages };
const places = menuPlaces(shop);

describe("the website's menus", () => {
  it("finds the links to one address in both menus, whoever made them", () => {
    expect(menuWords(linksTo(places, "/page/about"))).toBe("In header & footer");
    expect(menuWords(linksTo(places, "/page/stockists"))).toBe("In the footer");
    expect(linksTo(places, "/collections/zines").some((l) => l.key === "menu:m1")).toBe(true);
    expect(linksTo(places, "/books/salt-road/").map((l) => l.key)).toEqual(["menu:m2"]);
    expect(linksTo(places, "/page/nowhere")).toEqual([]);
  });
  it("keeps a hidden menu's links, and says the menu is hidden", () => {
    const hidden = { ...shop, design: { ...design, storefront: { ...design.storefront, hideFooterLinks: true, hideMenuLinks: true } } }, all = menuPlaces(hidden);
    expect(all.length).toBe(places.length);
    expect(menuWords(linksTo(all, "/page/about"))).toBe("Not in menus");
    expect(menuRowsFor(hidden).map((m) => m.links)).toEqual(["Hidden on your website", "Hidden on your website"]);
  });
  it("gives an older footer's links the same key every time, so a link found here opens and changes in its panel", () => {
    const older = { ...design, menus: { footer: [{ id: "footer-page-p1", label: "Our story", type: "page", value: "about" }] } } as any;
    const link = linksTo(menuPlaces({ design: older, settings: {}, pages }), "/page/about").find((l) => l.at === "bottom" && l.label === "Our story")!;
    expect(findFooterLink(footerGroupRows(older, {}, pages), link.key)?.row.label).toBe("Our story");
    const changed = editFooterLink(older, { settings: {}, pages }, link.key, { label: "About the press" });
    expect(findFooterLink(footerGroupRows(changed, {}, pages), link.key)?.row.label).toBe("About the press");
  });
  it("names each menu's links for the Design page, without pages still being written", () => {
    const [top, bottom] = menuRowsFor(shop);
    expect(top.links).toContain("About");
    expect(top.links).not.toContain("Plans");
    expect(bottom.links).toMatch(/About and \d more$/);
  });
  it("knows what a link leads to", () => {
    const kept = { pages, categories: ["zines"], bookId: (slug: string) => (slug === "salt-road" ? "b1" : undefined) };
    expect(leadsTo("/page/about#team", kept)).toEqual({ kind: "page", slug: "about" });
    expect(leadsTo("/collections/zines", kept)).toEqual({ kind: "category", slug: "zines" });
    expect(leadsTo("/books/salt-road", kept)).toEqual({ kind: "book", slug: "salt-road", id: "b1" });
    expect(leadsTo("/artists", kept)).toEqual({ kind: "own", templateId: "artistsPage" });
    for (const to of ["/page/gone", "/books/gone", "https://example.com/page/about", "//example.com", "mailto:owner@example.com", "#"]) expect(leadsTo(to, kept)).toBeNull();
  });
  it("travels in a link to Studio, and nothing but the shop's own addresses does", () => {
    for (const menu of ["top", "bottom:/page/about", "top:/collections/zines"] as const) expect(parseStudioLocation(studioHash({ menu }))).toMatchObject({ menu, leftTab: "sections" });
    for (const bad of ["left", "top:https://example.com", "top:about", "top:/a b"]) expect(parseStudioLocation(`#designer?m=${encodeURIComponent(bad)}`)?.menu).toBeUndefined();
  });
});
