// What each choice in Studio › Parts › Footer writes, and that the footer already there survives its first change.
import { describe, expect, it } from "vitest";
import { footerLinkGroups, namedGroups } from "../../features/site/footerNavigation";
import {
  addableFooterLinks, dotsOn, footerColours, setDots, showSignupHere, writeFooterColours, addableFooterPieces, addFooterLink, addGroup, editFooterLink, findFooterLink, FOOTER_TILES, footerGroupRows, footerLook, footerParentView, footerPieces, footerPieceShown, footerPieceSpot, placeFooterPiece,
  footerTile, footerViewOf, moveGroup, moveToGroup, nameGroup, pickFooterTile, removeFooterLink, removeGroup, reorderFooterLinks, setSignupPlace, toggleFooterPiece,
} from "./footerPanel";
import { newMenuItem } from "../../features/site/storeMenu";
import { THEME_LIBRARY } from "./themeLibrary";

const pages = [
  { id: "p1", title: "About", slug: "about", status: "published", showInNav: true },
  { id: "p2", title: "Press", slug: "press", status: "published", showInNav: true },
] as any[];
const settings = { info: { name: "Tern", email: "owner@example.com" }, policies: { returns: "Thirty days." } } as any;
const base = { categories: [{ id: "zines", name: "Zines" }], storefront: {} } as any;
const ctx = { settings, pages };
/** The links as the shop draws them. */
const drawn = (d: any, s = settings, p = pages) => footerLinkGroups({ ...s, design: d }, p).map(g => g.items.map(i => i.label));
const rows = (d: any) => footerGroupRows(d, settings, pages).map(g => g.links.map(l => l.label));
const idOf = (d: any, label: string) => footerGroupRows(d, settings, pages).flatMap(g => g.links).find(l => l.label === label)!.id;

describe("layouts", () => {
  it("each picture picks a layout that then reads as that picture", () => {
    for (const { id } of FOOTER_TILES) expect(footerTile(pickFooterTile(base, id))).toBe(id);
  });
  it("the big name reaches from edge to edge, unless the owner had sized it, and leaves nothing behind", () => {
    const big = pickFooterTile(base, "wordmark");
    expect(big.storefront.footerNameFit ?? big.footerNameFit).toBe(true);
    expect(footerLook(pickFooterTile(big, "")).footerNameFit).toBeUndefined();
    expect(footerLook(pickFooterTile({ ...base, footerGiantSize: 60 }, "wordmark")).footerNameFit).toBeUndefined();
  });
  it("a sign-up shown for one layout goes away with it; one the owner chose stays", () => {
    const hidden = { ...base, hideNewsletter: true };
    const shown = showSignupHere(pickFooterTile(hidden, "card"));
    expect(footerPieceShown(shown, settings, "signup")).toBe(true);
    expect(footerPieceShown(pickFooterTile(shown, "tiles"), settings, "signup")).toBe(true);
    const back = pickFooterTile(shown, "");
    expect(footerPieceShown(back, settings, "signup")).toBe(false);
    expect(back.footerBefore).toBeUndefined();
    expect(footerPieceShown(pickFooterTile(setSignupPlace(shown, true), ""), settings, "signup")).toBe(true);
  });
  it("every look opens on one of the pictures, and picking it again changes nothing", () => {
    for (const theme of THEME_LIBRARY) {
      const design: any = { ...(theme as any).global, storefront: (theme as any).storefront || {} };
      expect(FOOTER_TILES.map(t => t.id), theme.id).toContain(footerTile(design));
      expect(pickFooterTile(design, footerTile(design))).toBe(design);
    }
  });
});

describe("the rising dots and the colours", () => {
  const dots = { ...base, themeLibraryPreset: "lyricalmyrical-riso-noir", footerAccentColor: "#e21d1d" } as any;
  it("switches them on and off, and back to how the look has them without a trace", () => {
    expect([dotsOn(base), dotsOn(dots)]).toEqual([false, true]);
    expect(dotsOn(setDots(dots, false))).toBe(false);
    expect(footerLook(setDots(setDots(dots, false), true)).footerHalftone).toBeUndefined();
    expect(dotsOn(setDots(base, true))).toBe(true);
  });
  it("shows the dots' ink as the footer's own colours, and brings it back after another set was tried", () => {
    const now = footerColours(dots);
    expect(now.background).toMatch(/^#/);
    const soft = writeFooterColours(dots, { scheme: "scheme-soft" }, []);
    expect(footerColours(soft).scheme).toBe("scheme-soft");
    expect(footerColours(soft).own).toMatchObject({ background: now.background, text: now.text });
  });
});

describe("pieces", () => {
  it("adds a piece and takes it out again", () => {
    for (const id of addableFooterPieces(base, settings).filter(i => i !== "social")) {
      const on = toggleFooterPiece(base, id, true);
      expect(footerPieceShown(on, settings, id), id).toBe(true);
      expect(footerPieces(on, settings, 0).map(r => r.id), id).toContain(id);
      expect(footerPieceShown(toggleFooterPiece(on, id, false), settings, id), id).toBe(false);
    }
  });
  it("hides the name, the links and the policies", () => {
    for (const id of ["brand", "links", "policies", "signup"] as const) expect(footerPieceShown(toggleFooterPiece(base, id, false), settings, id), id).toBe(false);
  });
});

describe("links", () => {
  it("lists exactly what the footer draws, before and after the first change", () => {
    for (const d of [base, { ...base, menus: { footer: [newMenuItem({ label: "Fairs", type: "url", value: "/fairs" })] } }]) {
      expect(rows(d).filter(g => g.length)).toEqual(drawn(d));
      expect(drawn(moveGroup(d, ctx, "nobody", 1))).toEqual(drawn(d));
      const touched = editFooterLink(d, ctx, "nobody", {});
      expect(namedGroups(touched)).toBeTruthy();
      expect(drawn(touched)).toEqual(drawn(d));
    }
  });
  it("keeps the older single column (which StoreFooter draws itself) as one group", () => {
    const d = { ...base, storefront: { footerNavigationLayout: "columns" } }, touched = editFooterLink(d, ctx, "nobody", {});
    expect(rows(d)).toHaveLength(1);
    expect(drawn(touched)).toEqual(rows(d));
    expect(rows(touched)).toEqual(rows(d));
  });
  it("renames, moves, takes out and brings back a page's link", () => {
    const about = idOf(base, "About");
    let d = editFooterLink(base, ctx, about, { label: "Our story" });
    expect(drawn(d).flat()).toContain("Our story");
    d = moveToGroup(d, ctx, about, "connect");
    expect(drawn(d)[2].at(-1)).toBe("Our story");
    d = removeFooterLink(d, ctx, about);
    expect(drawn(d).flat()).not.toContain("Our story");
    const back = addableFooterLinks(d, settings, pages).find(o => o.label === "Our story")!;
    d = addFooterLink(d, ctx, "explore", back.item);
    expect(drawn(d)[1].at(-1)).toBe("Our story");
  });
  it("follows a page that is renamed, and shows a page published later", () => {
    const d = moveToGroup(base, ctx, idOf(base, "Press"), "connect");
    const later = [{ ...pages[0], title: "Who we are" }, pages[1], { id: "p3", title: "Stockists", slug: "stockists", status: "published", showInNav: true }];
    expect(drawn(d, settings, later).flat()).toEqual(expect.arrayContaining(["Who we are", "Stockists"]));
  });
  it("drags across groups", () => {
    const flat = footerGroupRows(base, settings, pages).flatMap(g => g.links.map(l => ({ group: g.id, id: l.id })));
    const first = flat[0].id;
    const d = reorderFooterLinks(base, ctx, [...flat.slice(1), { group: "connect", id: first }]);
    expect(footerGroupRows(d, settings, pages)[2].links.at(-1)?.id).toBe(first);
  });
  it("adds, names, moves and takes out a group; a group without links isn't drawn", () => {
    const { design, id } = addGroup(base, ctx, "New group");
    expect(drawn(design)).toEqual(drawn(base));
    let d = addFooterLink(nameGroup(design, ctx, id, "Visit"), ctx, id, newMenuItem({ label: "Open days", type: "url", value: "/days" }));
    for (let i = 0; i < 3; i++) d = moveGroup(d, ctx, id, -1);
    expect(footerLinkGroups({ ...settings, design: d }, pages)[0]).toMatchObject({ heading: "Visit" });
    expect(drawn(d)[0]).toEqual(["Open days"]);
    expect(drawn(removeGroup(d, ctx, id))).toEqual(drawn(base));
  });
  it("keeps the Bookshops link a menu of the owner's own has always had", () => {
    const d = { ...base, menus: { footer: [newMenuItem({ label: "Fairs", type: "url", value: "/fairs" })] } };
    expect(drawn(d).flat()).toContain("Bookshops");
    expect(drawn(editFooterLink(d, ctx, "nobody", {})).flat()).toContain("Bookshops");
  });
  it("puts a link under another", () => {
    const own = newMenuItem({ label: "Visit", type: "url", value: "/visit" }), child = newMenuItem({ label: "Parking", type: "url", value: "/parking" });
    const d = addFooterLink(addFooterLink(base, ctx, "explore", own), ctx, "explore", child, own.id);
    const groups = footerGroupRows(d, settings, pages);
    expect(findFooterLink(groups, child.id)?.parent?.id).toBe(own.id);
    expect(footerParentView(`link:${child.id}`, groups)).toBe(`link:${own.id}`);
    expect(footerParentView(`link:${own.id}`, groups)).toBe("links");
  });
  it("offers a category once, and not the ones already there", () => {
    const base = { categories: [{ id: "zines", name: "Zines" }], storefront: {}, showFooterCollections: false } as any;
    const offered = addableFooterLinks(base, settings, pages).filter(o => o.label === "Zines");
    expect(offered).toHaveLength(1);
    expect(addableFooterLinks(addFooterLink(base, ctx, "explore", offered[0].item), settings, pages).some(o => o.label === "Zines")).toBe(false);
  });
});

it("a click on a part of the footer opens that part", () => {
  expect(footerViewOf({ label: "Footer brand" })).toBe("brand");
  expect(footerViewOf({ label: "Footer", footerView: "links" })).toBe("links");
  expect(footerViewOf({ label: "Header" })).toBeNull();
});

describe("where the bottom line's pieces sit", () => {
  it("reads as the layout draws it until the owner moves one", () => {
    expect([footerPieceSpot(base, "small"), footerPieceSpot(base, "payment"), footerPieceSpot(base, "links")]).toEqual(["left", "right", null]);
    expect(footerPieceSpot(pickFooterTile(base, "centred"), "small")).toBe("middle");
  });
  it("moves only that piece, and icons under the name come down to the line", () => {
    const d = placeFooterPiece(base, "payment", "middle");
    expect([footerPieceSpot(d, "payment"), footerPieceSpot(d, "small")]).toEqual(["middle", "left"]);
    const brand = { ...base, storefront: { footerSocialPlace: "brand" } };
    expect(footerPieceSpot(brand, "social")).toBe("");
    expect(footerPieceSpot(placeFooterPiece(brand, "social", "left"), "social")).toBe("left");
  });
});
