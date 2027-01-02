import { describe, expect, it } from "vitest";
import { relatedInStockRow } from "./relatedInStock";

const book = (id: string, stockLevel: number, extra: any = {}) => ({ id, status: "published", stockLevel, categories: ["Books"], price: 10, ...extra }) as any;
const catalog = [book("me", 3), book("gone1", 0), book("gone2", 0), book("gone3", 0), book("gone4", 0), book("a", 2), book("b", 1, { categories: ["Zines"] })];

describe("suggested books that can be bought", () => {
  it("is the usual row while the switch is off", () => {
    expect(relatedInStockRow(catalog[0], catalog, {}).books.map(b => b.id)).toEqual(["gone1", "gone2", "gone3", "gone4"]);
  });
  it("brings books in stock to the front from the whole shop, then fills up", () => {
    const row = relatedInStockRow(catalog[0], catalog, { inStock: true });
    expect(row.books.map(b => b.id)).toEqual(["a", "b", "gone1", "gone2"]);
    expect(row.allInStock).toBe(false);
  });
  it("says everything can be bought only when it can", () => {
    expect(relatedInStockRow(catalog[0], [catalog[0], catalog[5], catalog[6]], { inStock: true }).allInStock).toBe(true);
    expect(relatedInStockRow(catalog[0], [catalog[0]], { inStock: true }).allInStock).toBe(false);
  });
  it("keeps the owner's own picks", () => {
    const row = relatedInStockRow({ ...catalog[0], relatedBookIds: ["gone1", "b"] }, catalog, { inStock: true });
    expect(row.books.map(b => b.id)).toEqual(["b", "gone1"]);
  });
});
