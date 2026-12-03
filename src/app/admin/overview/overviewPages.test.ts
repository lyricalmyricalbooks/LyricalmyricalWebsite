import { describe, expect, it } from "vitest";
import { axisTicks, bookStock, deltaWords, orderChannel, percentChange, runningOut, sourceRows, stockCounts, stockLines, titleLines } from "./overviewPages";

const book = (id: string, stockLevel: number, extra: Record<string, unknown> = {}) => ({ id, title: id, status: "published", trackInventory: true, stockLevel, price: 20, ...extra });

describe("Overview pages", () => {
  it("says changes in plain words", () => {
    expect(deltaWords(1, 0, "count")).toEqual({ text: "▲ 1 more", tone: "up" });
    expect(deltaWords(56, 71, "count")).toEqual({ text: "▼ 15 fewer", tone: "down" });
    expect(deltaWords(1.8, 0, "percent").text).toBe("▲ up from 0.0%");
    expect(deltaWords(5, 5, "count").tone).toBe("flat");
    expect(percentChange(56, 71)).toEqual({ text: "▼ 21%", tone: "down" });
    expect(percentChange(10, 0)).toEqual({ text: "▲ new", tone: "up" });
  });

  it("sorts stock: sold out first, then low, then healthy", () => {
    const lines = runningOut(stockLines([book("a", 40), book("b", 3), book("c", 0), book("d", 0, { allowBackorder: true }), book("e", 2, { trackInventory: false })], 5));
    expect(lines.map(l => [l.bookId, l.state])).toEqual([["c", "soldOut"], ["d", "low"], ["b", "low"], ["a", "healthy"]]);
    expect(stockCounts(lines)).toEqual({ soldOut: 1, low: 2, healthy: 1 });
    expect(bookStock(book("e", 2, { trackInventory: false }), 5).state).toBe("untracked");
  });

  it("lists every listed book with its sales line, best sellers first, never gift cards", () => {
    const buckets = [{ date: "2026-12-01" }, { date: "2026-12-02" }];
    const orders = [{ createdAt: "2026-12-02T15:00:00Z", items: [{ id: "b", quantity: 2, price: 20 }] }];
    const rows = titleLines([book("a", 9), book("b", 9), book("g", 0, { productType: "giftCard" }), book("x", 1, { status: "draft" })], orders as any, buckets, "day", 5);
    expect(rows.map(r => r.id)).toEqual(["b", "a"]);
    expect(rows[0]).toMatchObject({ units: 2, revenue: 40, spark: [0, 2] });
  });

  it("picks the biggest sources and spaces axis labels", () => {
    expect(sourceRows({ shopSources: { google: 31, direct: 17, instagram: 8, newsletter: 0, "www.example.com": 2 } })).toEqual([
      { name: "Google", value: 31 }, { name: "Direct", value: 17 }, { name: "Instagram", value: 8 }, { name: "Example.com", value: 2 },
    ]);
    expect(sourceRows({ gaChannels: [{ sessionDefaultChannelGroup: "Organic Search", activeUsers: 5 }], shopSources: { google: 9 } })).toEqual([{ name: "Organic Search", value: 5 }]);
    expect(axisTicks(7)).toHaveLength(7);
    expect(axisTicks(30)).toEqual([0, 5, 10, 15, 19, 24, 29]);
    expect(orderChannel({ paymentMethod: "Stripe" } as any)).toBe("Web");
    expect(orderChannel({ paymentMethod: "Cash" } as any)).toBe("Direct");
  });
});
