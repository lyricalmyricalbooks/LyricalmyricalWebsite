import { describe, expect, it } from "vitest";
import { LAUNCH_TEMPLATES } from "../../../../functions/launches.js";
import { DEFAULT_SETTINGS } from "../emailDefaults";
import { buyerRows, choiceProblem, comingLine, dateProblem, dayWords, hourBars, joinedWords, keepChoices, listCsv, reachLine, soldLine, takings, whoLabel } from "./launchWords";
import type { EarlyChoice, LaunchResults } from "./launchesApi";

const NOW = Date.parse("2026-12-30T17:00:00Z");
const choice = (over: Partial<EarlyChoice> = {}): EarlyChoice => ({ on: true, who: "best", first: 0, picked: [], keep: 40, max: 2, ...over });
const results = (over: Partial<LaunchResults> = {}): LaunchResults => ({ over: true, money: 100, copies: 3, orders: 2, left: 5, hours: Array(12).fill(0), waiting: 0, early: null, list: { of: 0, people: 0, money: 0 }, others: { people: 2, money: 100 }, ...over });

describe("launch words", () => {
  it("says days in the shop's own calendar", () => {
    expect(dayWords("2027-01-29", NOW)).toBe("January 29");
    expect(dayWords("2028-01-29", NOW)).toBe("January 29, 2028");
    expect(comingLine("", false)).toBe("Coming soon, no date yet");
    // 4 am in London on the 30th is still the evening of the 29th in the shop.
    expect(joinedWords("2026-12-30T04:00:00Z", NOW)).toBe("Yesterday");
    expect(dateProblem("2026-12-30", NOW)).toMatch(/still to come/);
    expect(dateProblem("2026-12-31", NOW)).toBe("");
  });
  it("offers whole numbers to keep back, never every copy", () => {
    expect(keepChoices(60)).toEqual([40, 20, 0]);
    expect(keepChoices(1)).toEqual([0]);
    expect(choiceProblem(choice({ keep: 60 }), 60)).toMatch(/every copy/);
    expect(choiceProblem(choice({ keep: 60 }), null)).toBe("");
    expect(choiceProblem(choice({ who: "first" }), 60)).toMatch(/how many readers/);
    expect(whoLabel(choice({ who: "first", first: 50 }))).toBe("The first 50 to join");
  });
  it("never promises an email that won't go", () => {
    expect(reachLine(choice(), { mailed: 18, others: 3, names: [] }, true)).toMatch(/3 more never signed up/);
    expect(reachLine(choice(), { mailed: 18, others: 0, names: [] }, false)).toMatch(/switched off/);
    expect(reachLine(choice({ who: "picked" }), { mailed: 2, others: 0, names: [] }, true)).toBe("They each get an email with their own link.");
  });
  it("tells how it went, and shows only groups that existed", () => {
    expect(takings(1284)).toBe("CA$1,284"); expect(takings(12.5)).toBe("CA$12.50");
    expect(soldLine(results())).toBe("3 copies in 2 orders. 5 are left.");
    expect(soldLine(results({ orders: 0, copies: 0, left: null, over: false }))).toMatch(/No orders yet/);
    expect(buyerRows(results()).map((r) => r.name)).toEqual(["Everyone"]);
    expect(buyerRows(results({ early: { who: "best", first: 0, of: 21, people: 9, money: 1 }, list: { of: 5, people: 1, money: 1 } })).map((r) => r.of)).toEqual(["9 of 21 best readers", "1 of 5 waiting", "Found it on your website"]);
    expect(hourBars([7, 1, 0], "2026-12-30T15:00:00Z").top).toBe("7 orders in the first hour");
    expect(hourBars([0, 0], "2026-12-30T15:00:00Z").top).toBe("");
  });
  it("downloads a list a spreadsheet can't run", () => {
    expect(listCsv([{ name: "=1+1", email: "a@example.com", joinedAt: "2026-12-30T04:00:00Z", first: true }]).split("\n")).toEqual(['"Name","Email","Joined","Buys first"', `"'=1+1","a@example.com","2026-12-29","Yes"`]);
  });
  it("shows the words the server sends", () => {
    for (const [id, words] of Object.entries(LAUNCH_TEMPLATES as Record<string, Record<string, unknown>>)) expect((DEFAULT_SETTINGS as any)[id]).toMatchObject(words);
  });
});
