import { describe, expect, it } from "vitest";
import { addDays } from "./overviewInsights";
import { changeRows, changeWindow, changeWords, cleanDiary, judge, saleDays, type DiaryEntry } from "./visitorChanges";

const entry = (e: Partial<DiaryEntry> = {}): DiaryEntry => ({ id: "c1", kind: "price", name: "Low Tide", bookId: "a", was: { book: 42 }, now: { book: 38.5 }, labels: {}, day: "2027-01-20", ...e });
/** A count kept since 1 December; `adds` says how many bags each day had. */
const days = (to: string, adds: (day: string) => number) => { const out: any[] = []; for (let d = "2026-12-01"; d <= to; d = addDays(d, 1)) out.push({ date: d, visits: 50, bookViews: { a: 5, b: 20 }, bookAdds: { a: adds(d), b: 2 }, checkout: { delivery: 4, pay: 2 } }); return out; };
const rows = (today: string, adds: (day: string) => number, entries = [entry()], firstDay = "2026-12-01") => changeRows({ entries, daily: days(today, adds), today, firstDay });

describe("changes on the shop", () => {
  it("keeps only what it can read", () => expect(cleanDiary([{ ...entry(), was: null }, { kind: "odd", name: "x", day: "2027-01-01" }, { kind: "price", name: "x", day: "soon" }, null]).map(r => [r.id, r.was])).toEqual([["c1", {}]]));
  it("leaves out what was put back the same day", () => {
    expect(cleanDiary([entry({ now: { book: 42 } }), entry({ id: "o", kind: "order", was: {}, now: {} })]).map(r => r.id)).toEqual(["o"]);
    expect(cleanDiary([entry({ was: { a: 1, b: 2 }, now: { a: 1, b: 3 } })])[0]).toMatchObject({ was: { b: 2 }, now: { b: 3 } });
  });
  it("only compares a count that was kept back then", () => {
    const late = (field: string) => days("2027-02-10", () => 2).map(d => (d.date < "2027-01-20" ? { ...d, [field]: undefined, funnel: { add_to_cart: 3, checkout_start: 2 } } : d));
    const say = (field: string, e: DiaryEntry) => changeRows({ entries: [e], daily: late(field), today: "2027-02-10", firstDay: "2026-12-01" })[0].verdict.kind;
    const post = entry({ kind: "delivery", bookId: null });
    expect([say("bookAdds", entry()), say("checkout", post), say("checkout", entry())]).toEqual(["uncounted", "uncounted", "same"]);
  });
  it("says what changed in a few words", () => {
    expect(changeWords(entry({ kind: "delivery", was: { z_percent: 5 }, now: { z_percent: 8 }, labels: { z_percent: "Canada, share of the order" } }))).toBe("Canada, share of the order, 5% to 8%");
    expect(changeWords(entry())).toBe("Price, $42 to $38.50");
    expect(changeWords(entry({ was: { e_1: 60 }, now: { e_1: 50 }, labels: { e_1: "Signed" } }))).toBe("Signed, $60 to $50");
    expect(changeWords(entry({ kind: "photo", was: { first: "a" }, now: { first: "b" } }))).toBe("New first photo");
    expect(changeWords(entry({ kind: "delivery", was: { free: null }, now: { free: 80 }, labels: { free: "Free delivery over" } }))).toBe("Free delivery over, none to $80");
  });
  it("sets 14 days before beside 14 after and leaves the day itself out", () => {
    const [r] = rows("2027-02-10", d => (d === "2027-01-20" ? 99 : d > "2027-01-20" ? 2 : 1));
    expect([r.verdict.say, r.boxes, r.note]).toEqual(["Looks better", [{ label: "Opened", before: 70, after: 70 }, { label: "Put in the bag", before: 14, after: 28 }], null]);
    expect(rows("2027-02-10", d => (d > "2027-01-20" ? 1 : 2))[0].verdict.kind).toBe("worse");
    expect(rows("2027-02-10", () => 1)[0].verdict.say).toBe("No real change");
  });
  it("waits for 14 whole days, beside as many days before", () => {
    const [r] = rows("2027-01-25", () => 1);
    expect([r.verdict.say, r.boxes[1], r.note]).toEqual(["Too early to say", { label: "Put in the bag", before: 4, after: 4 }, "Day 4 of 14, beside the 4 days before."]);
    expect(rows("2027-01-20", () => 1)[0].note).toBe("The days after start tomorrow.");
  });
  it("never shows figures for days nobody was counting", () => expect(rows("2027-02-10", () => 1, [entry()], "2027-01-15")[0]).toMatchObject({ verdict: { say: "Not counted back then" }, boxes: [] }));
  it("counts a book nobody opened as nothing, not as uncounted", () => {
    const quiet = days("2027-02-10", () => 0).map(d => (d.date < "2027-01-20" ? { ...d, bookViews: { b: 20 }, bookAdds: {} } : d));
    expect(changeRows({ entries: [entry()], daily: quiet, today: "2027-02-10", firstDay: "2026-10-01" })[0]).toMatchObject({ verdict: { say: "Too few to say" }, boxes: [{ before: 0, after: 70 }, { before: 0, after: 0 }] });
  });
  it("is not fooled by a busier shop, or by handfuls", () => { expect(judge(20, 32, 0.6)).toBe("same"); expect(judge(20, 40)).toBe("better"); expect(judge(1, 5)).toBe("few"); });
  it("says why two figures far apart are no real change", () => {
    const busier = days("2027-02-10", d => (d > "2027-01-20" ? 2 : 1)).map(d => (d.date > "2027-01-20" ? { ...d, bookViews: { a: 10, b: 40 } } : d));
    expect(changeRows({ entries: [entry()], daily: busier, today: "2027-02-10", firstDay: "2026-12-01" })[0]).toMatchObject({ verdict: { kind: "same" }, note: "The whole shop was busier too." });
  });
  it("names another change to the same book close by", () => expect(rows("2027-02-10", () => 1, [entry(), entry({ id: "c2", kind: "photo", was: { first: "a" }, now: { first: "b" }, day: "2027-01-23" })]).find(r => r.id === "c1")!.note).toBe("Also changed close by: new first photo."));
  it("reads a dated sale from its dates, once", () => {
    const book = { id: "a", status: "published", title: "Low Tide", isOnSale: true, retailPrice: 42, salePrice: 30, saleStartsAt: "2027-01-05", saleEndsAt: "2027-01-10" } as any;
    expect(saleDays([book], [], "2027-01-20").map(e => [e.day, e.was.book, e.now.book])).toEqual([["2027-01-05", 42, 30], ["2027-01-11", 30, 42]]);
    expect(saleDays([book], [entry({ day: "2027-01-05" })], "2027-01-08")).toEqual([]);
    expect(saleDays([{ ...book, status: "draft" }, { ...book, status: "archived" }, { ...book, isTest: true }] as any, [], "2027-01-20")).toEqual([]);
  });
  it("reads just the days it needs", () => { expect(changeWindow([entry(), entry({ day: "2027-01-02" })], "2027-01-25")).toEqual({ from: "2026-12-19", to: "2027-01-25" }); expect(changeWindow([], "2027-01-25")).toBeNull(); });
});
