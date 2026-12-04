import { describe, expect, it } from "vitest";
import { axisTicks, bookStock, niceTicks, smoothPath, trendPoints, deltaWords, orderChannel, percentChange, runningOut, sourceRows, stockCounts, stockLines, titleLines } from "./overviewPages";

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

describe("Trend card helpers", () => {
  it("niceTicks gives round steps from 0 that reach the top value", () => {
    expect(niceTicks(163.42)).toEqual([0, 50, 100, 150, 200]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
  it("smoothPath keeps control points inside the bounds", () => {
    const d = smoothPath([[0, 100], [10, 0], [20, 100], [30, 100]], [0, 100]);
    const ys = [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => Number(m[2]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(100);
  });
  it("trendPoints leaves visitor days before the counter started as gaps, never zeros", () => {
    const b = (date: string, prevDate: string, visits: number, prevVisits: number) =>
      ({ date, prevDate, label: date.slice(5), days: 1, revenue: 5, orders: 1, units: 1, visits, prevRevenue: 0, prevOrders: 0, prevUnits: 0, prevVisits }) as any;
    const pts = trendPoints([b("2026-11-01", "2026-10-02", 4, 0), b("2026-11-02", "2026-10-03", 6, 3)], "visitors", "day", "2026-10-03");
    expect(pts.map(p => [p.cur, p.prev])).toEqual([[4, null], [6, 3]]);
    expect(pts[0].prevLabel).toMatch(/Oct/);
    // Sales figures are always recorded.
    expect(trendPoints([b("2026-11-01", "2026-10-02", 4, 0)], "revenue", "day", "2026-10-03")[0].prev).toBe(0);
  });
});
