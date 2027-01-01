import { createRequire } from "module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { buildWeeklySummary, endedMonth, isMonthReportDay, lastMonthKey, lastWeek, monthPeriod, peopleLine, weeklyHighlights, wordsFor } = require("./weeklySummary");
const { buildWeeklyPdf, weeklyPdfName } = require("./weeklyPdf");
const { readPeople } = require("./googleAnalytics");

const MONDAY = Date.parse("2027-01-04T13:00:00Z"); // 8 in the morning in Toronto
const order = (id, createdAt, extra = {}) => ({ id, createdAt, paymentStatus: "paid", total: 30, customer: { email: `${id}@example.com` }, items: [{ bookId: "b1", name: "Salt Atlas", quantity: 1 }], ...extra });
const titles = new Map([["b1", "Salt Atlas"], ["b2", "Small Weather"]]);

describe("month report", () => {
  it("covers the whole month that ended and the one before, whatever their length", () => {
    expect(lastMonthKey(MONDAY)).toBe("2026-12");
    expect(monthPeriod("2026-12")).toMatchObject({ start: "2026-12-01", end: "2026-12-31", prevStart: "2026-11-01", prevEnd: "2026-11-30" });
    expect(monthPeriod("2027-01")).toMatchObject({ prevStart: "2026-12-01", prevEnd: "2026-12-31" });
    expect(monthPeriod("2028-02").end).toBe("2028-02-29");
    // New Year's Eve in the evening: already January in UTC, still December in Toronto.
    expect(lastMonthKey(Date.parse("2027-01-01T03:00:00Z"))).toBe("2026-11");
  });
  it("goes with the first Monday of a month only, and never for a month still running", () => {
    expect(isMonthReportDay(MONDAY)).toBe(true);
    expect(isMonthReportDay(Date.parse("2027-01-11T13:00:00Z"))).toBe(false);
    expect(endedMonth("2026-12", MONDAY)).toBe("2026-12");
    ["2027-01", "2026-13", "", undefined, "2026-12-01"].forEach(m => expect(endedMonth(m, MONDAY)).toBe(""));
  });
  it("draws a day a bar, talks about the month by name, and keeps a shorter month before short", () => {
    const period = monthPeriod("2026-12");
    const h = weeklyHighlights({ orders: [order("a", "2026-12-31T23:00:00Z"), order("b", "2026-11-30T15:00:00Z")], daily: [{ date: "2026-12-02", visits: 9 }], week: period, bookTitles: titles });
    expect(h.revenueByDay.cur).toHaveLength(31);
    expect(h.revenueByDay.cur[30]).toBe(30);
    expect(h.revenueByDay.prev).toHaveLength(30);
    expect(h.words).toMatchObject({ name: "December 2026", than: "in November" });
    const pdf = buildWeeklyPdf(h);
    expect(pdf.toString("latin1")).toContain("/Count 2");
    expect(weeklyPdfName(period)).toBe("lyricalmyrical-month-report-2026-12.pdf");
    expect(wordsFor(lastWeek(MONDAY)).than).toBe("the week before");
  });
});

describe("a longer month before", () => {
  it("has its last days drawn too", () => {
    const pages = day => buildWeeklyPdf(weeklyHighlights({ orders: [], daily: [{ date: day, visits: 400 }, { date: "2027-02-03", visits: 500 }], week: monthPeriod("2027-02"), bookTitles: titles }));
    expect(pages("2027-01-30").equals(pages("2027-01-31"))).toBe(false);
  });
});

describe("the Monday email's first lines", () => {
  const week = lastWeek(MONDAY);
  const link = p => `https://shop.example${p}`;
  it("says who came in the Visitors page's words, from Google when it answered", () => {
    const daily = [{ date: "2026-12-29", visits: 50 }, { date: "2026-12-22", visits: 40 }];
    const own = buildWeeklySummary({ orders: [order("a", "2026-12-29T15:00:00Z")], daily, week });
    expect(own.html).toContain("50 people came by, 10 more than the week before. One bought.");
    expect(own.html).toContain("Visits (shop counter)");
    const google = buildWeeklySummary({ orders: [order("a", "2026-12-29T15:00:00Z")], daily, week, people: { cur: 20, prev: 25 } });
    expect(google.html).toContain("20 people came by, 5 fewer than the week before.");
    expect(google.html).not.toContain("Visits (shop counter)");
    expect(google.figures.conversion).toBe(5);
  });
  it("leaves a bookshop's order out of who bought", () => {
    expect(peopleLine({ cur: 10, prev: 10 }, { orders: 3, bookshopOrders: 1 }, "the week before")).toBe("10 people came by, the same as the week before. Two bought.");
  });
  it("compares with nothing when nobody counted before, and doesn't say 'yet' of days that are over", () => {
    const daily = [{ date: "2026-12-29", visits: 50 }];
    expect(buildWeeklySummary({ orders: [], daily, week }).html).toContain("50 people came by. Nobody bought.");
    expect(peopleLine({ cur: 20, prev: 0 }, { orders: 1, bookshopOrders: 1 }, "in November")).toBe("20 people came by. Only bookshops bought.");
    expect(buildWeeklySummary({ orders: [], daily, week, people: { cur: 20, prev: 0 } }).html).toContain("Visitors who bought");
  });
  it("offers one thing worth doing, with a button to it, and none when nothing stands out", () => {
    const quiet = buildWeeklySummary({ orders: [], daily: [{ date: "2026-12-29", visits: 5 }], week, bookTitles: titles, link });
    expect(quiet.html).not.toContain("Worth doing");
    const put = buildWeeklySummary({ orders: [], daily: [{ date: "2026-12-29", visits: 5, deliveryTo: { Italy_seen: 6 } }, { date: "2026-12-01", checkout: { declined: 9 } }], week, bookTitles: titles, link });
    expect(put.html).toContain("Worth doing: Delivery puts people off in Italy");
    expect(put.html).toContain("https://shop.example/admin#overview/visitors/buying");
    const book = buildWeeklySummary({ orders: [], daily: [{ date: "2026-12-29", visits: 5, bookViews: { b1: 30, b2: 30, gone: 90 }, bookAdds: { b2: 12 } }], week, bookTitles: titles, link });
    expect(book.html).toContain("Salt Atlas is opened, then left");
    expect(book.html).toContain("https://shop.example/admin#catalog/book/b1");
  });
  it("says the month report is attached only when it is", () => {
    expect(buildWeeklySummary({ orders: [], daily: [], week, monthReport: "December" }).html).toContain("Your December report is attached too.");
    expect(buildWeeklySummary({ orders: [], daily: [], week }).html).not.toContain("report is attached");
  });
});

describe("Google's people for a period", () => {
  const range = { startDate: "2026-12-28", endDate: "2027-01-03", prevStartDate: "2026-12-21", prevEndDate: "2026-12-27" };
  const deps = (body, ok = true, settings = { propertyId: "123456789" }) => ({ readSettings: async () => settings, credentials: async () => ({ accessToken: "t" }), fetchImpl: async () => ({ ok, status: ok ? 200 : 403, json: async () => body }) });
  const reply = (cur, prev) => ({ dimensionHeaders: [{ name: "dateRange" }], metricHeaders: [{ name: "activeUsers" }], rows: [{ dimensionValues: [{ value: "current" }], metricValues: [{ value: String(cur) }] }, { dimensionValues: [{ value: "previous" }], metricValues: [{ value: String(prev) }] }] });
  it("reads both periods, and is null when it can't or counted nobody", async () => {
    expect(await readPeople(range, deps(reply(40, 30)))).toEqual({ cur: 40, prev: 30 });
    expect(await readPeople(range, deps(reply(0, 30)))).toBeNull();
    expect(await readPeople(range, deps({}, false))).toBeNull();
    expect(await readPeople(range, deps({}, true, null))).toBeNull();
  });
});
