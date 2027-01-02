import { describe, expect, it } from "vitest";
import { countingStopped } from "./counting";

const TODAY = Date.parse("2027-01-20T12:00:00Z");
const day = (n: number) => new Date(TODAY - n * 86_400_000).toISOString().slice(0, 10);
/** `perDay` visitors a day, silent for the last `silent` full days; today (n = 0) has nobody yet. */
const shop = (perDay: number, silent: number) => (key: string) => {
  const n = Math.round((TODAY - Date.parse(`${key}T12:00:00Z`)) / 86_400_000);
  return n > silent && n < 60 ? perDay : 0;
};

describe("countingStopped", () => {
  it("waits until about ten visitors are missing, however busy the shop is", () => {
    expect(countingStopped(shop(8, 1), day(0))).toBeNull();
    expect(countingStopped(shop(8, 2), day(0))).toEqual({ lastDay: day(3), missing: 16 });
    expect(countingStopped(shop(2, 4), day(0))).toBeNull();
    expect(countingStopped(shop(2, 5), day(0))).toEqual({ lastDay: day(6), missing: 10 });
  });
  it("is calm while people come, before anyone has, and long after", () => {
    expect(countingStopped(shop(8, 0), day(0))).toBeNull();
    expect(countingStopped((key) => (key === day(0) ? 1 : shop(8, 3)(key)), day(0))).toBeNull();
    expect(countingStopped(() => 0, day(0))).toBeNull();
  });
  it("keeps saying so for weeks", () => {
    expect(countingStopped(shop(8, 35), day(0))?.lastDay).toBe(day(36));
  });
});
