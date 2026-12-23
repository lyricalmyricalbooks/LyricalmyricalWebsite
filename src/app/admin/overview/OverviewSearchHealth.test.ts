import { describe, expect, it } from "vitest";
import { pageSpeedSummary } from "./overviewSignals";
import { speedVerdict } from "./OverviewSearchHealth";
import { DESIGNED, PAGE_HEAD } from "./OverviewPages";

const verdicts = (vitals: Record<string, number>) => pageSpeedSummary([{ date: "2026-12-20", vitals }]).devices.map(d => [d.device, speedVerdict(d)]);

describe("Search & site health page", () => {
  it("calls a device fast only when every measured line passes Google's mark", () => {
    expect(verdicts({ phone_ggg: 8, phone_pgg: 2 })).toEqual([["phone", "fast"]]);
    expect(verdicts({ phone_ggg: 6, phone_pgg: 4, computer_ggg: 3 })).toEqual([["phone", "slow"], ["computer", "fast"]]);
  });
  it("leaves out a line nobody could measure, and says nothing when none was", () => {
    expect(verdicts({ phone_gng: 4 })).toEqual([["phone", "fast"]]);
    expect(verdicts({ phone_nnn: 4 })).toEqual([["phone", null]]);
  });
  it("gives every topic a designed page with a heading", () => {
    expect(Object.keys(PAGE_HEAD).filter(k => !DESIGNED.has(k))).toEqual([]);
  });
});
