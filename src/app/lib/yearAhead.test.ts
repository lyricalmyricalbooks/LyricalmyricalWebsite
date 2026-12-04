// "One year later": the shop's date rules run with the clock moved ahead, across New Year's Eve (Toronto evening
// while UTC is already the next year), a year with a 53rd ISO week, both daylight-saving changes and a leap day.
// Nothing here breaks from use; these break from time passing. Reliability plan, round 6 (4 December 2026).
import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";
import { shopDate, preorderActive, linePreorderOpen, waitingPreorderLines } from "../../shared/preorder";
import { saleWindowOpen, saleEndDate } from "../../shared/promotions";
import { addDays, shopDayKey, orderDay } from "./shopDay";
import { resolveRange, trafficShift, yearEarlier } from "../admin/overview/overviewRange";
import { shopYear as adminShopYear, risoLayout as adminRisoLayout } from "../admin/emailTheme";

const require = createRequire(import.meta.url);
const { lastWeek } = require("../../../functions/weeklySummary.js");
const { discountDateState, releaseArrived, shopDate: serverShopDate } = require("../../../functions/paymentGuards.js");
const { giftCardProblem, expiryChange } = require("../../../functions/giftCards.js");
const { buildOrderDigest } = require("../../../functions/orderDigest.js");
const { planThemeSchedule } = require("../../../functions/themeSchedule.js");
const { reversalWatched, REVERSAL_WINDOW_MS } = require("../../../functions/stripeRecovery.js");
const { backupFoldersToPrune } = require("../../../functions/sweepLimits.js");
const { createRateReader, FRESH_MS } = require("../../../functions/exchangeRates.js");
const { pruneOldCarts, CART_KEEP_DAYS } = require("../../../functions/cartCleanup.js");
const { shopYear, risoLayout, slipLayout } = require("../../../functions/emailTheme.js");

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(iso);
// Toronto 23:30 on 31 Dec 2026 = 04:30 UTC on 1 Jan 2027.
const NYE = at("2026-12-31T23:30:00-05:00");
const NEW_YEAR = at("2027-01-01T00:30:00-05:00");
const A_YEAR_ON = at("2027-12-04T15:00:00-05:00");

afterEach(() => { vi.useRealTimers(); });

describe("which day it is, a year from now", () => {
  it("New Year's Eve evening is still the 31st in Toronto (and in every copy of the rule)", () => {
    expect(new Date(NYE).toISOString().slice(0, 10)).toBe("2027-01-01"); // UTC has already moved on
    for (const day of [shopDate(new Date(NYE)), serverShopDate(new Date(NYE)), shopDayKey(NYE), orderDay(new Date(NYE).toISOString())]) {
      expect(day).toBe("2026-12-31");
    }
    expect(shopDate(new Date(NEW_YEAR))).toBe("2027-01-01");
  });

  it("day arithmetic never skips or repeats a day across daylight saving, New Year or a leap day", () => {
    expect(addDays("2027-03-13", 1)).toBe("2027-03-14");
    expect(addDays("2027-03-14", 1)).toBe("2027-03-15");
    expect(addDays("2027-11-06", 1)).toBe("2027-11-07");
    expect(addDays("2027-11-07", 1)).toBe("2027-11-08");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    let key = "2027-01-01";
    for (let i = 0; i < 366; i++) key = addDays(key, 1);
    expect(key).toBe("2028-01-02");
    // Toronto days counted hour by hour over a year: 365 distinct days, none repeated or missing.
    const days = new Set<string>();
    for (let t = at("2027-01-01T12:00:00-05:00"); t < at("2028-01-01T00:00:00-05:00"); t += 3_600_000) days.add(shopDayKey(t));
    expect(days.size).toBe(365);
  });

  it("email footers show the shop's year, not the server's (UTC) year, on New Year's Eve", () => {
    expect(shopYear(new Date(NYE))).toBe(2026);
    expect(shopYear(new Date(NEW_YEAR))).toBe(2027);
    expect(adminShopYear(new Date(NYE))).toBe(2026);
    vi.useFakeTimers();
    vi.setSystemTime(NYE);
    expect(risoLayout("<p>x</p>")).toContain("2026");
    expect(risoLayout("<p>x</p>")).not.toContain("2027");
    expect(slipLayout("<p>x</p>")).not.toContain("2027");
    expect(adminRisoLayout("<p>x</p>")).toBe(risoLayout("<p>x</p>"));
  });
});

describe("Monday summary weeks", () => {
  it("covers the week across New Year, including a 53rd ISO week", () => {
    // Monday 4 Jan 2027, 08:00 Toronto: last week is Mon 28 Dec 2026 – Sun 3 Jan 2027 (ISO week 53 of 2026).
    expect(lastWeek(at("2027-01-04T08:00:00-05:00"))).toEqual({ start: "2026-12-28", end: "2027-01-03", prevStart: "2026-12-21", prevEnd: "2026-12-27" });
  });

  it("is the same Monday-to-Sunday on daylight-saving weeks and a year on", () => {
    expect(lastWeek(at("2027-03-15T08:00:00-04:00"))).toMatchObject({ start: "2027-03-08", end: "2027-03-14" });
    expect(lastWeek(at("2027-11-08T08:00:00-05:00"))).toMatchObject({ start: "2027-11-01", end: "2027-11-07" });
    expect(lastWeek(at("2028-03-06T08:00:00-05:00"))).toMatchObject({ start: "2028-02-28", end: "2028-03-05" });
    // A run late on Sunday evening Toronto time (already Monday in UTC) still means the week that ends that day's eve.
    expect(lastWeek(at("2027-12-05T22:00:00-05:00"))).toMatchObject({ start: "2027-11-22", end: "2027-11-28" });
  });

  it("every Monday for two years gives seven-day weeks that follow on without gaps", () => {
    let prev: any = null;
    for (let t = at("2027-01-04T08:00:00-05:00"); t < at("2029-01-01T08:00:00-05:00"); t += 7 * DAY) {
      const w = lastWeek(t);
      expect(addDays(w.start, 6)).toBe(w.end);
      expect(addDays(w.prevEnd, 1)).toBe(w.start);
      if (prev) expect(addDays(prev.end, 1)).toBe(w.start);
      prev = w;
    }
  });
});

describe("discounts, sales, gift cards and pre-orders over time", () => {
  it("a code whose last day is 31 Dec works all New Year's Eve evening and stops on 1 Jan", () => {
    const code = { startDate: "2026-12-01", expiryDate: "2026-12-31" };
    expect(discountDateState(code, new Date(NYE))).toBe(null);
    expect(discountDateState(code, new Date(NEW_YEAR))).toBe("expired");
    expect(discountDateState({ startDate: "2027-01-01" }, new Date(NYE))).toBe("not_started");
    expect(discountDateState({ startDate: "2027-01-01" }, new Date(NEW_YEAR))).toBe(null);
  });

  it("leap-day and far-off dates behave", () => {
    expect(discountDateState({ expiryDate: "2028-02-29" }, new Date(at("2028-02-29T23:00:00-05:00")))).toBe(null);
    expect(discountDateState({ expiryDate: "2028-02-29" }, new Date(at("2028-03-01T00:10:00-05:00")))).toBe("expired");
    expect(discountDateState({ startDate: "2099-01-01", expiryDate: "2099-12-31" }, new Date(A_YEAR_ON))).toBe("not_started");
    expect(discountDateState({ startDate: "2000-01-01", expiryDate: "2001-01-01" }, new Date(A_YEAR_ON))).toBe("expired");
    expect(discountDateState({}, new Date(at("2099-06-01T12:00:00Z")))).toBe(null);
  });

  it("a book sale ending 31 Dec is on all evening and off on New Year's Day", () => {
    const book = { isOnSale: true, salePrice: 10, saleStartsAt: "2026-12-26", saleEndsAt: "2026-12-31" };
    expect(saleWindowOpen(book, new Date(NYE))).toBe(true);
    expect(saleEndDate(book, new Date(NYE))).toBe("2026-12-31");
    expect(saleWindowOpen(book, new Date(NEW_YEAR))).toBe(false);
    expect(saleWindowOpen({ saleStartsAt: "2099-01-01" }, new Date(A_YEAR_ON))).toBe(false);
  });

  it("a gift card expiring on 31 Dec works that evening and not after; old, far-off and leap-day expiries are sensible", () => {
    const card = { enabled: true, balanceMinor: 2500, expiresOn: "2026-12-31" };
    expect(giftCardProblem(card, { now: new Date(NYE) })).toBe(null);
    expect(giftCardProblem(card, { now: new Date(NEW_YEAR) })).toBe("expired");
    expect(giftCardProblem({ ...card, expiresOn: "2001-01-01" }, { now: new Date(A_YEAR_ON) })).toBe("expired");
    expect(giftCardProblem({ ...card, expiresOn: "2099-12-31" }, { now: new Date(A_YEAR_ON) })).toBe(null);
    expect(giftCardProblem({ ...card, expiresOn: "" }, { now: new Date(at("2099-01-01T12:00:00Z")) })).toBe(null);
    // Setting an expiry: today (Toronto) is allowed on New Year's Eve evening, yesterday is not, 29 Feb only in leap years.
    expect(() => expiryChange({}, "2026-12-31", { now: new Date(NYE) })).not.toThrow();
    expect(() => expiryChange({}, "2026-12-30", { now: new Date(NYE) })).toThrow(/today or a later date/);
    expect(() => expiryChange({}, "2028-02-29", { now: new Date(A_YEAR_ON) })).not.toThrow();
    expect(() => expiryChange({}, "2027-02-29", { now: new Date(A_YEAR_ON) })).toThrow(/real date/);
  });

  it("a book released on 1 Jan is a pre-order all New Year's Eve and on sale at midnight Toronto", () => {
    const book = { preorder: true, publishDate: "2027-01-01" };
    expect(preorderActive(book, new Date(NYE))).toBe(true);
    expect(preorderActive(book, new Date(NEW_YEAR))).toBe(false);
    expect(releaseArrived("2027-01-01", new Date(NYE).toISOString())).toBe(false);
    expect(releaseArrived("2027-01-01", new Date(NEW_YEAR).toISOString())).toBe(true);
    expect(linePreorderOpen({ preorder: true, releaseDate: "2027-01-01" }, new Date(NYE))).toBe(true);
    expect(linePreorderOpen({ preorder: true, releaseDate: "2027-01-01" }, new Date(NEW_YEAR))).toBe(false);
    // Far ahead stays a pre-order; a date long past is simply on sale.
    expect(preorderActive({ preorder: true, publishDate: "2099-05-01" }, new Date(A_YEAR_ON))).toBe(true);
    expect(preorderActive({ preorder: true, publishDate: "1999-05-01" }, new Date(A_YEAR_ON))).toBe(false);
    const order = { items: [{ preorder: true, releaseDate: "2027-01-01", format: "Paperback" }] };
    expect(waitingPreorderLines(order, {}, new Date(NYE))).toHaveLength(1);
    expect(waitingPreorderLines(order, {}, new Date(NEW_YEAR))).toHaveLength(0);
  });
});

describe("the admin Overview's date ranges", () => {
  it("'This year' and 'Last month' on 1 January", () => {
    const ytd = resolveRange("ytd", { now: NEW_YEAR });
    expect([ytd.startKey, ytd.endKey, ytd.days]).toEqual(["2027-01-01", "2027-01-01", 1]);
    const last = resolveRange("lastMonth", { now: NEW_YEAR });
    expect([last.startKey, last.endKey]).toEqual(["2026-12-01", "2026-12-31"]);
    // On New Year's Eve evening it is still 2026 for the Overview.
    expect(resolveRange("ytd", { now: NYE }).startKey).toBe("2026-01-01");
    expect(resolveRange("mtd", { now: NYE }).startKey).toBe("2026-12-01");
  });

  it("'same days last year' handles leap day, and the traffic shift covers the evening hours", () => {
    expect(yearEarlier("2028-02-29")).toBe("2027-02-28");
    expect(yearEarlier("2027-01-01")).toBe("2026-01-01");
    const r = resolveRange("today", { now: at("2028-02-29T21:00:00-05:00"), compare: "lastYear" });
    expect([r.startKey, r.prevStartKey]).toEqual(["2028-02-29", "2027-02-28"]);
    expect(trafficShift(resolveRange("today", { now: NYE }), NYE)).toBe(1);
    expect(trafficShift(resolveRange("today", { now: NEW_YEAR }), NEW_YEAR)).toBe(0); // 00:30 Toronto is 05:30 UTC, the same day
    expect(trafficShift(resolveRange("today", { now: A_YEAR_ON }), A_YEAR_ON)).toBe(0);
  });

  it("12 months back from a year on spans 365 days and a 2-year custom range is capped, not broken", () => {
    const r = resolveRange("365d", { now: A_YEAR_ON });
    expect([r.startKey, r.endKey, r.days]).toEqual(["2026-12-05", "2027-12-04", 365]);
    const c = resolveRange("custom", { now: A_YEAR_ON, custom: { from: "2020-01-01", to: "2030-01-01" } });
    expect(c.endKey).toBe("2027-12-04");
    expect(c.days).toBe(731);
  });
});

describe("sweeps and keep-for windows a year on", () => {
  it("the daily digest counts days the same way across New Year", () => {
    const order = { id: "o1", orderId: "LM-1", paymentStatus: "paid", paidAt: "2026-12-28T15:00:00Z", createdAt: "2026-12-28T15:00:00Z", items: [{ format: "Paperback", quantity: 1 }] };
    const digest = buildOrderDigest([order], new Map(), at("2027-01-01T08:00:00-05:00"));
    expect(digest.unshipped.map((o: any) => o.days)).toEqual([3]);
  });

  it("scheduled designs start and end on time across New Year", () => {
    const entries = [
      { id: "ny", kind: "campaign", status: "scheduled", startAt: "2027-01-01T05:00:00.000Z", endAt: "2027-01-08T05:00:00.000Z", design: { x: 1 } },
      { id: "old", kind: "campaign", status: "live", startAt: "2026-12-01T05:00:00.000Z", endAt: "2027-01-01T05:00:00.000Z", design: { x: 2 } },
    ];
    expect(planThemeSchedule(entries, NYE)).toEqual([]);
    expect(planThemeSchedule(entries, NEW_YEAR)).toEqual([{ type: "end", id: "old" }, { type: "start", id: "ny" }]);
    expect(planThemeSchedule([{ ...entries[0], endAt: "2027-01-01T05:10:00.000Z" }], A_YEAR_ON)).toEqual([{ type: "skip", id: "ny", reason: "ended-before-start" }]);
  });

  it("the refund/dispute watch lets go of payments after its window, whatever the year", () => {
    const order = { paymentStatus: "paid", stripePaymentIntentId: "pi_1", paidAt: "2026-12-31T23:00:00Z" };
    expect(reversalWatched(order, at("2026-12-31T23:00:00Z") + REVERSAL_WINDOW_MS - 1000)).toBe(true);
    expect(reversalWatched(order, at("2026-12-31T23:00:00Z") + REVERSAL_WINDOW_MS + 1000)).toBe(false);
  });

  it("old backup folders are cleared across New Year and a leap day, never the newest", () => {
    const folders = ["backups/2026-12-15/", "backups/2026-12-20/", "backups/2027-01-02/", "backups/2027-01-04/", "backups/notes/"];
    expect(backupFoldersToPrune(folders, new Date(at("2027-01-04T08:17:00Z")), 14).sort()).toEqual(["backups/2026-12-15/", "backups/2026-12-20/"]);
    expect(backupFoldersToPrune(["backups/2027-01-01/"], new Date(A_YEAR_ON), 14)).toEqual([]);
    expect(backupFoldersToPrune(["backups/2028-02-29/", "backups/2028-03-20/"], new Date(at("2028-03-20T08:17:00Z")), 14)).toEqual(["backups/2028-02-29/"]);
  });

  it("exchange rates saved last year are refreshed, not used as fresh", async () => {
    const stored = { usd: 0.7, eur: 0.65, fetchedAt: "2026-12-04T12:00:00Z" };
    const db = { collection: () => ({ doc: () => ({ get: async () => ({ data: () => stored }), set: async () => {} }) }) };
    let fetched = 0;
    const fetchImpl = async () => { fetched++; return { ok: true, json: async () => ({ result: "success", rates: { USD: 0.72, EUR: 0.66 }, time_last_update_unix: A_YEAR_ON / 1000 }) }; };
    const read = createRateReader({ db, fetchImpl, now: () => A_YEAR_ON, log: { warn: () => {} } });
    const rates = await read();
    expect(fetched).toBe(1);
    expect(rates.usd).toBe(0.72);
    expect(A_YEAR_ON - at(stored.fetchedAt)).toBeGreaterThan(FRESH_MS);
  });

  it("old carts are pruned by the same 30-day rule a year on", async () => {
    const cutoffs: string[] = [];
    const db = {
      collection: () => {
        const q: any = { where: (f: string, _op: string, v: any) => { if (f === "updatedAt") cutoffs.push(v); return q; }, orderBy: () => q, limit: () => q, get: async () => ({ empty: true, docs: [], size: 0 }) };
        return q;
      },
      batch: () => ({ delete() {}, commit: async () => {} }),
    };
    await pruneOldCarts(db, A_YEAR_ON);
    expect(cutoffs[0]).toBe(new Date(A_YEAR_ON - CART_KEEP_DAYS * DAY).toISOString());
    expect(cutoffs[0].slice(0, 10)).toBe("2027-11-04");
  });
});
