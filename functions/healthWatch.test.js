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
function fakeDb(docs = {}, outbox = []) {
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
      where: () => ({ orderBy: () => ({ limit: () => ({ get: async () => ({ docs: outbox.map(d => ({ data: () => d })) }) }) }) }),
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

describe("mergeChecks and dueForEmail", () => {
  const problem = { id: "shippo", label: "Shippo labels", state: "problem", detail: "x", fix: "shipping", lastOkAt: "" };
  it("keeps when a problem started, and emails only after an hour, then once a day", () => {
    const first = hw.mergeChecks([], [problem], NOW);
    expect(first[0].since).toBe(iso(NOW));
    expect(hw.dueForEmail(first, NOW + 30 * 60e3)).toEqual([]);
    const later = hw.mergeChecks(first, [problem], NOW + HOUR);
    expect(later[0].since).toBe(iso(NOW));
    expect(hw.dueForEmail(later, NOW + HOUR)).toHaveLength(1);
    const emailed = later.map(c => ({ ...c, emailedAt: iso(NOW + HOUR) }));
    const next = hw.mergeChecks(emailed, [problem], NOW + 2 * HOUR);
    expect(hw.dueForEmail(next, NOW + 2 * HOUR)).toEqual([]);
    expect(hw.dueForEmail(next, NOW + HOUR + DAY)).toHaveLength(1);
  });
  it("forgets a problem once it is fixed, and remembers when it last worked", () => {
    const fixed = hw.mergeChecks([{ ...problem, since: iso(NOW - DAY), emailedAt: iso(NOW - HOUR) }], [{ ...problem, state: "ok", detail: "" }], NOW);
    expect(fixed[0]).toMatchObject({ state: "ok", ok: true, since: "", emailedAt: "", lastOkAt: iso(NOW) });
  });
});

describe("alertEmail", () => {
  it("lists every current problem, escaped, with a link to Connections", () => {
    const { subject, html } = hw.alertEmail([
      { id: "a", label: "Stripe", state: "problem", detail: "<script>", since: iso(NOW) },
      { id: "b", label: "PayPal", state: "problem", detail: "x", since: iso(NOW) },
      { id: "c", label: "Shippo", state: "ok", detail: "", since: "" },
    ], "https://shop.example/admin#settings");
    expect(subject).toBe("[Shop alert] 2 things stopped working");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("Shippo");
    expect(html).toContain("https://shop.example/admin#settings");
  });
});

describe("runHealthWatch", () => {
  const pingers = { stripe: async () => ({ ok: true }), shippo: async () => { throw new Error("HTTP 401"); } };

  it("pings, saves the checks, and emails a problem that has lasted an hour", async () => {
    const db = fakeDb({
      "systemStatus/health": { checkedAt: iso(NOW - HOUR), pingedAt: iso(NOW - HOUR), pings: { shippo: { configured: true, ok: false, error: "HTTP 401" } },
        checks: [{ id: "shippo", label: "Shippo labels", state: "problem", since: iso(NOW - 2 * HOUR), emailedAt: "" }] },
    });
    const sendAlert = vi.fn(async () => {});
    const record = await hw.runHealthWatch({ db, pingers, sendAlert, now: () => NOW, adminUrl: "u" });
    expect(sendAlert).toHaveBeenCalledTimes(1);
    expect(sendAlert.mock.calls[0][0].subject).toContain("Shippo labels");
    const shippo = record.checks.find(c => c.id === "shippo");
    expect(shippo).toMatchObject({ state: "problem", since: iso(NOW - 2 * HOUR), emailedAt: iso(NOW) });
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

  it("doesn't ping again within the day while everything is fine, and Check now sends no email", async () => {
    const db = fakeDb({ "systemStatus/health": { pingedAt: iso(NOW - HOUR), pings: { stripe: { configured: true, ok: true } }, checks: [] } });
    const stripe = vi.fn(async () => ({ ok: true }));
    const sendAlert = vi.fn();
    await hw.runHealthWatch({ db, pingers: { stripe }, sendAlert, now: () => NOW });
    expect(stripe).not.toHaveBeenCalled();
    await hw.runHealthWatch({ db, pingers: { stripe: async () => ({ ok: false, error: "no" }) }, sendAlert, now: () => NOW + 2 * HOUR }, { email: false, forcePings: true });
    expect(sendAlert).not.toHaveBeenCalled();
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
});
