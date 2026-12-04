import { createRequire } from "module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { weeklyProblems, problemsSection, isJanuaryCheckup, checkupSection, buildCheckupEmail, torontoDate, CHECKUP_ITEMS } = require("./weeklyProblems");
const { buildWeeklySummary, lastWeek } = require("./weeklySummary");

const NOW = Date.parse("2026-10-19T12:00:00Z"); // Monday 19 October 2026, 8 AM Toronto
const DAY = 86_400_000;
const ago = days => new Date(NOW - days * DAY).toISOString();

describe("Problems this week", () => {
  it("says nothing when nothing went wrong, and adds no section", () => {
    expect(weeklyProblems({ nowMs: NOW })).toEqual([]);
    expect(weeklyProblems({ nowMs: NOW, backup: { ok: true, lastSuccessAt: ago(0.3) }, health: { checks: [{ id: "stripe", label: "Stripe", ok: true }] },
      jobs: { digest: { lastOkAt: ago(1), lastErrorAt: ago(3) } }, emailLog: [{ status: "sent", at: ago(1) }], outbox: [{ status: "sent" }] })).toEqual([]);
    expect(problemsSection([])).toBe("");
  });

  it("lists each kind of problem from the last 7 days only, worst first", () => {
    const problems = weeklyProblems({
      nowMs: NOW,
      health: { checks: [{ id: "paypal", label: "PayPal", ok: false, detail: "No payment message for 3 days." }, { id: "stripe", label: "Stripe", ok: true }] },
      backup: { ok: false, error: "Permission denied", lastSuccessAt: ago(2) },
      jobs: { "Order digest": { lastOkAt: ago(3), lastErrorAt: ago(1), lastError: "timeout" }, old: { lastOkAt: ago(20), lastErrorAt: ago(10) } },
      outbox: [{ status: "pending", attempts: 3 }, { status: "pending", gaveUpAt: ago(1) }],
      emailLog: [{ status: "failed", at: ago(2), subject: "Your order is on its way" }, { status: "failed", at: ago(9) }, { status: "sent", at: ago(1) }],
      clientErrors: [{ message: "x is undefined", count: 4, lastSeenAt: { toDate: () => new Date(NOW - DAY) }, lastPath: "/checkout" },
        { message: "old", count: 9, lastSeenAt: ago(12) }],
    });
    expect(problems.map(p => p.id)).toEqual(["health-paypal", "backup", "jobs", "email-queued", "email-failed", "shop-errors"]);
    expect(problems[0].title).toBe("PayPal isn't working");
    expect(problems[2].title).toBe("An automatic job failed on its last run");
    expect(problems[3].title).toBe("1 email is waiting to be sent again");
    expect(problems[4].title).toBe("1 email couldn't be sent");
    expect(problems[5].title).toBe("Shoppers hit 1 error (4 times)");
    expect(problems[5].detail).toContain("/checkout");
  });

  it("flags a backup that silently stopped running", () => {
    expect(weeklyProblems({ nowMs: NOW, backup: { ok: true, lastSuccessAt: ago(3) } })[0].title).toBe("No backup for more than two days");
  });

  it("escapes what it shows and links to the fix", () => {
    const html = problemsSection([{ title: "<b>", detail: "a & b", href: "/admin#settings/general" }], p => `https://shop${p}`);
    expect(html).toContain("Problems this week");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("a &amp; b");
    expect(html).toContain('href="https://shop/admin#settings/general"');
  });
});

describe("January check-up", () => {
  it("runs on the first Monday of January, in Toronto time", () => {
    expect(isJanuaryCheckup(Date.parse("2027-01-04T13:00:00Z"))).toBe(true);  // Monday 4 Jan 2027
    expect(isJanuaryCheckup(Date.parse("2028-01-03T13:00:00Z"))).toBe(true);  // Monday 3 Jan 2028
    expect(isJanuaryCheckup(Date.parse("2027-01-11T13:00:00Z"))).toBe(false); // second Monday
    expect(isJanuaryCheckup(NOW)).toBe(false);
    // 1 Jan 03:00 UTC is still New Year's Eve in Toronto.
    expect(isJanuaryCheckup(Date.parse("2027-01-01T03:00:00Z"))).toBe(false);
    expect(torontoDate(Date.parse("2027-01-01T03:00:00Z"))).toEqual({ year: 2026, month: 12, day: 31 });
  });

  it("exactly one weekly run each year carries it", () => {
    for (const year of [2027, 2028, 2029, 2030, 2031, 2032]) {
      let hits = 0;
      // Every Monday 8 AM Toronto (13:00 UTC in winter) from mid-December to mid-January.
      const start = Date.UTC(year - 1, 11, 15, 13);
      for (let t = start; t < Date.UTC(year, 0, 20); t += DAY) if (new Date(t).getUTCDay() === 1 && isJanuaryCheckup(t)) hits += 1;
      expect(hits, String(year)).toBe(1);
    }
  });

  it("lists the yearly chores with the year in the title", () => {
    const html = checkupSection(2027);
    expect(html).toContain("Your 2027 check-up");
    CHECKUP_ITEMS.forEach(i => expect(html).toContain(i.title));
    expect(CHECKUP_ITEMS.map(i => i.title).join(" ")).toMatch(/domain.*billing.*GitHub.*email sending.*AI.*backup/s);
    expect(buildCheckupEmail(Date.parse("2027-01-04T13:00:00Z")).subject).toBe("[CHECK-UP] Your 2027 shop check-up");
  });

  it("rides in the Monday summary with its subject", () => {
    const week = lastWeek(NOW);
    const plain = buildWeeklySummary({ orders: [], daily: [], week });
    expect(plain.html).not.toContain("Problems this week");
    expect(plain.html).not.toContain("check-up");
    expect(plain.subject).toBe("[WEEKLY] No sales last week");
    const full = buildWeeklySummary({ orders: [], daily: [], week, problems: [{ id: "x", title: "Stripe isn't working", detail: "", href: "/admin" }], checkupYear: 2027 });
    expect(full.html).toContain("Problems this week");
    expect(full.html).toContain("Your 2027 check-up");
    expect(full.subject).toBe("[WEEKLY] No sales last week · 1 problem to check · yearly check-up");
  });
});
