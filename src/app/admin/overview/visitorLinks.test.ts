import { describe, expect, it } from "vitest";
import type { Ga4Report } from "../googleAnalytics";
import type { Order } from "./overviewInsights";
import { autoMarks, campaignFor, cleanLinks, costOf, linkAddress, linkEver, linkRows, marksIn, postReport, postWindow, siteRows, suggestedName, takenNames, dayProblem, type VisitorLink } from "./visitorLinks";

const SHOP = "https://shop.example";
let n = 0;
const order = (o: Record<string, unknown> = {}, came: Record<string, unknown> = {}): Order => ({ id: `o${++n}`, createdAt: "2027-01-10T17:00:00Z", paymentStatus: "paid", total: 50, items: [], acquisition: JSON.stringify({ source: "instagram", medium: "social", firstSeenAt: "2027-01-10T16:00:00Z", ...came }), ...o }) as unknown as Order;
const link = (o: Partial<VisitorLink> = {}): VisitorLink => ({ id: "l1", name: "Low Tide story", place: "story", path: "/books/low-tide", campaign: "low-tide-story", day: "2027-01-10", mark: true, cost: null, ...o });

describe("a link", () => {
  it("carries where it was put and its own name, on any page of the shop", () => {
    expect(linkAddress(link(), SHOP)).toBe(`${SHOP}/books/low-tide?utm_source=instagram&utm_medium=social&utm_campaign=low-tide-story`);
    expect(linkAddress(link({ path: "/?catalog=true" }), SHOP)).toContain("?catalog=true&utm_source=instagram");
  });
  it("gets a name no other link has", () => {
    expect(campaignFor("Été: Low Tide!", [])).toBe("ete-low-tide");
    expect(campaignFor("Low Tide", ["low-tide", "low-tide-2"])).toBe("low-tide-3");
    expect(campaignFor("本", [])).toBe("link");
    expect(["Launch", "Welcome"].map(x => campaignFor(x, []))).toEqual(["launch-2", "welcome-2"]);
    expect(campaignFor("Low Tide", takenNames({ links: [], gone: [] }, [{ links: { "low-tide": 2 } }] as any, [order({}, { campaign: "low-tide-2" })]))).toBe("low-tide-3");
    expect(campaignFor("x".repeat(90), ["x".repeat(34)]).length).toBeLessThanOrEqual(40);
  });
  it("suggests a name", () => expect(suggestedName("Low Tide", "Instagram story", "2027-01-10")).toBe("Low Tide, Instagram story, January"));
  it("drops what can't be a link, and a second one with the same name", () => {
    expect(cleanLinks([link(), link({ id: "l2" }), link({ id: "l3", campaign: "b", path: "//evil.example" }), { id: "x" }, null])).toEqual([link()]);
    expect(cleanLinks("no")).toEqual([]);
  });
  it("takes only a real day", () => expect(["2027-01-10", "0002-01-10", "", "2027-02-01"].map(d => !!dayProblem(d, "2027-01-12"))).toEqual([false, true, true, true]));
  it("reads a cost", () => expect(["$1,040.50", "", "40", "forty", "-3"].map(costOf)).toEqual([1040.5, null, 40, undefined, undefined]));
});

describe("what each one brought", () => {
  const days = [{ date: "2027-01-10", links: { "low-tide-story": 3, bag_reminder: 2 } }] as any;
  it("takes the larger count, the shop's own orders, and names the shop's emails", () => {
    const report = { campaigns: [{ sessionCampaignName: "low-tide-story", sessionSource: "instagram", sessions: 9 }, { sessionCampaignName: "(direct)", sessions: 50 }] } as unknown as Ga4Report;
    const rows = linkRows({ links: [link(), link({ id: "l2", name: "Quiet one", campaign: "quiet" })], daily: days, dailyAll: days, from: "2027-01-10", report, orders: [order({ refundedAmountMinor: 1000, expectedAmountMinor: 5000 }, { campaign: "Low-Tide-Story" }), order({ trade: { account: "x" } }, { campaign: "low-tide-story" }), order()] });
    expect(rows.map(r => [r.name, r.at, r.came, r.orders.length, r.money])).toEqual([["Low Tide story", "Instagram story", 9, 1, 40], ["Bag reminder", "Your shop's emails", 2, 0, 0], ["Quiet one", "Instagram story", 0, 0, 0]]);
  });
  it("never says zero for visits that were never counted", () => expect(linkRows({ links: [link()], daily: [], dailyAll: [], from: "2027-01-10", report: null, orders: [] })[0].came).toBeNull());
  it("says not counted, never none, when the days began before the counting did", () => {
    const row = (from: string) => linkRows({ links: [], daily: days, dailyAll: days, from, report: null, orders: [order({}, { source: "shop_email", campaign: "welcome" })] }).find(r => r.key === "welcome")!;
    expect([row("2027-01-01").came, row("2027-01-10").came]).toEqual([null, 0]);
  });
  it("adds up everything a link ever brought", () => expect(linkEver(link(), [order({}, { campaign: "low-tide-story" }), order()])).toMatchObject({ money: 50 }));
});

describe("the week after", () => {
  it("compares as many days as have passed, seven at most", () => {
    expect(postWindow("2027-01-10", "2027-01-30")).toEqual({ days: 7, from: "2027-01-10", to: "2027-01-16", beforeFrom: "2027-01-03" });
    expect(postWindow("2027-01-10", "2027-01-13")).toMatchObject({ days: 3, to: "2027-01-12", beforeFrom: "2027-01-07" });
    expect(postWindow("2027-01-10", "2027-01-10").days).toBe(0);
  });
  it("counts visits, orders, money and the books that did better", () => {
    const daily = [{ date: "2027-01-05", visits: 10, bookViews: { a: 2, b: 5 } }, { date: "2027-01-11", visits: 25, bookViews: { a: 9, b: 1 } }, { date: "2027-01-20", visits: 99 }] as any;
    const r = postReport("2027-01-10", "2027-01-30", daily, [order({ items: [{ bookId: "a", quantity: 2 }] }), order({ createdAt: "2027-01-04T17:00:00Z" }), order({ createdAt: "2027-01-20T17:00:00Z" })], [{ id: "a", title: "Low Tide" }, { id: "b", title: "Night" }] as any, "2026-10-01");
    expect(r).toMatchObject({ came: [10, 25], bought: [1, 1], money: [50, 50], books: [{ id: "a", sold: [0, 2], opened: [2, 9] }] });
    const early = postReport("2027-01-10", "2027-01-30", daily.slice(1), [], [{ id: "a", title: "Low Tide" }] as any, "2027-01-08");
    expect(early.came).toBeNull(); expect(early.books).toEqual([]);
  });
});

describe("marks on the chart", () => {
  it("come from marked links, releases and discounts", () => {
    const marks = autoMarks({ links: [link(), link({ id: "l2", mark: false })], books: [{ id: "b", title: "Low Tide", publishDate: "2027-01-12", status: "published" }, { id: "c", title: "Draft", publishDate: "2027-01-12", status: "draft" }] as any, discounts: [{ id: "d", code: "WINTER15", startDate: "2027-01-02", isActive: true }, { id: "e", code: "OLD" }] });
    expect(marks.map(m => [m.day, m.text])).toEqual([["2027-01-10", "Low Tide story"], ["2027-01-12", "Low Tide came out"], ["2027-01-02", "WINTER15 started"]]);
    expect(marksIn(marks, "2027-01-05", "2027-01-31").map(m => m.day)).toEqual(["2027-01-12", "2027-01-10"]);
  });
});

describe("sites that link to you", () => {
  const before = Array.from({ length: 28 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, sources: { google: 4, "artmetropole com": 2, "printedmatter gallery": 1 } })) as any;
  it("lists other websites only, and marks the ones nobody had come from before", () => {
    const rows = siteRows({ report: null, shopSources: { google: 30, "artmetropole com": 5, "zine example com": 3 }, dailyBefore: before, orders: [order({}, { source: "artmetropole.com", medium: "referral" })], books: [] });
    expect(rows.map(r => [r.site, r.came, r.orders.length, r.isNew])).toEqual([["artmetropole.com", 5, 1, false], ["zine.example.com", 3, 0, true]]);
  });
  it("keeps a site with a rarer ending as one site, in both counts", () => {
    const orders = [order({}, { source: "printedmatter.gallery", medium: "referral" })], shop = siteRows({ report: null, shopSources: { "printedmatter gallery": 4 }, dailyBefore: before, orders, books: [] });
    expect(shop.map(r => [r.site, r.came, r.orders.length, r.isNew])).toEqual([["printedmatter.gallery", 4, 1, false]]);
    const google = siteRows({ report: { sources: [{ sessionSource: "printedmatter.gallery", activeUsers: 6 }] } as any, shopSources: {}, dailyBefore: before, orders, books: [] });
    expect(google.map(r => [r.site, r.came, r.isNew])).toEqual([["printedmatter.gallery", 6, false]]);
  });
  it("calls nothing new from a day or two of earlier counts", () => expect(siteRows({ report: null, shopSources: { "a com": 3 }, dailyBefore: before.slice(0, 2), orders: [], books: [] })[0].isNew).toBe(false));
  it("calls nothing new when there is nothing earlier to compare", () => expect(siteRows({ report: null, shopSources: { "a com": 3 }, dailyBefore: [], orders: [], books: [] })[0].isNew).toBe(false));
});
