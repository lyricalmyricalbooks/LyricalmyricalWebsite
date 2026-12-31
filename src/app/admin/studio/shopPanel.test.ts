// What each choice in Studio › Shop page › Books writes, and that each can be put back.
import { describe, expect, it } from "vitest";
import {
  addShopPiece, booksInRow, booksInRowPhone, buttonsPlace, ownShopOrder, placeButtons, removeShopPiece, reorderShopPieces, SHOP_LAYOUTS, shopLook, shopPieceHidden, shopPieceList, shopPieceName, shopPieceValue, shopViewOf,
  toggleShopPiece, updateShopPiece, writeShopPieces,
} from "./shopPanel";
import { SHOP_PAGE_LAYOUTS } from "../../features/site/shopPage";
import { pieceFields } from "./pieceTabs";

const hidden = (d: any, id: string) => shopPieceHidden(shopLook(d), shopPieceList(d).find(p => p.id === id)!);

it("has a picture for every layout the shop can draw", () => {
  expect(SHOP_LAYOUTS.map(l => l.id)).toEqual([...SHOP_PAGE_LAYOUTS]);
});
it("reads the same number of books in a row as the page draws", () => {
  expect([booksInRow({}), booksInRow({ catalogLayoutStyle: "modern" }), booksInRow({ productColumnsDesktop: 5 }), booksInRowPhone({}), booksInRowPhone({ productColumnsMobile: 2 })]).toEqual([3, 4, 5, 1, 2]);
});

describe("the eyes", () => {
  it("each hides its piece and brings it back", () => {
    for (const start of [{}, { storefront: { showCategoryChips: true, showCatalogControls: true, catalogPageSize: 12 } }, { catalogLayoutStyle: "modern", showShopFilterBar: true }]) for (const id of ["title", "categories", "filter", "more"]) {
      const was = hidden(start, id), other = toggleShopPiece(start, id);
      expect(hidden(other, id), id).toBe(!was);
      expect(hidden(toggleShopPiece(other, id), id), id).toBe(was);
    }
  });
  it("the same kind of category buttons comes back", () => {
    for (const d of [{ showShopFilterBar: true }, { showCategoryChips: true }, { showShopFilterBar: true, showCategoryChips: true }]) {
      const back = shopLook(toggleShopPiece(toggleShopPiece(d, "categories"), "categories"));
      expect([!!back.showShopFilterBar, !!back.showCategoryChips]).toEqual([!!(d as any).showShopFilterBar, !!(d as any).showCategoryChips]);
    }
  });
  it("the books can't be hidden", () => { const d = {}; expect(toggleShopPiece(d, "cards")).toBe(d); });
});

it("category buttons move beside the title and back", () => {
  const beside = placeButtons({ showCategoryChips: true }, "beside");
  expect([buttonsPlace(beside), buttonsPlace(placeButtons(beside, "row"))]).toEqual(["beside", "row"]);
});

describe("notes", () => {
  it("one is added above the books, written in, moved under them, and taken out", () => {
    const list = shopPieceList({}), made = addShopPiece(list, "text");
    expect(made.list.map(p => p.id)).toEqual(["title", "categories", made.id, "filter", "cards", "more"]);
    const said = updateShopPiece(made.list, made.id, { text: "Free over $80" });
    let d = writeShopPieces({}, said);
    expect(ownShopOrder(d)).toBe(true);
    expect(shopPieceValue(shopLook(d), shopPieceList(d)[2])).toBe("Free over $80");
    d = writeShopPieces(d, reorderShopPieces(shopPieceList(d), ["title", "categories", "filter", "cards", "more", made.id]));
    expect(shopPieceList(d).at(-1)!.id).toBe(made.id);
    expect(removeShopPiece(shopPieceList(d), made.id)).toHaveLength(5);
    expect(removeShopPiece(list, "cards")).toHaveLength(5);
    expect(ownShopOrder(writeShopPieces(d, undefined))).toBe(false);
  });
  it("two of a kind keep separate ids", () => {
    const one = addShopPiece(shopPieceList({}), "divider"), two = addShopPiece(one.list, "divider");
    expect(two.id).not.toBe(one.id);
  });
  it("an order the page can't have changes nothing", () => {
    const list = shopPieceList({});
    expect(reorderShopPieces(list, ["cards", "title", "categories", "filter", "more"])).toBe(list);
  });
});

it("a click opens the piece it landed in, and nothing outside the books", () => {
  expect(shopViewOf({ key: "k", label: "Card title & price", target: "style:products", piece: "cards" })).toBe("cards");
  expect(shopViewOf({ key: "k", label: "Card title & price", target: "style:products" })).toBeNull();
});
it("every built-in piece has a name and somewhere to go", () => {
  for (const p of shopPieceList({})) expect(shopPieceName(p.type)).not.toBe("Piece");
  for (const id of ["shopTitle", "shopCards", "shopMore", "shopCategories"]) { const f = pieceFields(id); expect(f.first.length + f.more.length, id).toBeGreaterThan(0); }
});
