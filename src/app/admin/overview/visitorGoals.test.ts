import { describe, expect, it } from "vitest";
import { addDays } from "./overviewInsights";
import { cleanGoals, goalOf, goalRows, landing } from "./visitorGoals";

const today = "2027-01-15", daily = Array.from({ length: 60 }, (_, i) => ({ date: addDays(today, -i), visits: i % 2 ? 20 : 30 })) as any[];

describe("the month's goals", () => {
  it("reads what was typed", () => expect(["$1,200", "", "0", "ten", "-4"].map(goalOf)).toEqual([1200, null, undefined, undefined, undefined]));
  it("never trusts what was kept", () => expect(cleanGoals({ sales: "600", visits: -1 })).toEqual({ sales: 600, visits: null, signups: null }));
  it("counts this month only, without money sent back", () => {
    const paid = [{ id: "1", createdAt: "2027-01-04T17:00:00Z", total: 50 }, { id: "2", createdAt: "2027-01-06T17:00:00Z", total: 40, refundedAmountMinor: 1000 }, { id: "3", createdAt: "2026-12-30T17:00:00Z", total: 900 }] as any[];
    const rows = goalRows({ goals: { sales: 160, visits: null, signups: 5 }, paid, daily, subscribers: [{ subscribedAt: "2027-01-03T17:00:00Z" }], today });
    expect(rows.map(r => [r.key, r.now, r.goal, r.part])).toEqual([["sales", 80, 160, 0.5], ["visits", 380, null, 0], ["signups", 1, 5, 0.2]]);
    expect(rows[1].land!.low).toBeGreaterThan(700); expect(rows[1].land!.high).toBeLessThan(860);
  });
  it("counts this evening's visits, already on the count's next day", () => {
    const rows = (utcToday: string) => goalRows({ goals: cleanGoals({}), paid: null, daily: [...daily, { date: "2027-01-16", visits: 7 }] as any, subscribers: null, today, utcToday })[0].now;
    expect([rows("2027-01-16"), rows(today)]).toEqual([387, 380]);
  });
  it("says nothing of where it lands with little to go by", () => {
    expect(landing(Array(20).fill(5), 10, 10, 1)).toBeNull(); expect(landing([...Array(50).fill(0), 9, 9], 10, 10, 1)).toBeNull(); expect(landing(Array(56).fill(5), 10, 0, 1)).toBeNull();
  });
  it("leaves out what has not been read", () => expect(goalRows({ goals: cleanGoals({}), paid: null, daily: null, subscribers: null, today })).toEqual([]));
});
