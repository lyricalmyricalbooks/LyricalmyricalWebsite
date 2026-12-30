// The link page's rules, run against the shop's copy and the server's (functions/shared/linkPage.js).
import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";
import * as shop from "./linkPage";
const server = createRequire(import.meta.url)("../../functions/shared/linkPage.js") as typeof shop;

describe.each([["shop", shop], ["server", server]])("%s", (_, r) => {
  test("a card only leads somewhere safe", () => {
    for (const ok of ["/", "/page/open-call", "/books/x?size=a", "mailto:hi@example.com"]) expect(r.linkCardTo(ok)).toBe(ok);
    expect(r.linkCardTo("https://example.com")).toBe("https://example.com/");
    for (const bad of ["//evil.example", "/\\evil.example", "/a b", "/admin", "/admin/x", "/links", "javascript:alert(1)", "data:text/html,x", "http://example.com", "https://localhost", "https://bank.com@evil.example", "ftp://example.com", "", null, "x".repeat(401)]) expect(r.linkCardTo(bad), String(bad)).toBe("");
  });

  test("reads what an owner types", () => {
    const site = "https://lyricalmyricalbooks.com";
    expect(r.readLinkInput("example.com/film", site)).toBe("https://example.com/film");
    expect(r.readLinkInput("http://example.com", site)).toBe("https://example.com/");
    expect(r.readLinkInput("me@example.com", site)).toBe("mailto:me@example.com");
    expect(r.readLinkInput(`${site}/page/about`, site)).toBe("/page/about");
    expect(r.readLinkInput("www.lyricalmyricalbooks.com", site)).toBe("/");
    expect(r.readLinkInput("lyricalmyricalbooks.community", site)).toBe("https://lyricalmyricalbooks.community/");
    expect(r.readLinkInput("javascript:alert(1)", site)).toBe("");
  });

  test("a card shows on both of its days, and not around them", () => {
    const card = { from: "2027-01-05", until: "2027-02-28" };
    expect(["2027-01-04", "2027-01-05", "2027-02-28", "2027-03-01"].map(d => r.cardDays(card, d))).toEqual(["soon", "now", "now", "over"]);
    expect(r.cardDays({ from: "", until: "" }, "2030-01-01")).toBe("now");
  });

  test("cleans a saved page: odd cards leave, names stay apart, words fit", () => {
    const page = r.cleanLinkPage({ on: 1, cards: [null, { kind: "bookings" }, { id: "link-1", kind: "link", title: "x".repeat(99), to: "javascript:x", until: "soon", off: "yes" }, { id: "link-1", kind: "link" }, { id: "<b>", kind: "products", items: ["a", "a", 3, "b"] }] });
    expect(page.on).toBe(false);
    expect(page.cards).toHaveLength(3);
    expect(new Set(page.cards.map(c => c.id)).size).toBe(3);
    expect(page.cards[0]).toMatchObject({ to: "", until: "", off: false });
    expect(page.cards[0].title).toHaveLength(60);
    expect(page.cards[2].items).toEqual(["a", "b"]);
    expect(r.cleanLinkPage({ cards: Array.from({ length: 40 }, () => ({ kind: "link" })) }).cards).toHaveLength(r.MAX_LINK_CARDS);
    expect(r.cleanLinkPage(r.cleanLinkPage(page))).toEqual(page);
  });

  const pages = [{ slug: "open-call", status: "published", body: '<img src="https://x.example/a.webp"><p>x</p><img class="b" src="https://x.example/b.webp?a=1&amp;t=2">' }, { slug: "stockists" }, { slug: "submissions", status: "draft" }];
  test("starts from the shop's own pages, switched off", () => {
    const page = r.starterLinkPage(pages, "2026-12-30");
    expect(page.on).toBe(false);
    expect(page.cards.map(c => c.to || c.kind)).toEqual(["/page/open-call", "products", "signup", "/", "/page/stockists"]);
    expect(page.cards[0]).toMatchObject({ photo: "https://x.example/b.webp?a=1&t=2", until: "2027-02-28" });
    expect(r.cleanLinkPage(page)).toEqual(page);
    expect(r.starterLinkPage(pages, "2027-03-01").cards[0].kind).toBe("products");
  });

  test("the open call leaves by itself, and the drawn page hears about it", () => {
    const page = { ...r.starterLinkPage(pages, "2026-12-30"), on: true };
    expect(r.cardsShownOn(page, "2027-02-28")[0].kind).toBe("top");
    expect(r.cardsShownOn(page, "2027-03-01")[0].kind).toBe("products");
    expect(r.linkPageDayState(page, "2027-02-27")).toBe(r.linkPageDayState(page, "2027-02-28"));
    expect(r.linkPageDayState(page, "2027-03-01")).not.toBe(r.linkPageDayState(page, "2027-02-28"));
    expect(r.linkPageDayState({ ...page, on: false }, "2027-03-01")).toBe("");
    expect(r.linkPageDayState(undefined)).toBe("");
  });

  test("moves a card one place, never off the end", () => {
    const cards = [1, 2, 3].map(n => r.newLinkCard("link", [], { id: `c${n}` })), ids = (list: typeof cards) => list.map(c => c.id).join("");
    expect(ids(r.movedCard(cards, "c2", -1))).toBe("c2c1c3");
    expect(ids(r.movedCard(cards, "c3", 1))).toBe("c1c2c3");
    expect(r.newLinkCard("link", ["link-1", "link-3"]).id).toBe("link-2");
  });
});
