import { describe, expect, it, vi } from "vitest";
import { createRequire } from "module";
import { readFileSync } from "fs";

const require = createRequire(import.meta.url);
const hw = require("./healthWatch.js");

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const NOW = Date.parse("2027-03-10T15:00:00Z");
const iso = (ms) => new Date(ms).toISOString();
const byId = (checks) => Object.fromEntries(checks.map(c => [c.id, c]));

// Firestore's merge writes merge nested maps too.
const mergeDeep = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k =>
  [k, b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object" ? mergeDeep(a[k], b[k]) : (k in b ? b[k] : a[k])]));

// A tiny Firestore fake: docs by "collection/id", plus the email queue query.
function fakeDb(docs = {}, outbox = [], analytics = []) {
  const store = { ...docs };
  const writes = [];
  const docRef = (path) => ({
    get: async () => ({ exists: path in store, data: () => store[path] }),
    set: async (data, opts) => { writes.push({ path, data, opts }); store[path] = opts?.merge ? mergeDeep(store[path] || {}, data) : data; },
  });
  return {
    store, writes,
    collection: (name) => ({
      doc: (id) => docRef(`${name}/${id}`),
      where: () => ({ orderBy: () => ({ limit: () => ({ get: async () => ({ docs: (name === "analytics" ? analytics : outbox).map(d => ({ data: () => d })) }) }) }) }),
    }),
  };
}

describe("heartbeat", () => {
  it("records a good run and a failure, and rethrows the failure", async () => {
    const db = fakeDb();
    const at = () => new Date(NOW);
    await hw.heartbeat(db, "weeklySummary", async () => "done", at)();
    expect(db.store["systemStatus/jobs"].weeklySummary.lastOkAt).toBe(iso(NOW));
    await expect(hw.heartbeat(db, "weeklySummary", async () => { throw new Error("boom"); }, at)()).rejects.toThrow("boom");
    expect(db.store["systemStatus/jobs"].weeklySummary).toMatchObject({ lastOkAt: iso(NOW), lastErrorAt: iso(NOW), lastError: "boom" });
  });

  it("never fails the job when the record can't be written", async () => {
    const db = { collection: () => ({ doc: () => ({ set: async () => { throw new Error("offline"); } }) }) };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(hw.heartbeat(db, "x", async () => 7)()).resolves.toBe(7);
    warn.mockRestore();
  });
});

describe("jobProblems", () => {
  it("flags a job whose last run failed, and one that stopped running; skips unknown jobs", () => {
    const jobs = {
      unpaidPaymentSweep: { lastOkAt: iso(NOW - 3 * HOUR) },
      weeklySummary: { lastOkAt: iso(NOW - 2 * DAY) },
      dailyOrderDigest: { lastOkAt: iso(NOW - DAY), lastErrorAt: iso(NOW - HOUR), lastError: "Resend said no" },
      somethingElse: { lastErrorAt: iso(NOW) },
    };
    const out = hw.jobProblems(jobs, NOW);
    expect(out.map(p => p.name).sort()).toEqual(["dailyOrderDigest", "unpaidPaymentSweep"]);
    expect(out.find(p => p.name === "dailyOrderDigest").words).toContain("Resend said no");
  });
  it("lets a one-off failure go quiet after a day, and leaves a failed backup to the backup row", () => {
    const jobs = {
      weeklySummary: { lastOkAt: iso(NOW - 3 * DAY), lastErrorAt: iso(NOW - 2 * DAY), lastError: "timeout" },
      nightlyFirestoreBackup: { lastOkAt: iso(NOW - DAY), lastErrorAt: iso(NOW - HOUR), lastError: "Backup failed" },
    };
    expect(hw.jobProblems(jobs, NOW)).toEqual([]);
  });
  it("is quiet before a job has ever run (just after deploying)", () => {
    expect(hw.jobProblems({}, NOW)).toEqual([]);
    expect(hw.jobProblems(null, NOW)).toEqual([]);
  });
});

describe("webhookProblem", () => {
  it("counts only a processing failure newer than the last message received, within a week", () => {
    expect(hw.webhookProblem({ lastReceivedAt: iso(NOW - HOUR), lastProcessingFailureAt: iso(NOW - 2 * HOUR), lastProcessingFailure: "x" }, NOW)).toBe("");
    expect(hw.webhookProblem({ lastReceivedAt: iso(NOW - 2 * HOUR), lastProcessingFailureAt: iso(NOW - HOUR), lastProcessingFailure: "order missing" }, NOW)).toBe("order missing");
    expect(hw.webhookProblem({ lastProcessingFailureAt: iso(NOW - 8 * DAY), lastProcessingFailure: "old" }, NOW)).toBe("");
    expect(hw.webhookProblem(null, NOW)).toBe("");
  });
  it("ignores junk posted to the public webhook address (bad signatures)", () => {
    expect(hw.webhookProblem({ lastSignatureFailureAt: iso(NOW - HOUR) }, NOW)).toBe("");
    expect(hw.webhookProblem({ lastFailureAt: iso(NOW - HOUR), lastFailure: "its signature didn't check out" }, NOW)).toBe("");
  });
});

describe("evaluateHealth", () => {
  it("is all fine when everything works", () => {
    const checks = byId(hw.evaluateHealth({
      now: NOW,
      pings: { stripe: { configured: true, ok: true }, paypal: { configured: false }, shippo: { configured: true, ok: true }, resend: { configured: true, ok: true } },
      rates: { fetchedAt: iso(NOW - 6 * HOUR) },
      backup: { ok: true, lastAttemptAt: iso(NOW - 10 * HOUR), lastSuccessAt: iso(NOW - 10 * HOUR) },
      jobs: { unpaidPaymentSweep: { lastOkAt: iso(NOW - 10 * 60e3) } },
    }));
    expect(Object.values(checks).filter(c => c.state === "problem")).toEqual([]);
    expect(checks.paypal.state).toBe("off");
  });

  it("names each kind of problem in plain words", () => {
    const checks = byId(hw.evaluateHealth({
      now: NOW,
      pings: { stripe: { configured: true, ok: false, error: "Invalid API Key provided" }, shippo: { configured: true, ok: false, error: "HTTP 401" } },
      paypalWebhook: { lastProcessingFailureAt: iso(NOW - HOUR), lastProcessingFailure: "order not found" },
      rates: { fetchedAt: iso(NOW - 4 * DAY) },
      backup: { ok: false, lastAttemptAt: iso(NOW - 12 * HOUR), error: "PERMISSION_DENIED" },
      outboxStuck: 2,
      jobs: { storageImageSweep: { lastOkAt: iso(NOW - 3 * DAY) } },
    }));
    expect(checks.stripe.detail).toContain("Invalid API Key");
    expect(checks.shippo.state).toBe("problem");
    expect(checks.email.detail).toBe("2 emails are still waiting to send after an hour.");
    expect(checks.backup.detail).toContain("PERMISSION_DENIED");
    expect(checks.rates.detail).toContain("USD and EUR");
    expect(checks.jobs.detail).toContain("photo copies");
  });

  it("uses the last ping between daily checks, and a Stripe message failure counts for Stripe", () => {
    const checks = byId(hw.evaluateHealth({
      now: NOW,
      previousPings: { stripe: { configured: true, ok: true } },
      stripeWebhook: { lastReceivedAt: iso(NOW - 3 * HOUR), lastProcessingFailureAt: iso(NOW - HOUR), lastProcessingFailure: "charge.refunded: timeout" },
    }));
    expect(checks.stripe.detail).toContain("charge.refunded");
  });
});

describe("mergeChecks", () => {
  const problem = { id: "shippo", label: "Shippo labels", state: "problem", detail: "x", fix: "shipping", lastOkAt: "" };
  it("keeps when a problem started", () => {
    const first = hw.mergeChecks([], [problem], NOW);
    expect(first[0].since).toBe(iso(NOW));
    const later = hw.mergeChecks(first, [problem], NOW + HOUR);
    expect(later[0].since).toBe(iso(NOW));
  });
  it("forgets a problem once it is fixed, and remembers when it last worked", () => {
    const fixed = hw.mergeChecks([{ ...problem, since: iso(NOW - DAY) }], [{ ...problem, state: "ok", detail: "" }], NOW);
    expect(fixed[0]).toMatchObject({ state: "ok", ok: true, since: "", lastOkAt: iso(NOW) });
  });
});

describe("jobErrorWords", () => {
  it("turns Firestore's missing-index message into plain words, without the console link", () => {
    const words = hw.jobErrorWords("9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/v1/r/project/x/firestore/indexes?create_composite=abc");
    expect(words).toBe("a database index it needs is missing");
  });
  it("keeps other errors, cut short", () => {
    expect(hw.jobErrorWords("timeout")).toBe("timeout");
    expect(hw.jobErrorWords("x".repeat(500))).toHaveLength(160);
  });
});

describe("runHealthWatch", () => {
  const pingers = { stripe: async () => ({ ok: true }), shippo: async () => { throw new Error("HTTP 401"); } };

  it("pings and saves the checks, and keeps when a problem started", async () => {
    const db = fakeDb({
      "systemStatus/health": { checkedAt: iso(NOW - HOUR), pingedAt: iso(NOW - HOUR), pings: { shippo: { configured: true, ok: false, error: "HTTP 401" } },
        checks: [{ id: "shippo", label: "Shippo labels", state: "problem", since: iso(NOW - 2 * HOUR) }] },
    });
    const record = await hw.runHealthWatch({ db, pingers, now: () => NOW });
    const shippo = record.checks.find(c => c.id === "shippo");
    expect(shippo).toMatchObject({ state: "problem", since: iso(NOW - 2 * HOUR) });
    expect(record).not.toHaveProperty("emailedAt");
    expect(db.store["systemStatus/health"].pings.stripe.ok).toBe(true);
  });

  it("still saves the record when a provider never answers", async () => {
    vi.useFakeTimers({ now: NOW });
    try {
      const db = fakeDb({});
      const run = hw.runHealthWatch({ db, pingers: { paypal: () => new Promise(() => {}), stripe: async () => ({ ok: true }) }, now: () => NOW });
      await vi.advanceTimersByTimeAsync(hw.PING_TIMEOUT_MS + 1);
      const record = await run;
      expect(record.pings.paypal).toMatchObject({ ok: false, error: expect.stringContaining("no answer") });
      expect(db.store["systemStatus/health"]).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });

  it("doesn't ping again within the day while everything is fine; Check now pings at once", async () => {
    const db = fakeDb({ "systemStatus/health": { pingedAt: iso(NOW - HOUR), pings: { stripe: { configured: true, ok: true } }, checks: [] } });
    const stripe = vi.fn(async () => ({ ok: true }));
    await hw.runHealthWatch({ db, pingers: { stripe }, now: () => NOW });
    expect(stripe).not.toHaveBeenCalled();
    await hw.runHealthWatch({ db, pingers: { stripe: async () => ({ ok: false, error: "no" }) }, now: () => NOW + 2 * HOUR }, { forcePings: true });
    expect(db.store["systemStatus/health"].checks.find(c => c.id === "stripe").state).toBe("problem");
  });

  it("counts emails stuck in the queue for over an hour", async () => {
    const db = fakeDb({}, [{ createdAt: iso(NOW - 2 * HOUR) }, { createdAt: iso(NOW - 5 * 60e3) }]);
    const record = await hw.runHealthWatch({ db, pingers: {}, now: () => NOW });
    expect(record.checks.find(c => c.id === "email").detail).toBe("1 email is still waiting to send after an hour.");
  });
});

describe("wiring", () => {
  const index = readFileSync(new URL("./index.js", import.meta.url), "utf8");
  const jobs = readFileSync(new URL("./scheduledJobs.js", import.meta.url), "utf8");
  it("every watched job records its heartbeat", () => {
    for (const name of Object.keys(hw.JOB_LIMITS)) {
      expect(`${index}\n${jobs}`, name).toContain(`beat("${name}", async`);
    }
  });
  it("runs hourly and answers Check now", () => {
    expect(index).toMatch(/exports\.healthWatch = onScheduleReal\(\n  \{ schedule: "every 60 minutes"/);
    expect(index).toContain("healthCheck: handleHealthCheck,");
  });
  it("never emails the owner: problems show in the admin instead (owner's call, 8 December 2026)", () => {
    const deps = index.slice(index.indexOf("function healthWatchDeps()"), index.indexOf("exports.healthWatch ="));
    expect(deps).not.toMatch(/sendEmail|sendAlert/);
    expect(readFileSync(new URL("./healthWatch.js", import.meta.url), "utf8")).not.toMatch(/sendAlert|alertEmail/);
  });
});

describe("visitor counting", () => {
  const key = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);
  const days = (perDay, silent) => Array.from({ length: 50 }, (_, n) => ({ date: key(n), visits: n > silent ? perDay : 0 }));
  const countingOf = async (rows) => {
    const db = fakeDb(Object.fromEntries(rows.map(r => [`analytics/${r.date}`, r])), [], rows);
    return (await hw.runHealthWatch({ db, now: () => NOW, pingers: {} })).checks.find(c => c.id === "counting");
  };
  it("raises a problem once the shop has counted nobody for longer than chance", async () => {
    const c = await countingOf(days(8, 3));
    expect(c).toMatchObject({ state: "problem", fix: "visitors" });
    expect(c.detail).toBe(`The shop has counted nobody since ${key(4)}. About 24 visitors should have come by now.`);
  });
  it("is fine while visits come, quiet after a short lull, and off before the first one", async () => {
    expect((await countingOf(days(8, 0))).state).toBe("ok");
    expect((await countingOf(days(1, 4))).state).toBe("ok");
    expect((await countingOf([])).state).toBe("off");
  });
});
