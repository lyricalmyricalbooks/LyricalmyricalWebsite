// Health watch: notices when a connected service or a scheduled job quietly stops, and records it for the admin.
// Hourly (exports.healthWatch) and from Settings › General › Upkeep › Connections › Check now (action "healthCheck").
// Nothing is emailed (owner's call, 8 December 2026): problems show as an alert above every admin page and on the
// Overview's Needs you (src/app/admin/connections.ts).
//
// Two records, both admin-read, server-written (firestore.rules › systemStatus):
//   systemStatus/jobs   { [jobName]: { lastOkAt, lastErrorAt, lastError } }, written by heartbeat() around each job.
//   systemStatus/health { checkedAt, pingedAt, checks: [{ id, label, state, ok, since, lastOkAt, detail, fix }] }
// state is "ok", "problem" or "off" (not set up, so not watched). `since` is when a problem was first seen.
// Everything here is pure except runHealthWatch, whose I/O is passed in (tests use fakes).

const { countingStopped } = require("./shared/counting");

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const PING_TIMEOUT_MS = 20 * 1000;    // one slow provider must not stop the whole run
const PING_EVERY_MS = 20 * HOUR;      // live sign-in checks (Stripe, PayPal, Shippo, Resend): about once a day…
const RATES_STALE_MS = 3 * DAY;       // the rates refresh every 12 hours
const OUTBOX_STUCK_MS = HOUR;         // a queued email normally goes on the next 15-minute sweep
const WEBHOOK_WINDOW_MS = 7 * DAY;    // a provider message failure older than this no longer counts

/** The longest a scheduled job may go without a good run before it counts as stopped. */
const JOB_LIMITS = {
  unpaidPaymentSweep: 2 * HOUR,
  inventoryLinkSweep: 2 * HOUR,
  backInStockSweep: 3 * HOUR,
  abandonedCartSweep: 3 * HOUR,
  refreshExchangeRates: 2 * DAY,
  storageImageSweep: 2 * DAY,
  dailyOrderDigest: 2 * DAY,
  nightlyFirestoreBackup: 2 * DAY,
  weeklySummary: 8 * DAY,
  cloudCostsSync: 3 * DAY,
  assistantPractice: 3 * HOUR,
};

/** Plain names for the job list in the admin. */
const JOB_NAMES = {
  unpaidPaymentSweep: "payment and email check (every 15 minutes)",
  inventoryLinkSweep: "inventory app sync",
  cloudCostsSync: "cloud costs for the stockroom app",
  assistantPractice: "the Assistant's clean-up",
  backInStockSweep: "back-in-stock emails",
  abandonedCartSweep: "bag reminder emails",
  refreshExchangeRates: "exchange rate refresh",
  storageImageSweep: "photo copies",
  dailyOrderDigest: "daily orders email",
  nightlyFirestoreBackup: "nightly backup",
  weeklySummary: "Monday summary email",
};

const ms = (iso) => { const t = Date.parse(iso || ""); return Number.isFinite(t) ? t : 0; };
const short = (value, max = 240) => String((value && value.message) || value || "").replace(/\s+/g, " ").trim().slice(0, max);

/** Runs a scheduled job and records how it went in systemStatus/jobs. Rethrows, so Cloud Scheduler still sees a failure. */
function heartbeat(db, name, fn, now = () => new Date()) {
  const ref = () => db.collection("systemStatus").doc("jobs");
  const record = (fields) => ref().set({ [name]: fields }, { merge: true })
    .catch(err => console.warn(`heartbeat ${name}: could not record:`, err && err.message));
  return async (...args) => {
    try {
      const out = await fn(...args);
      await record({ lastOkAt: now().toISOString() });
      return out;
    } catch (err) {
      await record({ lastErrorAt: now().toISOString(), lastError: short(err, 300) });
      throw err;
    }
  };
}

/** A job's error in plain words: Firestore's "query requires an index" message carries a long console link. */
function jobErrorWords(error) {
  const words = short(error, 400);
  if (/requires an index/i.test(words)) return "a database index it needs is missing";
  return words.slice(0, 160);
}

/** Jobs that failed last time, or haven't run fine for longer than their limit. Jobs never recorded yet are skipped. */
function jobProblems(jobs, now) {
  const out = [];
  for (const [name, limit] of Object.entries(JOB_LIMITS)) {
    const job = jobs && jobs[name];
    if (!job || (!job.lastOkAt && !job.lastErrorAt)) continue;
    const okAt = ms(job.lastOkAt);
    const errAt = ms(job.lastErrorAt);
    // A failure counts for a day (the job's next run usually clears it sooner), so a weekly job that failed once
    // doesn't alarm all week. The backup row already reports a failed backup.
    if (errAt > okAt && now - errAt < DAY) {
      if (name !== "nightlyFirestoreBackup") out.push({ name, words: `${JOB_NAMES[name] || name} failed: ${jobErrorWords(job.lastError) || "unknown error"}` });
    }
    else if (now - okAt > limit) out.push({ name, words: `${JOB_NAMES[name] || name} hasn't run since ${new Date(okAt).toISOString().slice(0, 16).replace("T", " ")} UTC` });
  }
  return out;
}

/** The last provider message failed (and nothing arrived since), within the window: "" when fine. */
function webhookProblem(status, now, failureKeys = ["lastProcessingFailureAt"]) {
  if (!status) return "";
  const received = ms(status.lastReceivedAt);
  for (const key of failureKeys) {
    const at = ms(status[key]);
    if (at && at > received && now - at < WEBHOOK_WINDOW_MS) {
      return short(status[key.replace(/At$/, "")], 200) || "the last message failed";
    }
  }
  return "";
}

/** One row per service. `pings` = { stripe, paypal, shippo, resend } → { configured, ok, error } or undefined (not checked). */
function evaluateHealth({ now, pings = {}, previousPings = {}, stripeWebhook, paypalWebhook, rates, backup, outboxStuck = 0, jobs, assistant = null, counting = null }) {
  const ping = (id) => pings[id] || previousPings[id] || null;
  const row = (id, label, fix, problem, configured = true, lastOkAt = "") => ({
    id, label, fix,
    state: !configured ? "off" : problem ? "problem" : "ok",
    detail: configured ? problem : "Not set up.",
    lastOkAt: lastOkAt || "",
  });

  const checks = [];
  const stripe = ping("stripe");
  const stripeHook = webhookProblem(stripeWebhook, now, ["lastProcessingFailureAt"]);
  checks.push(row("stripe", "Stripe", "payments",
    stripe && stripe.configured && !stripe.ok ? `Stripe refused the shop's key: ${short(stripe.error, 160)}`
      : stripeHook ? `A Stripe payment message couldn't be processed: ${stripeHook}` : "",
    !stripe || stripe.configured !== false, stripe && stripe.okAt));

  const paypal = ping("paypal");
  const paypalHook = webhookProblem(paypalWebhook, now);
  checks.push(row("paypal", "PayPal", "payments",
    paypal && paypal.configured && !paypal.ok ? `PayPal refused the shop's sign-in: ${short(paypal.error, 160)}`
      : paypalHook ? `A PayPal payment message failed: ${paypalHook}` : "",
    !!paypal && paypal.configured !== false, paypal && paypal.okAt));

  const shippo = ping("shippo");
  checks.push(row("shippo", "Shippo labels", "shipping",
    shippo && shippo.configured && !shippo.ok ? `Shippo refused the shop's key: ${short(shippo.error, 160)}` : "",
    !!shippo && shippo.configured !== false, shippo && shippo.okAt));

  const resend = ping("resend");
  const emailProblem = outboxStuck > 0
    ? `${outboxStuck} email${outboxStuck === 1 ? " is" : "s are"} still waiting to send after an hour.`
    : resend && resend.configured && !resend.ok ? `Resend refused the shop's key: ${short(resend.error, 160)}` : "";
  checks.push(row("email", "Email sending", "notifications", emailProblem, true, resend && resend.okAt));

  let backupProblem = "";
  if (backup && backup.lastAttemptAt) {
    if (backup.ok === false) backupProblem = `The last backup failed: ${short(backup.error, 160) || "unknown error"}`;
    else if (now - ms(backup.lastSuccessAt || backup.lastAttemptAt) > 2 * DAY) backupProblem = "No good backup in over two days.";
  }
  checks.push(row("backup", "Nightly backup", "backups", backupProblem, true, backup && backup.lastSuccessAt));

  const ratesAt = ms(rates && rates.fetchedAt);
  checks.push(row("rates", "Exchange rates", "",
    ratesAt && now - ratesAt > RATES_STALE_MS ? `The rate service hasn't answered since ${new Date(ratesAt).toISOString().slice(0, 10)}: USD and EUR prices use those rates.` : "",
    !!ratesAt, rates && rates.fetchedAt));

  checks.push(row("assistant", "The Assistant", "assistant", assistant ? assistant.problem : "", !!(assistant && assistant.on)));

  // null = the count couldn't be read this time, or nobody has ever been counted: nothing to watch yet.
  checks.push(row("counting", "Visitor counting", "visitors",
    counting && counting.stopped ? `The shop has counted nobody since ${counting.stopped.lastDay}. About ${counting.stopped.missing} visitors should have come by now.` : "",
    !!counting, counting && counting.stopped ? `${counting.stopped.lastDay}T23:59:59.000Z` : ""));

  const failing = jobProblems(jobs, now);
  const anyJob = jobs && Object.keys(JOB_LIMITS).some(name => jobs[name]);
  const lastJobOk = anyJob ? Object.keys(JOB_LIMITS).map(name => (jobs[name] && jobs[name].lastOkAt) || "").sort().pop() : "";
  checks.push(row("jobs", "Scheduled jobs", "", failing.map(f => f.words).join(" · "), !!anyJob, lastJobOk));

  return checks;
}

/** Carries `since` and `lastOkAt` over from the previous run. */
function mergeChecks(previous, checks, now) {
  const before = new Map((Array.isArray(previous) ? previous : []).map(c => [c.id, c]));
  const at = new Date(now).toISOString();
  return checks.map(c => {
    const old = before.get(c.id) || {};
    const problem = c.state === "problem";
    return {
      ...c,
      ok: c.state !== "problem",
      since: problem ? (old.state === "problem" && old.since ? old.since : at) : "",
      lastOkAt: c.state === "ok" ? (c.lastOkAt && ms(c.lastOkAt) > ms(old.lastOkAt) ? c.lastOkAt : at) : (c.lastOkAt || old.lastOkAt || ""),
    };
  });
}

/** Pings older than PING_EVERY_MS, or ones that failed last time (so a fix shows within the hour). */
function pingsDue(previous, now, force = false) {
  if (force) return true;
  const pingedAt = ms(previous && previous.pingedAt);
  const failing = Object.values((previous && previous.pings) || {}).some(p => p && p.configured && !p.ok);
  return failing || !pingedAt || now - pingedAt >= PING_EVERY_MS;
}

/** The promise's answer, or a "no answer" error after `limit` ms. */
function withDeadline(promise, limit) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer in ${Math.round(limit / 1000)} seconds`)), limit); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/**
 * Whether the shop's own visitor count (`analytics/<UTC day>`) still moves. Today or yesterday having a visit settles it
 * in two reads; only a silence reads the two months it is measured against (shared/counting.ts).
 */
async function readCounting(db, now) {
  const key = (at) => new Date(at).toISOString().slice(0, 10), today = key(now), days = db.collection("analytics");
  const visits = (snap) => (snap.exists ? Number(snap.data().visits) || 0 : 0);
  const [a, b] = await Promise.all([days.doc(today).get(), days.doc(key(now - DAY)).get()]);
  if (visits(a) > 0 || visits(b) > 0) return { stopped: null };
  const rows = await days.where("date", ">=", key(now - 60 * DAY)).orderBy("date").limit(61).get();
  const byDay = new Map(rows.docs.map((d) => [String(d.data().date), Number(d.data().visits) || 0]));
  return byDay.size ? { stopped: countingStopped((day) => byDay.get(day) || 0, today) } : null;
}

/**
 * One run. deps: { db, now(), pingers: { stripe, paypal, shippo, resend } (each async () => { configured, ok, error }),
 * }. `forcePings` checks the sign-ins now (Check now).
 */
async function runHealthWatch(deps, { forcePings = false } = {}) {
  const { db, pingers = {} } = deps;
  const now = deps.now ? deps.now() : Date.now();
  const status = db.collection("systemStatus");
  const read = (ref) => ref.get().then(s => (s.exists ? s.data() : null)).catch(() => null);
  const [previous, jobs, backup, stripeWebhook, paypalWebhook, rates, helper] = await Promise.all([
    read(status.doc("health")), read(status.doc("jobs")), read(status.doc("backup")),
    read(db.collection("adminSecrets").doc("stripeWebhookStatus")), read(db.collection("adminSecrets").doc("paypalWebhookStatus")),
    read(db.collection("settings").doc("exchangeRates")), read(db.collection("adminSecrets").doc("assistant")),
  ]);

  let outboxStuck = 0;
  try {
    const waiting = await db.collection("emailOutbox").where("nextAttemptAt", ">=", "2000").orderBy("nextAttemptAt").limit(20).get();
    outboxStuck = waiting.docs.filter(d => now - ms(d.data().createdAt) > OUTBOX_STUCK_MS).length;
  } catch (err) { console.warn("healthWatch: could not read the email queue:", err && err.message); }

  const counting = await readCounting(db, now).catch(err => { console.warn("healthWatch: could not read the visitor count:", err && err.message); return null; });

  const previousPings = (previous && previous.pings) || {};
  let pings = {};
  let pingedAt = (previous && previous.pingedAt) || "";
  if (pingsDue(previous, now, forcePings)) {
    const at = new Date(now).toISOString();
    const entries = await Promise.all(Object.entries(pingers).map(async ([id, ping]) => {
      try {
        const out = await withDeadline(ping(), PING_TIMEOUT_MS);
        return [id, { configured: out.configured !== false, ok: !!out.ok, error: short(out.error, 200), checkedAt: at, okAt: out.ok ? at : (previousPings[id] && previousPings[id].okAt) || "" }];
      } catch (err) {
        return [id, { configured: true, ok: false, error: short(err, 200), checkedAt: at, okAt: (previousPings[id] && previousPings[id].okAt) || "" }];
      }
    }));
    pings = Object.fromEntries(entries);
    pingedAt = at;
  }

  const checks = mergeChecks(previous && previous.checks,
    evaluateHealth({ now, pings, previousPings, stripeWebhook, paypalWebhook, rates, backup, outboxStuck, jobs, assistant: { on: !!helper && helper.on === true, problem: helper ? require("./assistantPractice").restingWords(helper) : "" }, counting }), now);

  const record = { checkedAt: new Date(now).toISOString(), pingedAt, pings: { ...previousPings, ...pings }, checks };
  await status.doc("health").set(record);
  return record;
}

module.exports = {
  PING_EVERY_MS, PING_TIMEOUT_MS, RATES_STALE_MS, JOB_LIMITS, JOB_NAMES,
  heartbeat, jobProblems, jobErrorWords, webhookProblem, evaluateHealth, mergeChecks, pingsDue, readCounting, runHealthWatch,
};
