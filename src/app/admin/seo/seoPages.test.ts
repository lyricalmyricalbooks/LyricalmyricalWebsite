import { describe, expect, it } from "vitest";
import type { ClimbShop } from "../overview/searchClimb";
import { changeResults, figurePoints, googleSales, lostAddresses, onGoogle, pressLead, seoRange, seoRows, shopAddresses, SITE, unlinked, visitsFrom, whyLeftOut, whyNext } from "./seoPages";

const NOW = Date.parse("2026-12-30T17:00:00Z");
const book = (id: string, more: any = {}) => ({ id, slug: id, title: id, status: "published", subtitle: "Ada Kim", creatorLinks: [{ name: "Ada Kim", url: "https://ada.example" }], isbn: "9780306406157", description: `${id} is a photobook about the sea. `.repeat(12), metaTitle: `${id}: a photobook about the sea`, metaDescription: `${id} is a photobook of the sea by Ada Kim, made in Toronto by a small press over two winters.`, photos: [{ url: "https://x.example/a.jpg", altText: "The cover" }], categories: ["Books"], ...more });
const shop: ClimbShop = {
  books: [book("tide"), book("press", { metaDescription: "Press: Rolling Stone press is a photobook of the sea by Ada Kim, made in Toronto by a small press." }), book("noisbn", { isbn: "" }), book("draft", { status: "draft" }), book("gift", { productType: "giftCard" }), book("hidden", { seoNoindex: true })],
  pages: [{ id: "p1", slug: "submissions", title: "Submissions", status: "published", body: "<p>Send us your book.</p>", seoTitle: "Send us your photobook", metaDescription: "How to send Lyricalmyrical Books your photobook, what we look for, and when we answer every sender." }, { id: "p2", slug: "secret", title: "Secret", status: "draft" }],
  design: { categories: [{ id: "c1", name: "Books" }, { id: "c2", name: "Empty" }, { id: "c3", name: "Away", showInNav: false }] },
};
const row = (path: string, impressions: number, clicks: number, position = 8) => ({ key: `${SITE}/${path}`, impressions, clicks, ctr: 0, position });
const rows = (pages: any[] = [], changes: any[] = []) => seoRows(shop, { pages }, changes, NOW);
const by = (key: string, list = rows()) => list.find(r => r.key === key)!;

describe("the period", () => {
  it("ends three days back, with the same length before", () => {
    expect(seoRange(28, NOW)).toEqual({ startDate: "2026-11-30", endDate: "2026-12-27", prevStartDate: "2026-11-02", prevEndDate: "2026-11-29" });
  });
});

describe("the chart", () => {
  const range = seoRange(7, NOW); // Dec 21 to 27
  const days = [{ day: "2026-12-16", clicks: 2, impressions: 10 }, { day: "2026-12-21", clicks: 1, impressions: 50 }, { day: "2026-12-27", clicks: 4, impressions: 40 }];
  it("draws a left-out day as nobody, and nothing before Google's first day", () => {
    const { points } = figurePoints(days, range, "opened");
    expect(points.map(p => p.cur)).toEqual([1, 0, 0, 0, 0, 0, 4]);
    expect(points.map(p => p.prev)).toEqual([null, null, 2, 0, 0, 0, 0]);
    expect(points[0].label).toMatch(/Dec.* 21/);
  });
  it("has no share for a day nobody saw the shop", () => {
    expect(figurePoints(days, range, "rate").points.map(p => p.cur)).toEqual([2, null, null, null, null, null, 10]);
  });
  it("groups a long period by week and marks the week a page changed", () => {
    const { points, pins } = figurePoints(days, seoRange(91, NOW), "seen", [{ key: "a", name: "Tide", day: "2026-12-22" }, { key: "b", name: "Press", day: "2026-12-14" }, { key: "c", name: "Other", day: "2026-12-15" }]);
    expect(points).toHaveLength(13);
    expect(points.at(-1)!.cur).toBe(90);
    expect(pins).toEqual([{ at: 11, text: "New words on 2 pages" }, { at: 12, text: "New words: Tide" }]);
  });
});

describe("the pages", () => {
  it("asks for the same pages as the site map", () => {
    expect(shopAddresses(shop).map(u => u.slice(SITE.length)).sort()).toEqual(["/", "/artists/ada-kim", "/books/noisbn", "/books/press", "/books/tide", "/collections/books", "/page/submissions"].sort());
  });
  it("puts a problem in Google's words first, then other gaps, then the most seen", () => {
    const list = rows([row("books/tide", 900, 60), row("books/press", 100, 9), row("books/noisbn", 400, 20)]);
    expect(list.map(r => r.key).slice(0, 5)).toEqual(["book:press", "book:noisbn", "page:submissions", "book:tide", "/"]);
    expect(list[0].fixes[0].button).toBe("Fix words");
    expect(whyNext(list[0])).toBe("Seen 100 times on Google, opened 9. Google’s words for it start with a press credit, not the book.");
    expect(pressLead(list[0])).toBe("Press: Rolling Stone");
    expect(list[1].open).toEqual({ bookId: "noisbn", tab: "details" });
  });
  it("adds up every address of one page", () => {
    expect(by("book:tide", rows([row("books/tide", 10, 1), row("books/tide?ref=x", 5, 1)]))).toMatchObject({ seen: 15, opened: 2 });
  });
  it("flags a page often seen and hardly opened, but not for four weeks after new words", () => {
    const pages = [row("books/tide", 500, 2)];
    expect(by("book:tide", rows(pages)).fixes).toHaveLength(1);
    expect(by("book:tide", rows(pages, [{ key: "book:tide", name: "Tide", day: "2026-12-10" }])).fixes).toHaveLength(0);
    expect(by("book:tide", rows([row("books/tide", 500, 2, 45)])).fixes).toHaveLength(0);
  });
  it("shows no figures, not zeros, while Google isn't connected", () => {
    expect(seoRows(shop, null, [], NOW)[0]).toMatchObject({ seen: null, opened: null });
  });
});

describe("can Google find you", () => {
  it("counts only pages Google answered for", () => {
    const list = rows(), url = (key: string) => by(key, list).url;
    const res = onGoogle(list, [{ url: url("/"), verdict: "PASS" }, { url: url("book:tide"), verdict: "NEUTRAL", coverageState: "Crawled - currently not indexed" }, { url: url("book:press"), verdict: "UNKNOWN", error: true }]);
    expect([res.on, res.of, res.out.map(o => [o.row.key, o.why])]).toEqual([1, 2, [["book:tide", "Google has read it but not listed it yet"]]]);
    expect(whyLeftOut({ url: "", verdict: "NEUTRAL" })).toBe("Google hasn’t come across it yet");
  });
  it("names pages nothing links to", () => {
    expect(unlinked(rows()).map(r => r.key)).toEqual(["page:submissions"]);
  });
  it("lists old addresses opened twice or more, without live and sent-on ones, and guesses the page", () => {
    const report: any = { notFound: [["/shop/tide-old", 14], ["/shop/once", 1], ["/page/submissions", 5], ["/sent", 9]].map(([pagePath, eventCount]) => ({ pagePath, pageReferrer: "", eventCount })) };
    expect(lostAddresses(report, rows(), [{ from: "/sent", to: "/" }], [])).toEqual([{ path: "/shop/tide-old", times: 14, to: "/books/tide" }]);
    expect(lostAddresses({} as any, rows(), [], [])).toBeNull();
  });
});

describe("sales from Google", () => {
  const order = (day: string, landingPage: string, more: any = {}) => ({ id: day + landingPage, createdAt: `${day}T16:00:00Z`, paymentStatus: "paid", status: "completed", paymentMethod: "Stripe", total: 50, acquisition: { source: "google", medium: "organic", landingPage }, customer: { email: "a@example.com" }, ...more }) as any;
  it("counts paid orders that began in Google's own results, less refunds", () => {
    const res = googleSales([order("2026-12-20", "/books/tide"), order("2026-12-21", "/books/tide", { refundedAmountMinor: 1000 }), order("2026-12-22", "/books/gone"), order("2026-12-22", "/", { paymentStatus: "unpaid" }), order("2026-12-22", "/", { acquisition: { source: "google", medium: "cpc", landingPage: "/" } }), order("2026-11-20", "/")], rows(), shop, seoRange(28, NOW, 0));
    expect(res).toMatchObject({ recorded: true, orders: 3, sold: 140, before: 50 });
    expect(res.pages.map(p => [p.name, p.orders])).toEqual([["tide", 2], ["Other pages", 1]]);
  });
  it("leaves out an order from Gmail that was once saved as Google", () => {
    const gmail = order("2026-12-20", "/", { acquisition: { source: "google", medium: "organic", landingPage: "/", referrer: "mail.google.com" } });
    expect(googleSales([gmail], rows(), shop, seoRange(28, NOW, 0))).toMatchObject({ recorded: true, orders: 0 });
  });
  it("says so when no order knows where it began", () => {
    expect(googleSales([order("2026-12-20", "/", { acquisition: undefined })], rows(), shop, seoRange(28, NOW, 0)).recorded).toBe(false);
  });
});

describe("did it help", () => {
  const changes = [{ key: "book:tide", name: "Tide", day: "2026-11-20" }, { key: "book:press", name: "Press", day: "2026-12-20" }];
  it("asks from four weeks before the first change that is ready", () => {
    expect(visitsFrom(changes, NOW)).toBe("2026-10-23");
    expect(visitsFrom([changes[1]], NOW)).toBeNull();
  });
  it("compares four weeks on each side, leaving out the day itself", () => {
    const v = (day: string, clicks: number) => ({ day, page: `${SITE}/books/tide`, clicks });
    const res = changeResults(changes, [v("2026-10-22", 9), v("2026-10-23", 2), v("2026-11-20", 9), v("2026-11-21", 3), v("2026-12-18", 4), v("2026-12-19", 9)], shop, NOW);
    expect(res[0]).toMatchObject({ name: "Tide", visits: { before: 2, after: 7 } });
    expect(res[1]).toMatchObject({ name: "Press", wait: 21 });
    expect(res[1].visits).toBeUndefined();
  });
});
