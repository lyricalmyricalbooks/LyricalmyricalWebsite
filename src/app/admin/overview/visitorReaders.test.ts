import { describe, expect, it } from "vitest";
import type { Order } from "./overviewInsights";
import { buyersOf, countryRows, lookedOnly, missedSearches, timeToBuy, withWord } from "./visitorReaders";

let n = 0;
const order = (email: string, createdAt: string, o: Record<string, unknown> = {}): Order => ({ id: `o${++n}`, createdAt, paymentStatus: "paid", total: 50, items: [], customer: { email, address: { country: "CA" } }, ...o }) as unknown as Order;
const first = (firstAt: string) => ({ acquisition: JSON.stringify({ source: "google", firstSeenAt: "2027-01-20T16:00:00Z", firstSource: "instagram", firstAt }) });

describe("readers", () => {
  it("counts people, not orders, and leaves bookshops out", () => {
    const old = order("mara@example.com", "2026-12-01T17:00:00Z"), now = [order("Mara@example.com", "2027-01-10T17:00:00Z"), order("nell@example.com", "2027-01-11T17:00:00Z"), order("nell@example.com", "2027-01-12T17:00:00Z"), order("shop@example.com", "2027-01-12T17:00:00Z", { trade: { account: "x" } })];
    expect(buyersOf([old, ...now], now, "2027-01-01")).toMatchObject({ first: 1, again: 1, firstOrders: [now[1], now[2]], againOrders: [now[0]] });
  });
  it("sets countries beside their orders and finds the one that only looks", () => {
    const report = { countries: [["Canada", 90], ["United Kingdom", 17], ["France", 9], ["Italy", 4], ["Japan", 2]].map(([country, activeUsers]) => ({ country, activeUsers })) } as any, rows = countryRows(report, [order("a@example.com", "2027-01-10T17:00:00Z")], 3);
    expect(rows.map(r => [r.country, r.came, r.orders.length])).toEqual([["Canada", 90, 1], ["United Kingdom", 17, 0], ["France", 9, 0], ["Everywhere else", 6, 0]]);
    expect(lookedOnly(rows)?.country).toBe("United Kingdom");
  });
  it("never says nobody came when nothing counts them", () => { const rows = countryRows(null, [order("a@example.com", "2027-01-10T17:00:00Z")]); expect(rows[0].came).toBeNull(); expect(lookedOnly(rows)).toBeNull(); });
  it("times a sale from the first visit, in the shop's own days", () => {
    const at = (firstAt: string) => order("a@example.com", "2027-01-20T17:00:00Z", first(firstAt));
    expect(timeToBuy([at("2027-01-20T06:00:00Z"), at("2027-01-20T03:00:00Z"), at("2027-01-13T17:00:00Z"), at("2027-01-05T17:00:00Z")])!.map(w => w.orders.length)).toEqual([1, 2, 1]);
    expect(timeToBuy([order("a@example.com", "2026-12-20T17:00:00Z", first("2026-12-20T16:00:00Z")), order("b@example.com", "2027-01-20T17:00:00Z")])).toBeNull();
  });
  it("lists searches that still find no book", () => {
    const books = [{ id: "a", title: "Low Tide", tags: ["sea"] }, { id: "b", title: "Darkroom", status: "draft" }] as any, daily = [{ date: "2027-01-10", noResults: { darkroom: 3, sea: 5, "tote bag": 4 } }] as any;
    expect(missedSearches(daily, books)).toEqual([{ words: "tote bag", n: 4 }, { words: "darkroom", n: 3 }]);
    expect([withWord(books[0], "tote bag"), withWord(books[0], "SEA")]).toEqual([["sea", "tote bag"], null]);
  });
});
