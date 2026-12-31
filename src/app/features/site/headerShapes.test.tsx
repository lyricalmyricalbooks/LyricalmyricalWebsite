// The six headers of 30 December 2026: which links each one draws, its colours, and that each really renders in the shop's header.
import { beforeAll, describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { HEADER_LAYOUTS, HEADER_SHAPES, headerShape } from "./headerLayout";
import { linkTone, shapeLinks, shapeLinkStyle, shapeVars } from "./headerShapes";
import { boxesRowMin, headerLine, headerNameScale, headerShapeCss, shopAndRest } from "./headerShapeParts";
import { loadFrameShapes } from "./frameShapes";
import { headerNav } from "./navItems";
import { StoreHeader } from "./StoreHeader";
import { CartProvider } from "../../CartContext";
import { CurrencyProvider } from "../../CurrencyContext";

const categories = [
  { id: "mugs", name: "Mugs", showInNav: true }, { id: "tall", name: "Tall mugs", parentId: "mugs", showInNav: true },
  { id: "bowls", name: "Bowls", showInNav: true, bandColor: "#1d6040" }, { id: "seconds", name: "Seconds", showInNav: false },
];
const pages = [{ id: "p1", title: "About", slug: "about", status: "published", showInNav: true }] as any[];
const design: any = { navShopLink: "menu", navOrder: [] };
const groups = headerNav({ ...design }, categories, pages, "Shop");
const names = (items: any[]) => items.map((i) => i.label);

describe("which links", () => {
  it("boxes, tabs and the noticeboard open the Shop menu into its categories; the others keep the menu", () => {
    for (const shape of ["boxes", "tabs", "notice"] as const) {
      const all = names(shapeLinks(shape, design, groups, categories));
      expect(all, shape).toEqual(expect.arrayContaining(["Mugs", "Bowls", "About"]));
      expect(all, shape).not.toContain("Seconds");
    }
    for (const shape of ["giant", "islands", "dock"] as const) expect(names(shapeLinks(shape, design, groups, categories)), shape).not.toContain("Mugs");
  });
  it("keeps links from the small row and from an older Header menu, and never doubles them once there is one list", () => {
    const older = { ...design, menus: { header: [{ id: "m1", label: "Journal", type: "url", value: "/page/journal", mega: true }] } };
    const items = shapeLinks("dock", older, groups, categories);
    expect(names(items)).toContain("Journal");
    expect((items.find((i) => i.label === "Journal") as any).item.mega).toBe(false);
    expect(names(shapeLinks("dock", { ...older, navOneList: true }, groups, categories)).filter((n) => n === "Journal").length).toBeLessThan(2);
  });
  it("keeps what the owner changed about a subcategory", () => {
    const kids = (over: any) => { const d = { ...design, navOneList: true, navLinkOverrides: { "cat:tall": over } };
      const mugs: any = shapeLinks("boxes", d, headerNav(d, categories, pages, "Shop"), categories).find((i) => i.key === "cat:mugs"); return mugs.children.map((k: any) => k.navLabel || k.name); };
    expect(kids({})).toEqual(["Tall mugs"]);
    expect(kids({ label: "Tall ones" })).toEqual(["Tall ones"]);
    expect(kids({ hidden: true })).toEqual([]);
    const photos = { ...design, navOneList: true, navLinkOverrides: { "cat:mugs": { photos: true } } };
    expect((shapeLinks("boxes", photos, headerNav(photos, categories, pages, "Shop"), categories).find((i) => i.key === "cat:mugs") as any).photos).toBe(true);
    expect(kids({ phoneOnly: true })).toEqual([]);
  });
  it("gives the list under a coloured box the header's words, not the box's", () => {
    const style: any = shapeLinkStyle({}, false, "ink", { colour: "navy", ink: "white" } as any);
    expect([style.color, style["--fm-list-ink"]]).toEqual(["white", "ink"]);
    expect((shapeLinkStyle({}, false, "ink") as any)["--fm-list-ink"]).toBeUndefined();
  });
  it("sorts what is for sale from the rest", () => {
    const { shop, rest } = shopAndRest(shapeLinks("notice", design, groups, categories));
    expect(names(shop)).toContain("Mugs");
    expect(names(rest)).toEqual(["About"]);
  });
});

describe("colours and sizes", () => {
  it("gives each category its own colour from the website's four, and none when that is off", () => {
    const own = { ...design, categories, categoryColor1: "#1d6040" };
    const [mugs, bowls] = shapeLinks("boxes", own, groups, categories).filter((i) => i.kind === "category");
    expect(linkTone("boxes", own, mugs, false)?.colour).toBe("#1d6040");
    expect(linkTone("boxes", own, bowls, false)?.colour).not.toBe("#1d6040");
    expect(linkTone("boxes", { ...own, headerCategoryColours: false }, mugs, false)).toBeUndefined();
    expect(linkTone("islands", own, mugs, false)).toBeUndefined();
    expect(linkTone("tabs", own, mugs, true)?.colour).toBe("#1d6040");
  });
  it("never lets the bag's button vanish into the bottom bar", () => {
    const vars: any = shapeVars({ shape: "dock", design: {}, bg: "#ffffff", ink: "#111111", line: "#111111", hair: "#eeeeee", button: { bg: "#111111", ink: "#ffffff", radius: 0 } });
    expect(vars["--hx-bar"]).toBe("#111111");
    expect(vars["--hx-btn"]).toBe("#ffffff");
  });
  it("keeps the name's width inside its limits", () => {
    expect(headerNameScale({})).toBe(1);
    expect(headerNameScale({ headerNameWidth: 5 })).toBe(0.4);
    expect(headerNameScale({ headerNameWidth: 400 })).toBe(1);
  });
  it("Boxes asks for a wider page before it puts more words in one row", () => {
    const few = boxesRowMin({}, "Osler", [{ label: "Shop" }] as any), many = boxesRowMin({ headerSearch: "box" }, "Marchmount Bread", ["Shop", "Bread", "Buns and pastries", "Tarts and cakes", "Pantry", "About", "Contact"].map((label) => ({ label })) as any);
    expect(few).toBe(1024);
    expect(many).toBeGreaterThan(1280);
    expect(headerShapeCss("boxes", many)).toContain(`max-width:${many - 0.02}px`);
  });
  it("says the owner's own line, never the sample one", () => {
    expect(headerLine({})).toBe("");
    expect(headerLine({ copy: { footerAbout: "Oil from one hill." } })).toBe("Oil from one hill.");
    expect(headerLine({ copy: { footerAbout: "Oil from one hill.", headerLine: "Open all week" } })).toBe("Open all week");
  });
});

describe("in the shop's header", () => {
  beforeAll(() => loadFrameShapes({ headerLayout: "giant", footerDesign: "boxes" }));
  const draw = (headerLayout: string, more: any = {}, at = "/") => renderToStaticMarkup(h(MemoryRouter, { initialEntries: [at] }, h(CurrencyProvider, null, h(CartProvider, null, h(StoreHeader, {
    design: { categories, storefront: { ...design, headerLayout, siteName: "Osler", ...more } }, settings: {}, pages, books: [] } as any)))));
  it("all six are layouts of their own", () => {
    for (const shape of HEADER_SHAPES) { expect(HEADER_LAYOUTS as readonly string[]).toContain(shape); expect(headerShape(shape as any)).toBe(shape); }
    expect(headerShape("split" as any)).toBeFalsy();
  });
  it("each draws one header with a name, every link and a bag", () => {
    for (const shape of HEADER_SHAPES) {
      const html = draw(shape);
      expect(html.match(/<header/g)?.length, shape).toBe(1);
      expect(html, shape).toContain(`data-hdr-layout="${shape}"`);
      expect(html, shape).toContain("fm-hx-bag");
      expect(html, shape).toContain("About");
    }
    expect(draw("split")).not.toContain("fm-hx");
  });
  it("Edge to edge keeps its big name for the home page when the owner says so", () => {
    const home = { headerNameHomeOnly: true };
    expect(draw("giant", {}, "/page/about")).toContain('class="fm-hx-giant"');
    for (const at of ["/"]) expect(draw("giant", home, at), at).toContain('class="fm-hx-giant"');
    const inside = draw("giant", home, "/page/about");
    expect(inside).not.toContain('class="fm-hx-giant"');
    expect(inside).toContain("data-hdr-past");
  });
  it("only a tab takes a tab's colours: the open link in the small row keeps the header's", () => {
    const link = (at: string, words: string) => draw("tabs", {}, at).match(new RegExp(`<a[^>]*aria-current="page"[^>]*>${words}`))?.[0] || "";
    expect(link("/page/about", "About")).not.toBe("");
    expect(draw("tabs", {}, "/page/about")).not.toMatch(/<a[^>]*--on-accent[^>]*>About/);
    expect(draw("tabs", {}, "/collections/all")).toMatch(/<a[^>]*style="[^"]*--on-accent[^>]*>Shop/);
  });
  it("every layout leaves phones a menu, whichever way of showing it was picked before", () => {
    for (const layout of HEADER_LAYOUTS) for (const mobileNavStyle of ["tabs", "menu", "icon"]) expect(draw(layout, { mobileNavStyle }), `${layout} ${mobileNavStyle}`).toMatch(/data-ga-menu="phone"|fm-hx/);
  });
});
