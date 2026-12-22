// Two extra parts of the Monday summary email (functions/weeklySummary.js), both pure:
//  - "Problems this week": what went wrong in the last 7 days, in plain words, from records the shop already keeps:
//    shopper errors (clientErrors), emails that failed or are waiting to be sent again (emailLog, emailOutbox), the
//    nightly backup (systemStatus/backup), and, once the health watch writes them, failing connection checks
//    (systemStatus/health) and scheduled jobs that last failed (systemStatus/jobs). Nothing to say = no section.
//  - The January check-up: on the first Monday of January (Toronto date), a short yearly checklist of things that
//    expire or drift with time and that no code can renew.
const TZ = "America/Toronto";
const DAY = 86_400_000;

const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const timeOf = v => {
  if (!v) return 0;
  if (typeof v.toDate === "function") return v.toDate().getTime();
  if (typeof v._seconds === "number") return v._seconds * 1000;
  if (typeof v.seconds === "number") return v.seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const short = (s, max = 90) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

/** Statuses an emailLog row has when nothing reached the recipient (sendEmail in index.js). */
const FAILED_EMAIL = new Set(["failed"]);

/**
 * The week's problems, worst first. Each is { id, title, detail, href } with `href` an admin path.
 * Inputs are plain records (missing ones are skipped):
 *   clientErrors: clientErrors docs seen in the window ({ kind, message, count, lastSeenAt, lastPath })
 *   emailLog: emailLog rows from the window ({ status, at, subject })
 *   outbox: emailOutbox rows still waiting ({ status, attempts, gaveUpAt })
 *   backup: systemStatus/backup ({ ok, lastAttemptAt, lastSuccessAt, error })
 *   health: systemStatus/health ({ checks: [{ id, label, ok, since, detail }] })
 *   jobs: systemStatus/jobs ({ [name]: { lastOkAt, lastErrorAt, lastError } })
 */
function weeklyProblems({ nowMs, clientErrors = [], emailLog = [], outbox = [], backup = null, health = null, jobs = null } = {}) {
  const since = nowMs - 7 * DAY;
  const out = [];

  const checks = Array.isArray(health?.checks) ? health.checks : [];
  checks.filter(c => c && c.ok === false).forEach(c => out.push({
    id: `health-${String(c.id || c.label || "check")}`,
    title: `${short(c.label || c.id || "A connection", 60)} isn't working`,
    detail: short(c.detail || "It failed its last check.", 140),
    href: "/admin#settings/general",
  }));

  if (backup && typeof backup === "object") {
    const lastOk = timeOf(backup.lastSuccessAt);
    if (backup.ok === false) {
      out.push({ id: "backup", title: "Last night's backup failed", detail: short(backup.error || "The nightly backup didn't finish.", 140), href: "/admin#settings/general" });
    } else if (lastOk && nowMs - lastOk > 2 * DAY) {
      out.push({ id: "backup", title: "No backup for more than two days", detail: "The nightly backup hasn't finished since " + new Date(lastOk).toLocaleDateString("en-CA", { timeZone: TZ, month: "short", day: "numeric" }) + ".", href: "/admin#settings/general" });
    }
  }

  const failedJobs = Object.entries(jobs && typeof jobs === "object" ? jobs : {})
    .filter(([, j]) => j && timeOf(j.lastErrorAt) >= since && timeOf(j.lastErrorAt) > timeOf(j.lastOkAt));
  if (failedJobs.length) {
    out.push({ id: "jobs", title: failedJobs.length === 1 ? "An automatic job failed on its last run" : `${failedJobs.length} automatic jobs failed on their last run`,
      detail: failedJobs.slice(0, 3).map(([name, j]) => `${name}: ${short(j.lastError || "failed", 60)}`).join(" · "), href: "/admin#settings/general" });
  }

  const waiting = (outbox || []).filter(e => e && e.status === "pending" && !e.gaveUpAt);
  if (waiting.length) {
    out.push({ id: "email-queued", title: `${plural(waiting.length, "email is", "emails are")} waiting to be sent again`,
      detail: "Every sender refused them, so the shop keeps retrying. Check the sending setup in Notifications.", href: "/admin#settings/notifications" });
  }

  const failed = (emailLog || []).filter(e => e && FAILED_EMAIL.has(e.status) && timeOf(e.at) >= since);
  if (failed.length) {
    out.push({ id: "email-failed", title: `${plural(failed.length, "email", "emails")} couldn't be sent`,
      detail: `For example: “${short(failed[0].subject || "an email", 70)}”.`, href: "/admin#settings/notifications" });
  }

  const errors = (clientErrors || []).filter(e => e && timeOf(e.lastSeenAt) >= since);
  if (errors.length) {
    const seen = errors.reduce((s, e) => s + Math.max(1, Number(e.count) || 1), 0);
    const worst = [...errors].sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))[0];
    out.push({ id: "shop-errors", title: `Shoppers hit ${plural(errors.length, "error", "different errors")} (${plural(seen, "time", "times")})`,
      detail: `Most often on ${short(worst.lastPath || "/", 50)}: ${short(worst.message, 80)}`, href: "/admin#settings/general" });
  }
  return out;
}

const box = inner => `<div style="margin:24px 0 0;padding:16px 18px;border:1px solid #e3ddd3;border-radius:10px;">${inner}</div>`;
const item = (title, detail, href) => `<li style="margin:0 0 10px;"><strong>${escapeHtml(title)}</strong>${detail ? `<br><span style="color:#555;font-size:14px;">${escapeHtml(detail)}</span>` : ""}${href ? ` <a href="${escapeHtml(href)}" style="font-size:14px;white-space:nowrap;">Fix &rarr;</a>` : ""}</li>`;

/** The "Problems this week" block, or "" when there were none. `link` turns an admin path into a full address. */
function problemsSection(problems, link = p => p) {
  if (!problems || !problems.length) return "";
  return box(`<h3 style="margin:0 0 12px;">Problems this week</h3><ul style="margin:0;padding-left:18px;">${problems.map(p => item(p.title, p.detail, link(p.href))).join("")}</ul>`);
}

/** The Toronto calendar date of `ms` as { year, month (1–12), day }. */
function torontoDate(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric" })
    .formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

/** True for a run in the first seven days of January (Toronto): the Monday summary then carries the yearly check-up. */
function isJanuaryCheckup(nowMs) {
  const d = torontoDate(nowMs);
  return d.month === 1 && d.day <= 7;
}

/** The yearly check-up: things that expire or drift with time. Each item says where to do it. */
const CHECKUP_ITEMS = [
  { title: "Renew the domain name", detail: "Check that lyricalmyricalbooks.com renews automatically and the card on file is current, at the company you bought it from." },
  { title: "Check the Google Cloud billing card", detail: "Google Cloud console › Billing › Payment method. If that card expires, Google stops the whole shop. Make sure a budget alert emails you too (Billing › Budgets & alerts)." },
  { title: "Renew the key GitHub uses to publish the shop", detail: "Make a new key for the publishing service account in Google Cloud › IAM › Service accounts, save it in GitHub › Settings › Secrets (FIREBASE_SERVICE_ACCOUNT), then delete the old key." },
  { title: "Confirm the email sending domain is still verified", detail: "Resend › Domains should show the shop's domain as Verified, so order emails don't land in spam." },
  { title: "Confirm the AI writer still answers", detail: "Open a book in the admin and press Write with AI once. If it fails, look at its monthly limit in Settings, AI writing assistant." },
  { title: "Rehearse restoring a backup", detail: "Check Settings › General › Backups & export shows last night's backup, then ask Claude to restore the newest one into a test copy and check the books, orders and settings are all there." },
];

/** The January check-up block. */
function checkupSection(year) {
  return box(`<h3 style="margin:0 0 4px;">Your ${escapeHtml(String(year))} check-up</h3><p style="margin:0 0 12px;color:#555;font-size:14px;">Once a year: a few things that expire with time. About 20 minutes.</p><ol style="margin:0;padding-left:20px;">${CHECKUP_ITEMS.map(i => item(i.title, i.detail, "")).join("")}</ol>`);
}

/** A standalone check-up email, for a shop that switched the Monday summary off. */
function buildCheckupEmail(nowMs) {
  const { year } = torontoDate(nowMs);
  return {
    subject: `[CHECK-UP] Your ${year} shop check-up`,
    html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;"><h2 style="margin:0 0 8px;">Happy new year. Time for the yearly check-up.</h2>${checkupSection(year)}</div>`,
  };
}

module.exports = { weeklyProblems, problemsSection, isJanuaryCheckup, checkupSection, buildCheckupEmail, torontoDate, CHECKUP_ITEMS };
