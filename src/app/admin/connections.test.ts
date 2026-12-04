import { describe, expect, it } from "vitest";
import { ago, checkBadge, connectionsAlert, FIX_ROUTES, healthSummary } from "./connections";
import { alertRoute } from "./adminAlerts";
import { slugForSubTab, subTabPage } from "./adminRoute";

const NOW = Date.parse("2027-03-10T15:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const HOUR = 3600e3;

describe("connections", () => {
  it("words times plainly", () => {
    expect(ago(iso(NOW - 30e3), NOW)).toBe("just now");
    expect(ago(iso(NOW - 12 * 60e3), NOW)).toBe("12 min ago");
    expect(ago(iso(NOW - 5 * HOUR), NOW)).toBe("5 h ago");
    expect(ago(iso(NOW - 72 * HOUR), NOW)).toBe("3 days ago");
    expect(ago(undefined, NOW)).toBe("never");
  });

  it("sums up, and says when the watch itself has gone quiet", () => {
    expect(healthSummary(null, NOW).label).toBe("Not checked yet");
    expect(healthSummary({ checkedAt: iso(NOW - 4 * HOUR), checks: [] }, NOW)).toEqual({ tone: "warning", label: "Last checked 4 h ago" });
    expect(healthSummary({ checkedAt: iso(NOW - HOUR), checks: [{ id: "a", label: "A", state: "problem" }] }, NOW)).toEqual({ tone: "danger", label: "1 needs you" });
    expect(healthSummary({ checkedAt: iso(NOW - HOUR), checks: [{ id: "a", label: "A", state: "off" }] }, NOW).label).toBe("All working");
    expect(checkBadge({ id: "a", label: "A", state: "off" }).label).toBe("Not set up");
  });

  it("alerts only for problems no other alert shows, and the alert opens Connections", () => {
    const record = { checkedAt: iso(NOW - HOUR), checks: [
      { id: "backup", label: "Nightly backup", state: "problem" as const, detail: "failed" },
      { id: "paypal", label: "PayPal", state: "problem" as const, detail: "PayPal refused the shop's sign-in", since: iso(NOW - 2 * HOUR) },
    ] };
    const alert = connectionsAlert(record, NOW)!;
    expect(alert.title).toBe("PayPal stopped working");
    expect(alert.detail).toContain("refused");
    expect(alertRoute(alert)).toEqual({ tab: "settings", settingsTab: "general", subTab: "gs-tools" });
    expect(connectionsAlert({ ...record, checks: record.checks.slice(0, 1) }, NOW)).toBeNull();
    expect(connectionsAlert({ ...record, checkedAt: iso(NOW - 5 * HOUR) }, NOW)).toBeNull();
  });

  it("every Fix button and the server's fix names point at a real sub tab", () => {
    for (const r of Object.values(FIX_ROUTES)) expect(slugForSubTab(subTabPage(r), r.subTab) || r.subTab === "gs-store").toBeTruthy();
    // Keep in step with functions/healthWatch.js evaluateHealth's `fix` values.
    for (const fix of ["payments", "shipping", "notifications", "backups"]) expect(FIX_ROUTES[fix]).toBeTruthy();
  });
});
