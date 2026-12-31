// What each choice in Studio › a book's page › Photos and buying writes, and that each can be put back.
import { describe, expect, it } from "vitest";
import {
  addBookPiece, BOOK_LAYOUTS, bookLayout, bookLook, bookPieceHidden, bookPieceList, bookPieceName, bookPieceRows, bookPieceValue, bookSettingsId, bookViewOf, canHide, findBookPiece, isBookSurface, isSometimes, layoutSettings,
  ownBookOrder, pickBookLayout, removeBookPiece, reorderBookPieces, toggleBookPiece, writeBookPieces,
} from "./bookPanel";
import { BOOK_BUTTONS, PIECE_SETTINGS, pieceCopy, pieceFields } from "./pieceTabs";
import { STYLE_GROUPS } from "./styleSchema";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";

const PAGE = "productPage", ALT = "productPage~quiet";
const BOOK_IDS = Object.keys(PIECE_SETTINGS).filter(id => id.startsWith("book"));

describe("layouts", () => {
  it("each is the one shown after it is picked, for every book page and for one layout only", () => {
    for (const surface of [PAGE, ALT]) for (const l of BOOK_LAYOUTS) expect(bookLayout(bookLook(pickBookLayout({}, surface, l.id), surface)), `${surface} ${l.id}`).toBe(l.id);
  });
  it("another book page layout leaves the shop's own page alone", () => {
    const d = pickBookLayout({ productContentPosition: "right" }, ALT, "top");
    expect([bookLayout(bookLook(d, PAGE)), bookLayout(bookLook(d, ALT))]).toEqual(["left", "top"]);
  });
  it("photos shown all at once stay so, except in the column", () => {
    const look = { productImageLayout: "grid" };
    expect(BOOK_LAYOUTS.map(l => layoutSettings(look, l.id).productImageLayout)).toEqual(["grid", "grid", "grid", "stack"]);
  });
});

describe("pieces", () => {
  it("each eye hides its piece and brings it back", () => {
    for (const start of [{}, { pdpShowTag: false, showBackInStock: false }]) for (const b of bookPieceList(start, PAGE).filter(x => canHide(x, false))) {
      const hidden = (d: any) => bookPieceHidden(bookLook(d, PAGE), findBookPiece(bookPieceList(d, PAGE), b.id)!);
      const other = toggleBookPiece(start, PAGE, b.id);
      expect(hidden(other), b.type).toBe(!hidden(start));
      expect(hidden(toggleBookPiece(other, PAGE, b.id)), b.type).toBe(hidden(start));
    }
  });
  it("the title and Add to bag can't be hidden", () => {
    for (const id of ["heading", "buy"]) { const d = {}; expect(toggleBookPiece(d, PAGE, id)).toBe(d); }
  });
  it("a note goes right under Add to bag, takes words, and comes off again", () => {
    const list = bookPieceList({}, PAGE), made = addBookPiece(list, "text"), rows = bookPieceRows(made.list, true).map(b => b.id);
    expect(rows[rows.indexOf("buy") + 1]).toBe(made.id);
    const d = writeBookPieces({}, PAGE, made.list);
    expect(ownBookOrder(d, PAGE)).toBe(true);
    expect(bookPieceValue({}, { ...findBookPiece(made.list, made.id)!, settings: { text: "Signed by hand" } })).toBe("Signed by hand");
    expect(removeBookPiece(made.list, made.id)).toEqual(list);
  });
  it("moving a piece keeps every piece, and extras right before Add to bag", () => {
    const list = bookPieceList({}, PAGE), rows = bookPieceRows(list, true).map(b => b.id), moved = ["buy", ...rows.filter(id => id !== "buy")];
    const next = reorderBookPieces(list, moved);
    expect([...next].map(b => b.id).sort()).toEqual([...list].map(b => b.id).sort());
    expect(bookPieceRows(next, true).map(b => b.id)).toEqual(moved);
    const at = (t: string) => next.findIndex(b => b.type === t);
    expect(at("addOns")).toBeLessThan(at("buy"));
    expect(reorderBookPieces(list, rows)).toBe(list);
  });
});

it("every piece has a name, and settings or words behind it", () => {
  for (const b of bookPieceList({}, PAGE).filter(x => x.type !== "divider")) {
    expect(bookPieceName(b.type), b.type).not.toBe("Piece");
    const id = bookSettingsId(b.type), f = pieceFields(id);
    expect(f.first.length + f.more.length + pieceCopy(id).length, id).toBeGreaterThan(0);
  }
  expect(isSometimes("addOns")).toBe(true);
});
it("a click opens the piece it landed in", () => {
  expect(["Product photos", "Title and author", "Price and stock", "Add to bag", "Product details tabs"].map(label => bookViewOf({ label, target: "" }))).toEqual(["photos", "heading", "price", "buy", "details"]);
  expect(bookViewOf({ label: "Header", target: "" })).toBeNull();
  expect([isBookSurface(PAGE), isBookSurface(ALT), isBookSurface("storefront")]).toEqual([true, true, false]);
});

// Nothing the old "Photos & buy box" list had may be lost in the pieces.
it("every setting of the book page is behind exactly one piece", () => {
  const keys = STYLE_GROUPS.filter(g => ["productPage", "productCard"].includes(g.id)).flatMap(g => g.fields).map(f => f.key);
  const homes = (key: string) => BOOK_IDS.filter(id => { const f = pieceFields(id); return [...f.first, ...f.more].some(x => x.field.key === key); });
  // The boxes a shopper fills in look the same on a gift card and in the extras.
  expect(keys.filter(k => !BOOK_BUTTONS.test(k) && homes(k).length !== (k.startsWith("pdpField") ? 2 : 1)).map(k => `${k}: ${homes(k).join(", ") || "nowhere"}`)).toEqual([]);
});
it("every word of the book page is behind exactly one piece", () => {
  const words = COPY_SCHEMA.find(g => g.group === "Product page")!.fields.map(f => f.key);
  const homes = (key: string) => BOOK_IDS.filter(id => pieceCopy(id).some(f => f.key === key));
  // Words drawn on the shop's book cards belong to Books; the button's own words have a box in Add to bag.
  const elsewhere = /^(preorderBadge|comingSoonBadge|quickAdd|addToBagLabel$)/;
  expect(words.filter(k => !elsewhere.test(k) && homes(k).length !== 1).map(k => `${k}: ${homes(k).join(", ") || "nowhere"}`)).toEqual([]);
});
