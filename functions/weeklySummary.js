// The Monday summary email (Settings › Email sender › Shop alerts › Monday summary): last week (Monday to Sunday,
// Toronto days) against the week before, from real paid orders and the shop's own daily traffic counters. Same rules as
// the admin Overview: test orders, unpaid/refunded orders and the owner's own orders (placed with the shop's own email:
// src/app/lib/ownerDevice.ts isOwnOrder) don't count; revenue is after partial refunds. Pure.
// "Problems this week" and the January check-up are built in functions/weeklyProblems.js.
const { sourceName } = require("./shared/visitSources");
const { boughtWords, cameWords, deliveryRows, worthRows } = require("./shared/visitWords");
const { problemsSection, checkupSection } = require("./weeklyProblems");
const OWNER_EMAIL = "lyricalmyricalbooks@gmail.com";
const TZ = "America/Toronto";
const DAY = 86_400_000;

const torontoDay = ms => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const keyMs = key => Date.parse(`${key}T12:00:00Z`);
const shiftKey = (key, days) => new Date(keyMs(key) + days * DAY).toISOString().slice(0, 10);

/** Last week's Monday–Sunday and the week before, as Toronto day keys, for a run at `nowMs`. */
function lastWeek(nowMs) {
  const today = torontoDay(nowMs);
  const weekday = (new Date(keyMs(today)).getUTCDay() + 6) % 7; // Monday = 0
  const start = shiftKey(today, -weekday - 7);
  return { start, end: shiftKey(start, 6), prevStart: shiftKey(start, -7), prevEnd: shiftKey(start, -1) };
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const monthStart = (year, month) => new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
/** A whole month ("2026-12") and the month before it. `kind` picks the month report's words (wordsFor). */
function monthPeriod(key) {
  const [, year, month] = MONTH.exec(key).map(Number);
  const start = monthStart(year, month), prevStart = monthStart(year, month - 1);
  return { kind: "month", start, end: shiftKey(monthStart(year, month + 1), -1), prevStart, prevEnd: shiftKey(start, -1) };
}
/** The last month that has ended; and an asked-for month, "" unless it is a real one that has. */
const lastMonthKey = nowMs => shiftKey(`${torontoDay(nowMs).slice(0, 7)}-01`, -1).slice(0, 7);
const endedMonth = (key, nowMs) => (MONTH.test(String(key || "")) && key <= lastMonthKey(nowMs) ? key : "");
/** The first Monday of a month carries the report on the month that just ended. */
const isMonthReportDay = nowMs => Number(torontoDay(nowMs).slice(8)) <= 7;

/** How a period is talked about: "the week before" or "in September". */
function wordsFor(period) {
  if (period.kind !== "month") return { name: "Weekly highlights", now: "Last week", was: "The week before", than: "the week before", when: "last week", fresh: "New this week" };
  const month = key => new Date(keyMs(key)).toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" });
  const now = month(period.start), was = month(period.prevStart);
  return { name: `${now} ${period.start.slice(0, 4)}`, now, was, than: `in ${was}`, when: `in ${now}`, fresh: `None in ${was}` };
}

const timeOf = v => {
  if (!v) return 0;
  if (typeof v.toDate === "function") return v.toDate().getTime();
  if (typeof v._seconds === "number") return v._seconds * 1000;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};
const num = v => Number(v) || 0;

const isOwnOrder = o => String(o?.customer?.email || "").trim().toLowerCase() === OWNER_EMAIL;
/** An order a bookshop placed from its own account: a sale, but never a visitor who bought. */
const isBookshopOrder = o => !!o?.trade?.account;
/** The share of visits that bought: orders placed on the shop's own pages, over its visits. */
const buyShare = (f, visits) => (visits > 0 ? ((f.orders - f.bookshopOrders) / visits) * 100 : null);
/** A sale the Overview counts. */
const countsAsSale = o => o?.paymentStatus === "paid" && o?.isTest !== true && o?.sandboxPayment !== true && !isOwnOrder(o);

/** Mirrors the Overview's refundedAmount: the refunded share of the CAD total. */
function refundedAmount(o) {
  const minor = num(o?.refundedAmountMinor), total = num(o?.total);
  if (minor <= 0 || total <= 0) return 0;
  const expected = num(o?.expectedAmountMinor);
  if (expected > 0) return Math.min(total, (total * minor) / expected);
  const cur = String(o?.checkoutCurrency || o?.expectedCurrency || "CAD").toUpperCase();
  return cur === "CAD" ? Math.min(total, minor / 100) : 0;
}

function figures(orders, from, to, firstOrderIds) {
  const week = orders.filter(o => { const k = torontoDay(timeOf(o.createdAt)); return k >= from && k <= to; });
  const revenue = week.reduce((s, o) => s + Math.max(0, num(o.total) - refundedAmount(o)), 0);
  const units = week.reduce((s, o) => s + (o.items || []).reduce((n, i) => n + num(i.quantity), 0), 0);
  const books = new Map();
  week.forEach(o => (o.items || []).forEach(i => {
    if (i?.giftCard === true || i?.promoGift) return;
    const key = String(i.bookId || i.id || i.name || "");
    if (!key) return;
    const b = books.get(key) || { title: String(i.name || i.title || "Untitled"), units: 0 };
    b.units += num(i.quantity); books.set(key, b);
  }));
  return {
    orders: week.length, bookshopOrders: week.filter(isBookshopOrder).length, revenue, units, aov: week.length ? revenue / week.length : 0,
    newCustomers: week.filter(o => firstOrderIds.has(o.id)).length,
    top: [...books.values()].sort((a, b) => b.units - a.units || a.title.localeCompare(b.title)).slice(0, 5),
  };
}

/** Daily `analytics/<UTC date>` docs → visits and checkout starts between two day keys. */
function traffic(daily, from, to) {
  const rows = (daily || []).filter(d => { const k = String(d?.date || d?.id || ""); return k >= from && k <= to; });
  return {
    recorded: rows.length > 0,
    visits: rows.reduce((s, d) => s + num(d.visits), 0),
    checkouts: rows.reduce((s, d) => s + num(d?.funnel?.checkout_start), 0),
  };
}

/**
 * What is worth doing about the period, in the words and by the rules of the Visitors page (shared/visitWords.ts), from
 * what the shop itself counts: payments, delivery and books. Google's parts (phones, places) stay on the page.
 */
function worthIn({ sales, daily, from, to, bookTitles }, limit) {
  const rows = (daily || []).filter(d => { const k = String(d?.date || d?.id || ""); return k >= from && k <= to; });
  const counts = field => Object.fromEntries(sumMap(rows, field).map(r => [r.key, r.count]));
  const checkout = counts("checkout"), views = counts("bookViews"), adds = counts("bookAdds"), units = new Map();
  const counted = field => (daily || []).some(d => Object.keys(d?.[field] || {}).length > 0);
  const [viewsOn, addsOn] = [counted("bookViews"), counted("bookAdds")];
  sales.filter(o => { const k = torontoDay(timeOf(o.createdAt)); return k >= from && k <= to && !isBookshopOrder(o); })
    .forEach(o => (o.items || []).forEach(i => { const id = String(i?.bookId || i?.id || ""); if (id) units.set(id, (units.get(id) || 0) + num(i.quantity)); }));
  return worthRows({
    declined: num(checkout.declined), failed: num(checkout.failed), delivery: deliveryRows(counts("deliveryTo")),
    titles: [...bookTitles].map(([id, title]) => ({ id, title: title || "Untitled", views: viewsOn ? num(views[id]) : null, adds: addsOn ? num(adds[id]) : null, units: units.get(id) || 0 })),
  }, limit);
}
/** Where a suggestion's button leads in the admin. */
const worthPath = go => (go.to === "book" ? `/admin#catalog/book/${encodeURIComponent(go.id)}` : "/admin#overview/visitors/buying");

const money = n => `$${(Math.round(n * 100) / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const change = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null);
const changeWords = (now, before) => {
  const c = change(now, before);
  if (c === null) return now > 0 ? "new" : "same as before";
  if (Math.abs(c) < 0.5) return "same as the week before";
  return `${c > 0 ? "▲ up" : "▼ down"} ${Math.abs(c).toFixed(0)}%`;
};
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const dayWords = key => new Date(keyMs(key)).toLocaleDateString("en-CA", { day: "numeric", month: "short", timeZone: "UTC" });

/** The people who came: Google's count when it answered (`people`), else the shop's own. Null when neither counted. */
const cameIn = (people, cur, prev) => people || (cur.recorded ? { cur: cur.visits, prev: prev.recorded ? prev.visits : 0 } : null);
/** "412 people came by, 30 more than the week before. Nine bought." */
const peopleLine = (came, sales, than) => `${came.cur.toLocaleString("en-CA")} ${cameWords(came.cur, came.prev, than)} ${boughtWords(sales.orders - sales.bookshopOrders, sales.bookshopOrders ? "Only bookshops bought." : "Nobody bought.")}`;

/** The email's pointer to the attached highlights PDF (index.js drops it again if the PDF couldn't be made). */
const WEEKLY_PDF_LINE = `<p style="margin:24px 0 0;">The attached PDF has the whole week on two pages.</p>`;

/**
 * The email for the week. `orders` are the paid orders of at least the last two weeks (any extra are ignored),
 * `firstOrderIds` the ids of each customer's first-ever paid order (for "new customers"), `daily` the analytics docs.
 * `toDo` is what still needs the owner today ({ toShip: paid orders waiting 3+ days, as in the daily digest }).
 * `people` is Google's count of who came ({ cur, prev }, or null), `bookTitles` the catalogue's id → title, for the one
 * thing worth doing. `monthReport` names the month whose report is attached too. `problems` (weeklyProblems) adds "Problems this week"; `checkupYear` adds the January check-up. Returns { subject, html, figures }.
 */
function buildWeeklySummary({ orders, daily, week, firstOrderIds = new Set(), toDo = {}, link = p => p, withPdf = false, problems = [], checkupYear = null, people = null, bookTitles = new Map(), monthReport = "" }) {
  const sales = (orders || []).filter(countsAsSale);
  const cur = figures(sales, week.start, week.end, firstOrderIds);
  const prev = figures(sales, week.prevStart, week.prevEnd, firstOrderIds);
  const tCur = traffic(daily, week.start, week.end);
  const tPrev = traffic(daily, week.prevStart, week.prevEnd);
  const came = cameIn(people, tCur, tPrev);
  const conv = buyShare(cur, came ? came.cur : 0);

  const takings = cur.orders === 0
    ? "No sales last week."
    : `${money(cur.revenue)} from ${cur.orders} ${cur.orders === 1 ? "order" : "orders"} (${changeWords(cur.revenue, prev.revenue)}).`;
  const row = (label, value, note) => `<tr><td style="padding:6px 0;color:#555;">${escapeHtml(label)}</td><td style="padding:6px 0;text-align:right;font-weight:600;">${escapeHtml(value)}</td><td style="padding:6px 0 6px 12px;color:#777;font-size:13px;">${escapeHtml(note || "")}</td></tr>`;
  const rows = [
    row("Revenue", money(cur.revenue), changeWords(cur.revenue, prev.revenue)),
    row("Orders", String(cur.orders), changeWords(cur.orders, prev.orders)),
    ...(cur.bookshopOrders ? [row("From bookshops", String(cur.bookshopOrders), "counted apart from visits that bought")] : []),
    row("Average order", cur.orders ? money(cur.aov) : "—", prev.orders ? `${money(prev.aov)} the week before` : ""),
    row("Copies sold", String(cur.units), changeWords(cur.units, prev.units)),
    row("New customers", String(cur.newCustomers), `${prev.newCustomers} the week before`),
    ...(tCur.recorded ? [
      ...(people ? [] : [row("Visits (shop counter)", tCur.visits.toLocaleString("en-CA"), tPrev.recorded ? changeWords(tCur.visits, tPrev.visits) : "")]),
      row(people ? "Visitors who bought" : "Visits that bought", conv === null ? "—" : `${conv.toFixed(1)}%`, `${tCur.checkouts} started checkout`),
    ] : []),
  ].join("");
  const top = cur.top.length
    ? `<h3 style="margin:24px 0 8px;">Best sellers</h3><ol style="padding-left:20px;margin:0;">${cur.top.slice(0, 3).map(b => `<li style="margin:4px 0;">${escapeHtml(b.title)}, ${b.units} ${b.units === 1 ? "copy" : "copies"}</li>`).join("")}</ol>`
    : "";
  const toShip = num(toDo.toShip);
  const todo = toShip > 0
    ? `<p style="margin:24px 0 0;"><strong>${toShip} paid ${toShip === 1 ? "order has" : "orders have"} waited 3 days or more to ship.</strong> <a href="${link("/admin#orders")}">Open Orders &rarr;</a></p>`
    : "";
  const [worth] = worthIn({ sales, daily, from: week.start, to: week.end, bookTitles }, 1);
  const doing = worth ? `<div style="margin:0 0 20px;padding:16px 18px;background:#f3f4f6;"><strong>Worth doing: ${escapeHtml(worth.title)}</strong><br><span style="color:#555;">${escapeHtml(worth.why)}</span><br><a href="${escapeHtml(link(worthPath(worth.go)))}" style="display:inline-block;margin-top:10px;font-weight:600;">${escapeHtml(worth.button)} &rarr;</a></div>` : "";
  const html = `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      <p style="margin:0;color:#777;font-size:13px;">Week of ${escapeHtml(dayWords(week.start))} – ${escapeHtml(dayWords(week.end))}, compared with the week before</p>
      <h2 style="margin:8px 0 ${came ? 6 : 16}px;">${escapeHtml(came ? peopleLine(came, cur, "the week before") : takings)}</h2>
      ${came ? `<p style="margin:0 0 20px;font-size:17px;">${escapeHtml(takings)}</p>` : ""}
      ${doing}
      <table style="width:100%;border-collapse:collapse;">${rows}</table>
      ${top}
      ${todo}
      ${problemsSection(problems, link)}
      ${checkupYear ? checkupSection(checkupYear) : ""}
      ${withPdf ? WEEKLY_PDF_LINE : ""}
      ${monthReport ? monthPdfLine(monthReport) : ""}
      <p style="margin:24px 0 0;"><a href="${link("/admin#overview/visitors")}">See everything on Visitors &rarr;</a></p>
      <p style="margin:24px 0 0;color:#999;font-size:12px;">Test orders and your own orders are left out. Turn this email off in Settings › Email sender › Shop alerts.</p>
    </div>`;
  const toCheck = (problems || []).length;
  const subject = `[WEEKLY] ${cur.orders === 0 ? "No sales" : `${money(cur.revenue)} · ${cur.orders} ${cur.orders === 1 ? "order" : "orders"}`} last week`
    + (toCheck ? ` · ${toCheck} ${toCheck === 1 ? "problem" : "problems"} to check` : "") + (checkupYear ? " · yearly check-up" : "");
  return { subject, html, figures: { cur, prev, traffic: tCur, conversion: conv } };
}

/** The same, for the month report that goes with the first Monday of a month. */
const monthPdfLine = month => `<p style="margin:12px 0 0;">Your ${escapeHtml(month)} report is attached too.</p>`;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const daysBetween = (from, to) => Array.from({ length: Math.round((keyMs(to) - keyMs(from)) / DAY) + 1 }, (_, i) => shiftKey(from, i));
/** A free-key count map (keys run through `name`, so two spellings are one row) summed over the week's analytics docs, biggest first. */
function sumMap(rows, field, name = k => k) {
  const out = new Map();
  rows.forEach(d => Object.entries(d?.[field] || {}).forEach(([k, v]) => { if (num(v) > 0) out.set(name(k), (out.get(name(k)) || 0) + num(v)); }));
  return [...out.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/**
 * Everything the PDFs draw (functions/weeklyPdf.js), for last week or a whole month (monthPeriod), from the same inputs
 * and rules as buildWeeklySummary. `bookTitles` maps a book id to its title (for "most viewed"). Signals the shop never recorded
 * that week come back empty (`recorded: false` / []), never as made-up zeros.
 */
function weeklyHighlights({ orders, daily, week, firstOrderIds = new Set(), bookTitles = new Map(), people = null }) {
  const sales = (orders || []).filter(countsAsSale);
  const cur = figures(sales, week.start, week.end, firstOrderIds);
  const prev = figures(sales, week.prevStart, week.prevEnd, firstOrderIds);
  const tCur = traffic(daily, week.start, week.end);
  const tPrev = traffic(daily, week.prevStart, week.prevEnd);
  const inWeek = (from, to) => (daily || []).filter(d => { const k = String(d?.date || d?.id || ""); return k >= from && k <= to; });
  const rows = inWeek(week.start, week.end);
  const dayOfDoc = new Map((daily || []).map(d => [String(d?.date || d?.id || ""), d]));
  const takings = new Map();
  sales.forEach(o => { const k = torontoDay(timeOf(o.createdAt)); takings.set(k, (takings.get(k) || 0) + Math.max(0, num(o.total) - refundedAmount(o))); });
  const revenueOn = key => takings.get(key) || 0;
  // A shorter month before is left short, never padded with days that don't exist.
  const days = daysBetween(week.start, week.end), before = daysBetween(week.prevStart, week.prevEnd);
  const title = id => bookTitles.get(id) || bookTitles.get(String(id)) || "A book no longer in the catalogue";

  const adds = new Map(sumMap(rows, "bookAdds").map(r => [r.key, r.count]));
  const funnel = rows.reduce((f, d) => {
    ["view", "add_to_cart", "checkout_start", "purchase"].forEach(k => { f[k] += num(d?.funnel?.[k]); });
    return f;
  }, { view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0 });

  return {
    week, words: wordsFor(week),
    cur, prev, people, came: cameIn(people, tCur, tPrev),
    worth: worthIn({ sales, daily, from: week.start, to: week.end, bookTitles }, 3),
    traffic: { cur: tCur, prev: tPrev },
    conversion: buyShare(cur, people ? people.cur : tCur.visits),
    prevConversion: buyShare(prev, people ? people.prev : tPrev.visits),
    days: week.kind === "month" ? days.map(k => String(Number(k.slice(8)))) : WEEKDAYS,
    revenueByDay: { cur: days.map(revenueOn), prev: before.map(revenueOn) },
    visitsByDay: { cur: days.map(k => num(dayOfDoc.get(k)?.visits)), prev: before.map(k => num(dayOfDoc.get(k)?.visits)) },
    bestSellers: cur.top,
    mostViewed: sumMap(rows, "bookViews").slice(0, 5).map(r => ({ title: title(r.key), views: r.count, adds: adds.get(r.key) || 0 })),
    sources: sumMap(rows, "sources", sourceName).slice(0, 6),
    devices: sumMap(rows, "devices"),
    funnel: funnel.view + funnel.add_to_cart + funnel.checkout_start + funnel.purchase > 0 ? funnel : null,
    searches: sumMap(rows, "searches").slice(0, 6),
    noResults: sumMap(rows, "noResults").slice(0, 6),
  };
}

/** Settings › Email sender › Shop alerts › Monday summary (on unless switched off). */
const weeklySummaryEnabled = notificationSettings => notificationSettings?.shopAlerts?.weeklySummary !== false;

/** Ids of each customer's first-ever paid sale, from every paid order read. */
function firstOrders(orders) {
  const first = new Map();
  (orders || []).filter(countsAsSale).forEach(o => {
    const email = String(o?.customer?.email || "").trim().toLowerCase();
    if (!email) return;
    const seen = first.get(email);
    if (!seen || timeOf(o.createdAt) < timeOf(seen.createdAt)) first.set(email, o);
  });
  return new Set([...first.values()].map(o => o.id));
}

module.exports = { WEEKLY_PDF_LINE, monthPdfLine, monthPeriod, lastMonthKey, endedMonth, isMonthReportDay, wordsFor, peopleLine, lastWeek, buildWeeklySummary, weeklyHighlights, weeklySummaryEnabled, firstOrders, countsAsSale, isOwnOrder, torontoDay };
