// How a launch went (Promote › Launches): what sold by the end of the first day, who bought it, and who is still waiting.
// Worked out from the shop's own paid orders each time a launch is opened, never kept apart from them. Only the first day's
// total is kept on the launch (`launches/{bookId}.firstDay`), for the list of launches.
//
// The first day is the 24 hours after it went on sale, plus everything bought early before it. Test orders never count, nor
// do free gifts. Money is what the copies cost, before discounts and postage.
"use strict";
const { lower, orderCounts } = require("./earlyAccess");

const HOUR = 3600000, DAY = 24 * HOUR, HOURS = 12;
const RESULT_FIELDS = ["items", "customer.email", "status", "paymentStatus", "createdAt", "isTest", "sandboxPayment"];
const cents = n => Math.round(n * 100) / 100;
const timeOf = v => (v && typeof v.toMillis === "function" ? v.toMillis() : Date.parse(String(v || "")) || 0);
const counts = o => !!o && !o.isTest && !o.sandboxPayment && o.paymentStatus === "paid";

/** This book's sales since `from`: [{ email, at, early, copies, money }], one per order. Pure. */
function salesOf(orders, bookId, from, wanted = counts) {
  const out = [];
  for (const o of orders) {
    const at = timeOf(o?.createdAt);
    if (!wanted(o) || at < from) continue;
    const lines = (o.items || []).filter(i => i && i.id === bookId && i.promoGift !== true);
    if (!lines.length) continue;
    const qty = i => Math.max(0, Number(i.quantity) || 0);
    out.push({ email: lower(o.customer?.email), at, early: lines.some(i => !!i.earlyGuest), copies: lines.reduce((n, i) => n + qty(i), 0), money: lines.reduce((n, i) => n + qty(i) * (Number(i.price) || 0), 0) });
  }
  return out;
}

/** People in these sales, once each (an order with no address is somebody of its own), and what they spent. */
const group = sales => ({ people: new Set(sales.map((s, i) => s.email || `#${i}`)).size, money: cents(sales.reduce((n, s) => n + s.money, 0)) });
const startOf = (launchedAt, early) => Math.min(Date.parse(launchedAt), Date.parse(early?.openedAt || "") || Infinity);

/** One launch's results. `list`: the addresses that were waiting. `early`: what early buying was set to, or null. Pure. */
function resultsOf({ bookId, launchedAt, early, list, orders, now, left = null }) {
  const start = Date.parse(launchedAt);
  const sales = salesOf(orders, bookId, startOf(launchedAt, early));
  const first = sales.filter(s => s.at < start + DAY);
  const waited = new Set(list.map(lower));
  const before = first.filter(s => s.early), rest = first.filter(s => !s.early);
  const fromList = rest.filter(s => waited.has(s.email)), others = rest.filter(s => !waited.has(s.email));
  // Hour by hour from the moment it opened to everyone: half a day, or as long as orders kept coming.
  const hours = new Array(24).fill(0);
  for (const s of rest) if (s.at >= start) hours[Math.floor((s.at - start) / HOUR)] += 1;
  const lastHour = hours.reduce((last, n, i) => (n ? i + 1 : last), 0);
  const reach = early?.expected;
  return {
    over: now >= start + DAY, money: cents(first.reduce((n, s) => n + s.money, 0)), copies: first.reduce((n, s) => n + s.copies, 0), orders: first.length, left,
    early: early ? { who: early.who, first: early.first || 0, of: reach ? reach.mailed + reach.others : 0, ...group(before) } : null,
    list: { of: waited.size, ...group(fromList) }, others: group(others), hours: hours.slice(0, Math.max(HOURS, lastHour)),
    waiting: stillWaiting({ bookId, launchedAt, early, list, orders }).length,
  };
}

/** Who joined this list and hasn't bought, or ordered to pay by hand, however long ago it went on sale: addresses, in order. Pure. */
function stillWaiting({ bookId, launchedAt, early, list, orders }) {
  const bought = new Set(salesOf(orders, bookId, startOf(launchedAt, early), o => orderCounts(o) && !o.sandboxPayment).map(s => s.email));
  return [...new Set(list.map(lower))].filter(email => email && !bought.has(email)).sort();
}

module.exports = { DAY, RESULT_FIELDS, resultsOf, salesOf, startOf, stillWaiting };
