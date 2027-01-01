import { describe, expect, it } from "vitest";
import { headsUps } from "./headsUps";
import { addDays } from "./overviewInsights";

const today = "2027-02-20";
const watch = (change: (daysAgo: number) => object = () => ({}), paid: any[] = [], links: any[] = []) =>
  headsUps({ daily: Array.from({ length: 60 }, (_, i) => ({ date: addDays(today, -i), visits: 40, funnel: { checkout_start: 2 }, ...change(i) })) as any[], paid, links, today, shopToday: today }).map(h => [h.key, h.title, h.why]);
/** One sale every second day, from `from` days ago back. */
const sales = (from: number) => Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, createdAt: `${addDays(today, -(from + i * 2))}T17:00:00Z`, total: 40 }));

describe("heads-ups", () => {
  it("is quiet on ordinary days", () => expect(watch(() => ({}), sales(0))).toEqual([]));
  it("raises a sharp drop in visits", () => expect(watch(i => (i >= 1 && i <= 3 ? { visits: 12 } : {}), sales(0))).toEqual([["drop", "Visits are down 70%", "36 in three days, usually about 120."]]));
  it("leaves a count that stopped to the health check, and small days alone", () => {
    expect(watch(i => (i <= 3 ? { visits: 0 } : {}), sales(0))).toEqual([]);
    expect(watch(i => ({ visits: i >= 1 && i <= 3 ? 1 : 4 }), sales(0))).toEqual([]);
  });
  it("raises checkouts that stopped ending in sales", () => {
    expect(watch(() => ({}), sales(8))).toEqual([["checkout", "Checkouts stopped ending in sales", "14 begun this week, none paid. Try buying a book yourself."]]);
    expect(watch(() => ({}), sales(3))).toEqual([]);
  });
  it("names the post that takes off before the site it is on", () => {
    const busy = (i: number) => ({ links: { reel: i < 2 ? 20 : 1 }, sources: { instagram: i < 2 ? 25 : 2 } });
    expect(watch(busy, sales(0), [{ name: "Fair reel", campaign: "reel" }])).toEqual([["takeoff", "Fair reel is taking off", "40 people in two days, usually about 2. Answer it while it's busy."]]);
    expect(watch(busy, sales(0))[0][1]).toBe("Instagram is taking off");
  });
});
