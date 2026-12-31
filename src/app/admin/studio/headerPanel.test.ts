// What each choice in Studio › Header and menu writes, and that the menu a shop already has survives its first change.
import { describe, expect, it } from "vitest";
import { headerLayout } from "../../features/site/headerLayout";
import { headerSearchLook } from "../../features/site/headerPieces";
import { headerNav } from "../../features/site/navItems";
import {
  addableLinks, addablePieces, addOwnLink, announcementOn, arrangedNav, editOwnLink, findRow, headerLook, headerPieces, headerTile, HEADER_TILES,
  linkPicture, menuRows, nameLink, opensAs, photoParent, pieceSpot, placePiece, setLinkPicture, setOpensAs, shownPlaces, parentView, pickHeaderTile, pieceShown, removeLink, reorderLinks, setSmallRow, setUnderShop, togglePiece,
} from "./headerPanel";
import { THEME_LIBRARY } from "./themeLibrary";

const pages = [
  { id: "p1", title: "About", slug: "about", status: "published", showInNav: true },
  { id: "p2", title: "Contact", slug: "contact", status: "published", showInNav: true },
] as any[];
const base = {
  categories: [{ id: "mugs", name: "Mugs", showInNav: true }, { id: "bowls", name: "Bowls", showInNav: true }],
  storefront: { catalogLayoutStyle: "modern", navShopLink: "menu" },
  menus: { header: [{ id: "m1", label: "Journal", type: "url", value: "/page/journal" }] },
};
const labels = (d: any) => menuRows(d, pages, "Shop").map(r => r.label);

describe("layouts", () => {
  it("each picture picks a layout that then reads as that picture", () => {
    for (const { id } of HEADER_TILES) for (const start of [base, { ...base, storefront: {} }]) {
      expect(headerTile(pickHeaderTile(start, id, pages)), id).toBe(id);
    }
  });
  it("changes only where things sit: the announcement, how search shows and the links stay", () => {
    for (const { id } of HEADER_TILES) {
      const next = pickHeaderTile(base, id, pages);
      expect(announcementOn(next), id).toBe(announcementOn(base));
      expect(headerSearchLook(headerLook(next)), id).toBe(headerSearchLook(headerLook(base)));
      expect(labels(next), id).toEqual(labels(base));
    }
  });
  it("one bar really is one bar, also from a website whose links had their own row", () => {
    const rows = { ...base, storefront: { ...base.storefront, headerLayout: "modern", navPlacement: "below", logoPosition: "center" } };
    expect(headerTile(rows)).toBe("rows");
    const bar = headerLook(pickHeaderTile(rows, "bar", pages));
    expect([bar.navPlacement, bar.logoPosition]).toEqual(["auto", "left"]);
  });
  it("every starter opens on one of the pictures, and picking it again changes nothing", () => {
    for (const theme of THEME_LIBRARY) {
      const design: any = { ...(theme as any).global, storefront: (theme as any).storefront || {} };
      const tile = headerTile(design);
      expect(HEADER_TILES.map(t => t.id), theme.id).toContain(tile);
      expect(pickHeaderTile(design, tile, pages)).toBe(design);
    }
  });
});

describe("the header the website already has", () => {
  it("is the first picture, and coming back to it gives back exactly what was there", () => {
    for (const start of [{}, base, { transparentHeader: true, storefront: { logoPosition: "center", headerSearch: "icon" } }]) for (const { id } of HEADER_TILES.slice(1)) {
      expect(headerTile(start)).toBe("");
      const back = pickHeaderTile(pickHeaderTile(start, id, pages), "", pages);
      // Only the owner's own arrangement is kept for next time; nothing but "Your own" draws it.
      const { headerPlaces: _kept, ...rest } = back;
      expect(rest, id).toEqual(start);
    }
  });
  it("keeps a menu the owner changed under another layout", () => {
    const changed = removeLink(pickHeaderTile(base, "own", pages), pages, "page:p1");
    const back = pickHeaderTile(changed, "", pages);
    expect(headerTile(back)).toBe("");
    expect(labels(back)).toEqual(labels(changed));
  });
});

describe("trying several layouts before coming back", () => {
  const tiles = HEADER_TILES.slice(1).map(t => t.id);
  it("gives back exactly what was there, whichever two were tried", () => {
    for (const a of tiles) for (const b of tiles) {
      const { headerPlaces: _kept, ...rest } = pickHeaderTile(pickHeaderTile(pickHeaderTile(base, a, pages), b, pages), "", pages);
      expect(rest, `${a} then ${b}`).toEqual(base);
    }
  });
  it("keeps what the owner switched off meanwhile", () => {
    const back = pickHeaderTile(togglePiece(pickHeaderTile(base, "bar", pages), "announcement", false), "", pages);
    expect(announcementOn(back)).toBe(false);
  });
});

describe("the small row under the menu", () => {
  const more = [...pages, { id: "p3", title: "Submissions", slug: "submissions", status: "published", showInNav: true }, { id: "p4", title: "History", slug: "history", status: "published", showInNav: true }];
  const small = (d: any, list: any[]) => menuRows(d, list, "Shop").filter(r => r.small).map(r => r.label);
  it("still follows pages that arrive after the first change", () => {
    expect(small(arrangedNav(base, []), more)).toEqual(["Submissions", "History"]);
    expect(small(arrangedNav(base, pages), more)).toEqual(["Submissions", "History"]);
  });
  it("another word for a page doesn't move it, and the owner's own pick does", () => {
    expect(small(nameLink(base, more, "page:p3", "Send us work"), more)).toEqual(["Send us work", "History"]);
    expect(small(setSmallRow(base, more, "page:p3", false), more)).toEqual(["History"]);
    expect(small(setSmallRow(base, more, "page:p1", true), more).sort()).toEqual(["About", "History", "Submissions"]);
  });
});

describe("pieces", () => {
  it("hides and shows a piece, and lists what can still be added", () => {
    const off = togglePiece(base, "search", false);
    expect(pieceShown(off, "search")).toBe(false);
    expect(headerPieces(off, {}, 3).find(p => p.id === "search")).toMatchObject({ value: "Hidden", hidden: true });
    expect(pieceShown(togglePiece(off, "search", true), "search")).toBe(true);
    expect(addablePieces(base)).toContain("button");
    expect(addablePieces(togglePiece(base, "button", true))).not.toContain("button");
  });
  it("hiding the menu links empties the menu and keeps its list", () => {
    const off = togglePiece(base, "links", false);
    const look = headerLook(off);
    expect(headerNav(look, base.categories as any, pages as any, "Shop").primary).toEqual([]);
    expect(labels(off)).toEqual(labels(base));
  });
});

describe("menu links", () => {
  it("the first change keeps every link where it was, and shoppers see the same menu as the list", () => {
    const before = labels(base);
    const next = arrangedNav(base, pages);
    expect(next.navOneList).toBe(true);
    expect(labels(next)).toEqual(before);
    const shown = headerNav(headerLook(next), next.categories, pages as any, "Shop").primary.map((i: any) => i.label);
    expect(shown).toEqual(before);
  });
  it("moves, renames, removes and puts back a page without touching the page", () => {
    const moved = reorderLinks(base, pages, null, ["page:p2", "shop", "page:p1", "menu:m1"]);
    expect(labels(moved)).toEqual(["Contact", "Shop", "About", "Journal"]);
    const named = nameLink(moved, pages, "page:p1", "Our story");
    expect(labels(named)[2]).toBe("Our story");
    expect(labels(nameLink(named, pages, "page:p1", ""))[2]).toBe("About");
    const gone = removeLink(named, pages, "page:p1");
    expect(labels(gone)).toEqual(["Contact", "Shop", "Journal"]);
    const back = addableLinks(gone, pages, "Shop").find(o => o.key === "page:p1")!;
    expect(labels(back.add(gone)).sort()).toEqual(["Contact", "Journal", "Our story", "Shop"].sort());
    expect(pages[0].title).toBe("About");
  });
  it("keeps one web address under another link, and knows the way back", () => {
    const item = { id: "m2", label: "Archive", type: "url", value: "https://example.com/old" } as any;
    const next = addOwnLink(base, pages, "menu:m1", item);
    const rows = menuRows(next, pages, "Shop");
    expect(findRow(rows, "menu:m1")!.children.map(c => c.label)).toEqual(["Archive"]);
    expect(findRow(rows, "menu:m2")!.kind).toBe("Another website");
    expect(parentView("link:menu:m2", rows)).toBe("link:menu:m1");
    expect(findRow(menuRows(editOwnLink(next, pages, "menu:m2", { label: "Old notes" }), pages, "Shop"), "menu:m2")!.label).toBe("Old notes");
    expect(findRow(menuRows(removeLink(next, pages, "menu:m2"), pages, "Shop"), "menu:m2")).toBeUndefined();
  });
  it("categories sit under Shop, or Shop is a plain link", () => {
    expect(findRow(menuRows(base, pages, "Shop"), "shop")!.children.map(c => c.label)).toEqual(["Mugs", "Bowls"]);
    expect(findRow(menuRows(setUnderShop(base, pages, false), pages, "Shop"), "shop")!.children).toEqual([]);
  });
  it("a category taken out stays out when the others come back, and one can come back alone", () => {
    const under = (d: any) => findRow(menuRows(d, pages, "Shop"), "shop")!.children.map(c => c.label);
    const nothing = setUnderShop(removeLink(base, pages, "cat:mugs"), pages, false);
    expect(under(setUnderShop(nothing, pages, true))).toEqual(["Bowls"]);
    const one = addableLinks(nothing, pages, "Shop").find(o => o.key === "cat:mugs")!.add(nothing);
    expect(labels(one)).toContain("Mugs");
    expect(labels(one)).not.toContain("Bowls");
  });
  it("a shop with the big-name header keeps the menu it had (that header draws only its first category unless told otherwise)", () => {
    const classic = { ...base, storefront: {} };
    expect(headerLayout(headerLook(classic))).toBe("classic");
    expect(labels(classic)).toEqual(["Mugs", "About", "Contact", "Journal"]);
  });
});

describe("your own places", () => {
  const own = pickHeaderTile(base, "own", pages);
  it("starts where things are, and coming back finds the owner's places again", () => {
    const moved = placePiece(own, "bag", "left", "logo");
    expect(pieceSpot(moved, "bag")).toBe("left");
    const back = pickHeaderTile(pickHeaderTile(moved, "bar", pages), "own", pages);
    expect(back.headerPlaces).toEqual(moved.headerPlaces);
    expect(pieceSpot(pickHeaderTile(moved, "bar", pages), "bag")).toBeNull();
  });
  it("the board shows only what the header draws, and a hidden piece keeps its place", () => {
    const hidden = togglePiece(placePiece(own, "search", "middle"), "search", false);
    expect(shownPlaces(hidden).middle).not.toContain("search");
    expect(pieceSpot(togglePiece(hidden, "search", true), "search")).toBe("middle");
  });
});

describe("a menu that opens with photos", () => {
  it("an own link opens as a list, columns or photos, one at a time, and its links take a picture", () => {
    const child = { id: "m2", label: "New", type: "url", value: "/x" } as any;
    const d = addOwnLink(base, pages, "menu:m1", child), photos = setOpensAs(d, pages, "menu:m1", "photos");
    expect([opensAs(d, "menu:m1"), opensAs(photos, "menu:m1"), opensAs(setOpensAs(photos, pages, "menu:m1", "columns"), "menu:m1")]).toEqual(["list", "photos", "columns"]);
    const rows = menuRows(photos, pages, "Shop");
    expect(photoParent(photos, rows, "menu:m2")?.key).toBe("menu:m1");
    expect(photoParent(d, menuRows(d, pages, "Shop"), "menu:m2")).toBeNull();
    expect(linkPicture(setLinkPicture(photos, pages, "menu:m2", "/a.jpg"), "menu:m2")).toBe("/a.jpg");
  });
  it("the Shop link remembers it, and going back to a list leaves nothing behind", () => {
    const photos = setOpensAs(base, pages, "shop", "photos");
    expect(opensAs(photos, "shop")).toBe("photos");
    expect(headerNav(headerLook(photos), photos.categories, pages, "Shop").primary.find((i: any) => i.key === "shop")).toMatchObject({ photos: true });
    expect(setOpensAs(photos, pages, "shop", "list").navLinkOverrides?.shop).toBeUndefined();
  });
});
