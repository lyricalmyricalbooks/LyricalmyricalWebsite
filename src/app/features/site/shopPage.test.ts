import { describe, expect, it } from "vitest";
import { DEFAULT_SHOP_PIECES, orderShopPieces, shopPageLayout, shopPieces, wantsShopLooks } from "./shopPage";
import { wallCells } from "./wallCells";

const ids = (d: any) => shopPieces(d).map(p => p.id).join(" ");
describe("the pieces of the shop page", () => {
  it("nothing saved is the page as it always was, and downloads nothing more", () => {
    expect(shopPieces({})).toBe(DEFAULT_SHOP_PIECES);
    expect(shopPieces({ shopPieces: [] })).toBe(DEFAULT_SHOP_PIECES);
    expect(wantsShopLooks({})).toBe(false);
    expect(wantsShopLooks({ shopPieces: [{ id: "categories", type: "categories" }, { id: "title", type: "title" }] })).toBe(false);
  });
  it("never loses the books, whatever is saved", () => {
    for (const list of [[{ type: "nonsense" }], [null], [{ type: "more" }], [{ id: "a", type: "text" }, { id: "a", type: "text" }]]) {
      const got = shopPieces({ shopPieces: list }).map(p => p.type);
      for (const type of ["title", "categories", "filter", "cards", "more"]) expect(got.filter(t => t === type)).toHaveLength(1);
    }
    expect(shopPieces({ shopPieces: [{ id: "cards", type: "cards", hidden: true }] }).find(p => p.type === "cards")!.hidden).toBeUndefined();
  });
  it("keeps the search bar, the books and Show more together, with the title above and notes on either side", () => {
    expect(ids({ shopPieces: [{ type: "cards" }, { id: "n", type: "text" }, { type: "title" }, { type: "filter" }] })).toBe("title categories filter cards more n");
    const list = shopPieces({ shopPieces: [{ type: "categories" }, { id: "n", type: "text" }, { type: "title" }, { type: "filter" }, { type: "cards" }, { type: "more" }] });
    expect(list.map(p => p.id).join(" ")).toBe("categories n title filter cards more");
    expect(orderShopPieces(list)).toBe(list);
  });
  it("an unknown layout is the grid", () => {
    expect(shopPageLayout({ shopPageLayout: "spiral" })).toBe("");
    expect(wantsShopLooks({ shopPageLayout: "wall" })).toBe(true);
  });
});

it("the wall leaves no hole, however many books there are", () => {
  for (const large of [true, false]) for (let columns = 2; columns <= 6; columns++) for (let n = 1; n <= 40; n++) {
    const cells = wallCells(n, large, columns, 2);
    expect(cells).toHaveLength(n);
    expect(cells.reduce((sum, c) => sum + c.across * c.down, 0) % columns, `${n} books, ${columns} across, large ${large}`).toBe(0);
    expect(cells.reduce((sum, c) => sum + c.phone, 0) % 2, `${n} books on a phone`).toBe(0);
  }
});
