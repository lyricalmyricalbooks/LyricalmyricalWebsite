import { describe, expect, it } from "vitest";
import { latelyOn, trafficTrust, type TrustInput } from "./trafficTrust";

const day = (n: number) => new Date(Date.parse("2027-01-20T12:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
const base: TrustInput = {
  google: { status: "connected", visitors: 220, on: () => 8 }, shop: 231, orders: { web: 9, bookshop: 2 },
  counting: { id: "counting", label: "", state: "ok" }, gap: null, startKey: day(29), endKey: day(0), today: day(0),
};

describe("trafficTrust", () => {
  it("lists each count beside the others", () => {
    const t = trafficTrust({ ...base, startKey: "2027-01-05" });
    expect(t).toMatchObject({ tone: "mint", chip: "All counting", note: null });
    expect(t.rows.map((r) => r.value)).toEqual(["220", "231", "9", "2"]);
  });
  it("says which count stopped, and since when", () => {
    expect(trafficTrust({ ...base, counting: { id: "counting", label: "", state: "problem", detail: "Nobody since." } }))
      .toMatchObject({ tone: "amber", chip: "The shop stopped counting", note: "Nobody since.", fix: true });
    const quiet = { ...base, google: { ...base.google, on: (k: string) => (k < day(3) ? 8 : 0) } };
    expect(trafficTrust(quiet)).toMatchObject({ tone: "amber", chip: "Google stopped counting", note: "Google has counted nobody since January 16." });
    // A period that ended before today says nothing about now.
    expect(trafficTrust({ ...quiet, endKey: day(1) }).chip).toBe("All counting");
  });
  it("judges Google by its last eight weeks, whatever days are picked", () => {
    const key = (n: number) => day(n).replace(/-/g, "");
    const lately = Array.from({ length: 50 }, (_, i) => ({ date: key(i + 3), activeUsers: 8 }));
    const week = { ...base, startKey: day(6), google: { status: "connected" as const, visitors: 32, on: latelyOn({ lately }) } };
    expect(trafficTrust(week).chip).toBe("Google stopped counting");
    expect(latelyOn({ lately: null })).toBeUndefined();
  });
  it("never shows a zero for a count it doesn't have", () => {
    const t = trafficTrust({ ...base, google: { status: "off" }, shop: null, orders: null });
    expect(t.rows.map((r) => r.value)).toEqual(["Not connected", "…", "…", "…"]);
    expect(t.tone).toBe("flat");
    const failed = trafficTrust({ ...base, shop: null, orders: null, failed: { shop: true, orders: true } });
    expect(failed.rows.map((r) => r.value)).toEqual(["220", "Couldn't be read", "Couldn't be read", "Couldn't be read"]);
    expect(failed).toMatchObject({ tone: "amber", chip: "The shop's count didn't load" });
    expect(trafficTrust({ ...base, google: { status: "error" } })).toMatchObject({ tone: "amber", chip: "Google didn't answer" });
  });
  it("warns that older days of the shop's own count mixed some sites up", () => {
    const off: TrustInput = { ...base, google: { status: "off" }, startKey: "2026-12-20", shopSources: { twitter: 12 } };
    expect(trafficTrust(off).note).toMatch(/Before January 2/);
    expect(trafficTrust({ ...off, startKey: "2027-01-05" }).note).toBeNull();
  });
});
