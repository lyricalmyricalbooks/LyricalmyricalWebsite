import { describe, expect, it } from "vitest";
import type { Ga4Report } from "../googleAnalytics";
import type { Order } from "./overviewInsights";
import { boughtWords, buyingSteps, cameWords, checkoutTrouble, deliveryPutOff, firstAndLast, firstThenLast, groupOfSource, notesPerBar, sourcePlaces, stepChoices, topPages, worthDoing, type WorthInput } from "./visitorsPage";
import { countryName } from "./countryName";
import type { Trust } from "./trafficTrust";

let n = 0;
const order = (o: Record<string, unknown> = {}): Order => ({ id: `o${++n}`, createdAt: "2027-01-10T15:00:00Z", paymentStatus: "paid", status: "paid", paymentMethod: "Stripe", total: 50, items: [], customer: { email: `r${n}@example.com` }, ...o }) as unknown as Order;
const report = (r: Partial<Ga4Report>) => r as Ga4Report;
const fine = { tone: "mint", chip: "All counting", rows: [], note: null, fix: false } as Trust;

describe("the period in words", () => {
  it("says who came, against what, and who bought", () => {
    expect(cameWords(40, 34, "the 30 days before")).toBe("people came by, 6 more than the 30 days before.");
    expect(cameWords(1, 3, "last week")).toBe("person came by, 2 fewer than last week.");
    expect(cameWords(5, 5, "last week")).toBe("people came by, the same as last week.");
    expect(cameWords(5, 0, "last week")).toBe("people came by.");
    expect([0, 1, 9, 35].map(n => boughtWords(n))).toEqual(["Nobody bought yet.", "One bought.", "Nine bought.", "35 bought."]);
  });
  it("puts each note on the bar that covers its day", () => {
    expect(notesPerBar(["2027-01-01", "2027-01-08"], "2027-01-12", [{ day: "2027-01-03", text: "Fair" }, { day: "2027-01-12", text: "Email" }, { day: "2027-01-13", text: "Later" }] as any)).toEqual([["Fair"], ["Email"]]);
  });
});

describe("where they came from", () => {
  it("lets big sites stand alone and adds small ones of a kind together", () => {
    expect(["chatgpt.com", "perplexity.ai"].map(s => groupOfSource(s).key)).toEqual(["ai", "ai"]);
    expect(groupOfSource("instagram.com").name).toBe("Instagram");
    expect(groupOfSource("photobookstore.example").key).toBe("sites");
    expect(groupOfSource("winter-postcard").key).toBe("links");
    expect(groupOfSource("").key).toBe("unknown");
  });
  const places = sourcePlaces({
    report: report({ sources: [{ sessionSource: "chatgpt.com", activeUsers: 9 }, { sessionSource: "perplexity.ai", activeUsers: 3 }, { sessionSource: "google", activeUsers: 20 }] as any, sourcePages: [{ sessionSource: "google", landingPage: "/", activeUsers: 12 }], firstSources: [{ firstUserSource: "google", activeUsers: 30 }] }),
    shopSources: {}, books: [], orders: [order({ acquisition: { source: "google" } }), order({ acquisition: { source: "google" }, trade: { account: "b1" } }), order()],
  });
  it("joins visits, first pages and the shop's own orders, without bookshops", () => {
    expect(places.map(p => [p.key, p.came, p.orders.length, p.money])).toEqual([["google", 20, 1, 50], ["ai", 12, 0, 0], ["unknown", 0, 1, 50]]);
    expect(places[0]).toMatchObject({ foundFirst: 30, pages: [{ people: 12 }], inside: [] });
    expect(places[1].inside.map(x => x.came)).toEqual([9, 3]);
  });
  it("doesn't know the first pages from the shop's own count", () => {
    expect(sourcePlaces({ report: null, shopSources: { google: 4 }, orders: [], books: [] })[0]).toMatchObject({ came: 4, pages: null, foundFirst: null });
  });
  it("adds the pages past the first few together", () => {
    expect(topPages([5, 4, 3, 2].map(people => ({ label: `p${people}`, people })), 2)).toEqual([{ label: "p5", people: 5 }, { label: "p4", people: 4 }, { label: "Other pages", people: 5 }]);
  });
});

describe("first and last visit", () => {
  const moved = order({ acquisition: { source: "google", firstSource: "instagram" } });
  it("counts what found each buyer beside what brought them to buy", () => {
    const r = firstAndLast([moved, order({ acquisition: { source: "google" } })])!;
    expect(r.rows.map(x => [x.key, x.found, x.closed])).toEqual([["google", 1, 2], ["instagram", 1, 0]]);
    expect(r.changed).toEqual([moved]);
    expect(firstThenLast(moved)).toBe("Instagram first, then Google");
  });
  it("leaves out orders from before the shop kept the first visit", () => {
    expect(firstAndLast([order({ createdAt: "2026-12-20T15:00:00Z", acquisition: { source: "google" } })])).toBeNull();
  });
});

describe("five steps to a sale", () => {
  const phone = order({ metadata: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile" }, customer: { email: "a@example.com", address: { country: "IT" } } });
  const split = (key: string, value: string, people: number[]) => ["session_start", "view_item", "add_to_cart", "begin_checkout"].map((eventName, i) => ({ [key]: value, eventName, activeUsers: people[i] }));
  const r = report({ deviceSteps: [...split("deviceCategory", "mobile", [100, 40, 10, 5]), ...split("deviceCategory", "desktop", [50, 30, 9, 6])] as any, countrySteps: split("country", "Italy", [20, 12, 3, 2]) as any, sourceSteps: split("sessionSource", "google", [60, 30, 9, 4]) as any });
  const at = (filter: any, rep: Ga4Report | null = r) => buyingSteps({ filter, report: rep, orders: [phone, order()], visitors: 150, funnel: { view: 500, add_to_cart: 25, checkout_start: 12 } });
  it("counts people at every step, and marks where most are lost", () => {
    const steps = at({ by: "all" })!;
    expect(steps.map(s => s.n)).toEqual([150, 70, 19, 11, 2]);
    expect(steps.map(s => s.left)).toEqual([null, 80, 51, 8, 9]);
    expect(steps.filter(s => s.worst).map(s => s.key)).toEqual(["purchase"]);
    expect(at({ by: "all" }, null)!.map(s => s.n)).toEqual([150, 500, 25, 12, 2]);
  });
  it("splits by device, country and source, with the orders that match", () => {
    expect(at({ by: "device", key: "mobile" })!.map(s => s.n)).toEqual([100, 40, 10, 5, 1]);
    expect(at({ by: "country", key: "Italy" })!.at(-1)!.orders).toEqual([phone]);
    expect(at({ by: "source", key: "google" })!.map(s => s.n)).toEqual([60, 30, 9, 4, 0]);
    expect(at({ by: "country", key: "Italy" }, report({}))).toBeNull();
    expect(stepChoices(r)).toEqual({ devices: true, sources: [["google", "Google"]], countries: ["Italy"] });
  });
});

describe("checkout trouble", () => {
  const open = (o: Record<string, unknown>) => order({ paymentStatus: "unpaid", status: "pending", total: 40, ...o });
  const range = { startKey: "2027-01-01", endKey: "2027-01-31" }, now = Date.parse("2027-01-20T12:00:00Z");
  it("adds up what was left unpaid, once for each shopper, without those who came back", () => {
    const back = { customer: { email: "Back@example.com" } }, twice = { customer: { email: "two@example.com" } };
    const all = [open(back), open(twice), open({ ...twice, createdAt: "2027-01-11T15:00:00Z", total: 60 }), open({ createdAt: "2027-01-20T11:50:00Z" }), open({ createdAt: "2026-12-10T15:00:00Z" })];
    const paid = [order({ customer: { email: "back@example.com" }, createdAt: "2027-01-12T15:00:00Z" })];
    const t = checkoutTrouble([{ date: "2027-01-10", checkout: { declined: 2, fields: 4 } }] as any, [{ date: "2027-01-10", checkout: { declined: 2 } }] as any, [...all, ...paid], range, now);
    expect(t).toMatchObject({ recorded: true, declined: 2, missing: 4, failed: 0, atStake: 60 });
    expect(t.unpaid).toHaveLength(1);
  });
  it("says when it was never counted", () => expect(checkoutTrouble([], [], [], range, now).recorded).toBe(false));
  it("leaves out a bookshop's order, and a shopper who paid and was refunded later", () => {
    const who = { customer: { email: "r@example.com" } };
    const all = [open({ total: 900, trade: { account: "shop" } }), open(who), order({ ...who, paymentStatus: "refunded", createdAt: "2027-01-12T15:00:00Z" })];
    expect(checkoutTrouble([], [], all, range, now)).toMatchObject({ atStake: 0, unpaid: [] });
  });
});

describe("put off by delivery", () => {
  it("counts who saw the price and went no further, one row a country", () => {
    const days = [{ date: "2027-01-10", deliveryTo: { Italy_seen: 6, Italy_pay: 1, IT_seen: 1, Canada_seen: 9, Canada_pay: 8 } }] as any;
    expect(deliveryPutOff(days, days)).toEqual([{ country: "Italy", saw: 7, paid: 1, left: 6 }, { country: "Canada", saw: 9, paid: 8, left: 1 }]);
    expect(deliveryPutOff([], [])).toBeNull();
  });
  it("names a country one way", () => expect(["US", "usa", "United States"].map(countryName)).toEqual(["United States", "United States", "United States"]));
});

describe("worth doing", () => {
  const base: WorthInput = { trust: fine, places: [], trouble: null, delivery: null, report: null, orders: [], titles: [] };
  it("says nothing when nothing stands out", () => expect(worthDoing(base)).toEqual([]));
  it("names the surest loss first, three at most", () => {
    const rows = worthDoing({ ...base, trust: { ...fine, tone: "amber", chip: "Google stopped counting", fix: true },
      trouble: { recorded: true, missing: 0, declined: 2, failed: 1, unpaid: [], atStake: 0 }, delivery: [{ country: "Italy", saw: 10, paid: 2, left: 8 }],
      orders: [order()], places: [{ key: "ai", name: "ChatGPT and other AI", hint: "", tint: "lilac", came: 40, orders: [], money: 0, inside: [], pages: null, foundFirst: null }] });
    expect(rows.map(r => r.key)).toEqual(["trust", "checkout", "delivery"]);
    expect(rows[2].why).toBe("10 people saw the price, 2 went on to pay.");
  });
  it("needs enough people on both before it blames the phone", () => {
    const steps = (mobile: number[], desktop: number[]) => report({ deviceSteps: [["mobile", mobile], ["desktop", desktop]].flatMap(([deviceCategory, p]) => ["session_start", "view_item", "add_to_cart", "begin_checkout"].map((eventName, i) => ({ deviceCategory, eventName, activeUsers: (p as number[])[i] }))) as any });
    expect(worthDoing({ ...base, report: steps([100, 50, 30, 3], [100, 50, 30, 20]) }).map(r => r.title)).toEqual(["Few phones get to paying"]);
    expect(worthDoing({ ...base, report: steps([9, 5, 3, 0], [100, 50, 30, 20]) })).toEqual([]);
  });
});
