import { describe, expect, it } from "vitest";
import { addMonths, barsOf, dayOf, instantOf, partChanges, shownAt, weeksOf } from "./planCalendar";
import type { ScheduleEntry } from "./themeSchedule";

const entry = (id: string, startAt: string, endAt?: string, more: Partial<ScheduleEntry> = {}): ScheduleEntry =>
  ({ id, name: id, kind: endAt ? "campaign" : "publish", status: "scheduled", startAt, endAt, ...more });
const now = Date.parse("2026-12-01T12:00:00Z"), at = (iso: string) => Date.parse(iso);
const name = (s: ReturnType<typeof shownAt>) => s.look === "live" ? "live" : `${s.look}:${s.entry.id}`;

describe("a month's page", () => {
  it("starts on a Sunday and covers every day once", () => {
    const weeks = weeksOf("2026-12");
    expect(weeks[0][0]).toBe("2026-11-29");
    expect(weeks.at(-1)![6]).toBe("2027-01-02");
    expect(weeksOf("2026-02")).toHaveLength(4); // February 2026 starts on a Sunday
    expect(new Set(weeksOf("2026-03").flat()).size).toBe(35); // the clocks change on the 8th
    expect([addMonths("2026-12", 1), addMonths("2026-01", -1)]).toEqual(["2027-01", "2025-12"]);
  });
  it("lays a look across its days, over the weekend, and leaves out the day it ends on at midnight", () => {
    const holiday = entry("holiday", "2026-12-18T14:00:00Z", "2026-12-28T05:00:00Z"); // midnight, start of the 28th
    const [, , third, fourth, fifth] = weeksOf("2026-12");
    expect(barsOf(third, [holiday])[0]).toMatchObject({ from: 5, to: 6, before: false, after: true });
    expect(barsOf(fourth, [holiday])[0]).toMatchObject({ from: 0, to: 6, before: true, after: true });
    expect(barsOf(fifth, [holiday])[0]).toMatchObject({ from: 0, to: 0, before: true, after: false });
  });
  it("gives two looks on one day a line each, and leaves cancelled ones out", () => {
    const week = weeksOf("2026-12")[1];
    const bars = barsOf(week, [entry("a", "2026-12-07T14:00:00Z", "2026-12-09T14:00:00Z"), entry("b", "2026-12-08T14:00:00Z"), entry("c", "2026-12-11T14:00:00Z"), entry("x", "2026-12-08T14:00:00Z", undefined, { status: "cancelled" })]);
    expect(bars.map(b => [b.entry.id, b.lane])).toEqual([["a", 0], ["b", 1], ["c", 0]]);
  });
});

describe("what shoppers see on a date", () => {
  const holiday = entry("holiday", "2026-12-18T14:00:00Z", "2026-12-27T05:00:00Z");
  it("is a look while it runs, and what it replaced after", () => {
    expect([now, at("2026-12-20T12:00:00Z"), at("2026-12-28T12:00:00Z")].map(t => name(shownAt([holiday], t, now)))).toEqual(["live", "entry:holiday", "live"]);
  });
  it("keeps something that goes live in the middle of a look, as the server does", () => {
    const winter = entry("winter", "2026-12-20T14:00:00Z");
    expect(name(shownAt([holiday, winter], at("2026-12-22T12:00:00Z"), now))).toBe("entry:winter");
    expect(name(shownAt([holiday, winter], at("2026-12-30T12:00:00Z"), now))).toBe("entry:winter");
  });
  it("gives way to the look before it when a running one ends, and lets the next begin the same minute", () => {
    const running = { ...holiday, status: "live" as const, startAt: "2026-11-20T14:00:00Z", endAt: "2026-12-05T14:00:00Z" }, next = entry("next", "2026-12-05T14:00:00Z", "2026-12-09T14:00:00Z");
    expect(name(shownAt([running], at("2026-12-06T12:00:00Z"), now))).toBe("back:holiday");
    expect(name(shownAt([running, next], at("2026-12-06T12:00:00Z"), now))).toBe("entry:next");
    expect(name(shownAt([running, next], at("2026-12-10T12:00:00Z"), now))).toBe("back:holiday");
  });
  it("keeps what was published after a running look began, as the server does", () => {
    const began = "2026-11-20T14:00:03Z", running = { ...holiday, status: "live" as const, startedAt: began, endAt: "2026-12-05T14:00:00Z" }, after = at("2026-12-06T12:00:00Z");
    expect(name(shownAt([running], after, now, began))).toBe("back:holiday");
    expect(name(shownAt([running], after, now, "2026-11-25T10:00:00Z"))).toBe("live");
  });
});

it("lists the parts that come and go by themselves", () => {
  const design = { heroPage: { sections: [{ id: "s", type: "NewsletterSection", settings: { showFrom: "2026-12-10T09:00", showUntil: "2026-12-12T09:00" } }, { id: "t", type: "HeroSection", settings: {} }] } };
  expect(partChanges(design).map(c => [dayOf(c.at), c.appears, c.id])).toEqual([["2026-12-10", true, "s"], ["2026-12-12", false, "s"]]);
  expect(dayOf(instantOf("2026-12-10", "23:59"))).toBe("2026-12-10");
});
