import { describe, expect, it } from "vitest";
import type { Order } from "./overviewInsights";
import { bookLines, bookReport, launchReport, launchWindow, soldTogether, wantedNow } from "./visitorBooks";

let n = 0;
const order = (ids: string[], o: Record<string, unknown> = {}): Order => ({ id: `o${++n}`, createdAt: "2027-01-10T17:00:00Z", paymentStatus: "paid", total: 20 * ids.length, items: ids.map(id => ({ id, title: id, quantity: 1, price: 20 })), acquisition: JSON.stringify({ source: "instagram", medium: "social", firstSeenAt: "2027-01-10T16:00:00Z" }), ...o }) as unknown as Order;
const book = (id: string, o: Record<string, unknown> = {}) => ({ id, slug: id, title: id.toUpperCase(), stockLevel: 5, status: "published", ...o }) as any;
const books = [book("a"), book("b"), book("c"), book("d"), book("gone", { stockLevel: 0 }), book("quiet")];
const t = (id: string, views: number | null, adds: number | null, units: number) => ({ id, title: id.toUpperCase(), views, adds, units });

describe("what each book's numbers say", () => {
  const lines = bookLines([t("a", 200, 20, 8), t("b", 100, 1, 0), t("c", 12, 5, 2), t("d", 60, 12, 0), t("gone", 30, 0, 0), t("quiet", 6, 0, 0), t("removed", 90, 0, 0)], books), kind = (id: string) => lines.find(l => l.id === id)?.verdict.kind;
  it("picks out the books to act on, most opened first", () => {
    expect(lines.map(l => l.id)).toEqual(["a", "b", "d", "gone", "c", "quiet"]);
    expect(["a", "b", "c", "d", "gone", "quiet"].map(kind)).toEqual(["top", "browsed", "gem", "left", "wanted", "few"]);
  });
  it("never judges a page nobody counted", () => expect(bookLines([t("a", null, null, 2)], books)[0].verdict.kind).toBe("uncounted"));
});

describe("one book's page", () => {
  const line = bookLines([t("a", 50, 6, 3)], books)[0], daily = [{ date: "2027-01-10", bookDid: { "a:photos": 30, "a:from:google": 20, "a:from:instagram": 25, "ab:photos": 9 } }] as any;
  const orders = [order(["a", "b"]), order(["a"], { trade: { account: "x" } }), order(["b"]), order(["a"], { items: [{ id: "a", giftCard: true, quantity: 1, price: 50 }] })];
  it("agrees with its orders, and reads the shop's own count", () => {
    const r = bookReport({ line, book: books[0], books, daily, dailyAll: daily, report: null, orders });
    expect(r.steps.map(s => [s.key, s.n])).toEqual([["opened", 50], ["photos", 30], ["details", 0], ["bagged", 6], ["bought", 1]]);
    expect(r.orders).toEqual([orders[0]]);
    expect(r.sent!.map(s => [s.name, s.n])).toEqual([["Instagram", 25], ["Google", 20]]);
  });
  it("uses Google's where it has more, never above the openings", () => {
    const report = { pdpActions: [{ "customEvent:action": "photo_enlarge", pagePath: "/books/a", eventCount: 90 }, { "customEvent:action": "tab_open", pagePath: "/books/a/", eventCount: 8 }, { "customEvent:action": "tab_open", pagePath: "/books/b", eventCount: 40 }], bookSources: [{ sessionSource: "google", pagePath: "/books/a", activeUsers: 31 }, { sessionSource: "google", pagePath: "/books/b", activeUsers: 7 }] } as any;
    const r = bookReport({ line, book: books[0], books, daily, dailyAll: daily, report, orders });
    expect([r.steps[1].n, r.steps[2].n, r.sent!.map(s => s.n)]).toEqual([50, 8, [31]]);
  });
  it("says not counted, never none", () => { const r = bookReport({ line, book: books[0], books, daily: [], dailyAll: [], report: null, orders }); expect([r.steps[1].n, r.sent]).toEqual([null, null]); });
  it("leaves days before the count began uncounted, though today is counted", () => {
    const r = bookReport({ line, book: books[0], books, daily: [{ date: "2026-12-01", visits: 4 }] as any, dailyAll: [{ date: "2026-12-01", visits: 4 }, ...daily], report: null, orders });
    expect([r.steps[1].n, r.sent]).toEqual([null, null]);
  });
});

describe("a new book's first 30 days", () => {
  const fresh = book("a", { publishDate: "2027-01-05" });
  it("is only shown for a book that is out and was counted from its first day", () => {
    expect(launchWindow(fresh, "2027-01-16", "2026-10-01")).toEqual({ from: "2027-01-05", to: "2027-02-03", day: 12 });
    expect(launchWindow(fresh, "2027-06-01", "2026-10-01")?.day).toBe(30);
    expect([launchWindow(fresh, "2027-01-04", "2026-10-01"), launchWindow(fresh, "2027-01-16", "2027-01-06"), launchWindow(fresh, "2027-01-16", null), launchWindow(book("x"), "2027-01-16", "2026-10-01")]).toEqual([null, null, null, null]);
  });
  it("adds up those days alone, after discounts", () => {
    const daily = [{ date: "2027-01-04", bookViews: { a: 99 } }, { date: "2027-01-06", bookViews: { a: 10 }, bookAdds: { a: 2 }, bookDid: { "a:from:google": 7 } }] as any;
    const r = launchReport(launchWindow(fresh, "2027-01-16", "2026-10-01")!, fresh, daily, [order(["a", "b"], { discount: 10 }), order(["a"], { createdAt: "2027-02-20T17:00:00Z" })], books);
    expect(r).toMatchObject({ day: 12, opened: 10, bagged: 2, copies: 1, money: 15 });
    expect([r.sent, r.soldFrom].map(x => x!.map(s => s.name))).toEqual([["Google"], ["Instagram"]]);
  });
});

describe("across the shop", () => {
  it("pairs books bought together at least twice, bookshops left out", () => {
    const pairs = soldTogether([order(["a", "b"]), order(["b", "a", "c"]), order(["a", "c"], { trade: { account: "x" } })], books);
    expect(pairs.map(p => [p.a.id, p.b.id, p.orders.length])).toEqual([["a", "b", 2]]);
  });
  it("lists what people want and can't buy today", () => {
    const rows = wantedNow([{ date: "2027-01-10", unbuyableViews: { gone: 4, a: 9 } }] as any, books, [{ bookId: "gone", status: "waiting" }]);
    expect(rows.map(r => [r.id, r.views, r.waiting])).toEqual([["gone", 4, 1]]);
  });
});
