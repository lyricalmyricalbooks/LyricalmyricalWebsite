import { describe, expect, it } from "vitest";
import { cleanLinkPage, newLinkCard } from "../../../shared/linkPage";
import { cardName, cardNote, dayWords, linkPlaces, readDay } from "./linkCardWords";
import { linkResults } from "./linkPageResults";

const TODAY = "2026-12-30";
const shop = {
  books: [
    { id: "h", slug: "the-hound", title: "The Hound", status: "published", stockLevel: 3 },
    { id: "g", slug: "gone", title: "Gone", status: "published", stockLevel: 0 },
    { id: "d", slug: "draft", title: "Draft", status: "draft" },
  ],
  pages: [{ id: "p", slug: "stockists", title: "Stockists", status: "published" }, { id: "q", slug: "secret", title: "Secret", status: "draft" }],
  categories: [],
};
const places = linkPlaces(shop);

describe("a day typed in words", () => {
  it.each([
    ["February 28, 2027", "2027-02-28"], ["feb 28", "2027-02-28"], ["28 Feb 2027", "2027-02-28"], ["Feb. 28th, 2027", "2027-02-28"],
    ["2027-02-28", "2027-02-28"], ["December 31", "2026-12-31"], ["Dec 30", TODAY], ["sept 3", "2027-09-03"], ["", ""], ["  ", ""],
  ])("%s", (typed, day) => expect(readDay(typed, TODAY)).toBe(day));
  it.each(["Feb", "February 30, 2027", "28/02/2027", "soon", "2027-13-01", "28", "February 28, 20"])("asks again for %s", typed => expect(readDay(typed, TODAY)).toBeNull());
  it("reads back what it wrote", () => {
    for (const d of ["2027-02-28", "2028-02-29", "2026-05-01"]) expect(readDay(dayWords(d), TODAY)).toBe(d);
  });
});

describe("the list", () => {
  const card = (kind: any, more = {}) => newLinkCard(kind, [], more);
  const note = (kind: any, more = {}) => cardNote(card(kind, more), shop, places, TODAY);
  it("offers only what a visitor can open, and never the page itself", () => {
    const values = places.map(p => p.value);
    expect(values).toEqual(expect.arrayContaining(["/", "/page/stockists", "/books/the-hound"]));
    for (const no of ["/links", "/page/secret", "/books/draft"]) expect(values).not.toContain(no);
  });
  it("says what each card does", () => {
    expect(note("link", { to: "/page/stockists" }).text).toBe("Opens Stockists");
    expect(note("link", { to: "/" }).text).toBe("Opens your home page");
    expect(note("link", { to: "https://www.example.com/a" }).text).toBe("Opens example.com");
    expect(note("top", { to: "/page/stockists", until: "2027-02-28" }).text).toBe("Shows until February 28");
    expect(note("products", { items: ["a", "b", "c", "d"] }).text).toBe("Four you picked");
    expect(note("products").text).toBe("Your four newest");
    expect(note("signup").text).toBe("Joins your usual list");
    expect(cardName(card("link", { to: "/page/stockists" }), places)).toBe("Stockists");
  });
  it("says why a card isn't showing", () => {
    for (const more of [{}, { to: "/page/secret" }, { to: "/books/gone" }, { to: "/", until: "2026-12-29" }, { to: "/", from: "2027-02-02", until: "2027-01-01" }]) {
      expect(note("link", more).problem, JSON.stringify(more)).toBe(true);
    }
    expect(note("link", { to: "/", from: "2027-01-05" })).toEqual({ text: "Shows from January 5" });
  });
});

describe("the last four weeks", () => {
  const NOW = Date.parse("2026-12-30T17:00:00Z");
  const page = cleanLinkPage({ on: true, cards: [{ id: "products-1", kind: "products" }, { id: "link-1", kind: "link", to: "/" }] });
  const came = (content: string) => JSON.stringify({ source: "instagram", medium: "social", landingPage: "/links", content, firstSeenAt: "2026-12-29T16:00:00Z" });
  const order = (content: string, more = {}) => ({ id: content, paymentStatus: "paid", total: 50, createdAt: "2026-12-29T17:00:00Z", acquisition: came(content), ...more }) as any;
  const counts = { days: [
    { day: "2026-12-30", visits: 10, taps: 9, cards: { "products-1": 5, "link-1": 2, "link-9": 1, "products-7": 1 }, books: { h: 4 } },
    { day: "2026-12-02", visits: 99, taps: 99, cards: { "link-1": 99 } },
  ] };
  it("gives each book its own line, and older days none", () => {
    const r = linkResults(counts, null, page, NOW);
    expect(r).toMatchObject({ visits: 10, taps: 9, orders: 0 });
    expect(r.lines.reduce((n, l) => n + l.taps, 0)).toBe(9);
    expect(r.lines[0]).toMatchObject({ book: "h", taps: 4 });
    expect(r.lines.at(-1)).toMatchObject({ id: "", book: "" });
  });
  it("counts only real paid orders that came through the page, less what was given back", () => {
    const orders = [
      order("products-1.h"), order("link-1", { refundedAmountMinor: 2000 }), order("link-1", { paymentStatus: "unpaid" }), order("link-1", { isTest: true }),
      order("link-1", { acquisition: null }), order("link-1", { createdAt: "2026-11-01T17:00:00Z" }),
    ];
    const r = linkResults(counts, orders, page, NOW);
    expect(r.orders).toBe(2);
    expect(r.lines.find(l => l.book === "h")).toMatchObject({ orders: 1, sold: 50 });
    expect(r.sold).toBe(80);
    expect(r.lines.reduce((n, l) => n + l.sold, 0)).toBe(80);
  });
});
