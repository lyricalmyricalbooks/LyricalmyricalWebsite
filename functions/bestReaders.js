// "Your best readers" for the Launches page: the same people Customers calls Champions (CA$250 or more, or five orders, and an
// order in the last 180 days). The admin page works it out in the browser (src/app/admin/customerInsights.ts); early buying
// has to know it on the server. bestReaders.test.js keeps the two in step.
"use strict";
const VIP_SPEND = 250;
const VIP_ORDERS = 5;
const AT_RISK_DAYS = 180;
const DAY = 86400000;
const CUSTOMER_FIELDS = ["customer.email", "customer.name", "createdAt", "paymentStatus", "isTest", "total", "refundedAmountMinor", "expectedAmountMinor", "checkoutCurrency", "expectedCurrency"];

const timeOf = v => (v && typeof v.toMillis === "function" ? v.toMillis() : Date.parse(String(v || "")) || 0);

/** The part of an order's CAD total that was refunded (overviewInsights.ts › refundedAmount). */
function refundedAmount(o) {
  const minor = Number(o?.refundedAmountMinor) || 0, total = Number(o?.total) || 0;
  if (minor <= 0 || total <= 0) return 0;
  const expected = Number(o?.expectedAmountMinor) || 0;
  if (expected > 0) return Math.min(total, (total * minor) / expected);
  return String(o?.checkoutCurrency || o?.expectedCurrency || "CAD").toUpperCase() === "CAD" ? Math.min(total, minor / 100) : 0;
}

/** Everyone who ever bought: Map email -> { email, name, best, spent }. Pure. */
function readersFrom(orders, now = Date.now()) {
  const map = new Map();
  for (const o of orders) {
    if (o?.isTest === true) continue;
    const paid = o?.paymentStatus === "paid";
    if (!paid && o?.paymentStatus !== "refunded") continue;
    const email = String(o.customer?.email || "").trim().toLowerCase();
    if (!email) continue;
    const at = timeOf(o.createdAt);
    const c = map.get(email) || { email, name: o.customer?.name || "", orders: 0, spent: 0, last: 0 };
    map.set(email, c);
    if (!paid) { c.refundedAt = Math.max(c.refundedAt || 0, at); continue; }
    c.orders += 1;
    c.spent += Math.max(0, (Number(o.total) || 0) - refundedAmount(o));
    if (at >= c.last) { c.last = at; if (o.customer?.name) c.name = o.customer.name; }
  }
  for (const c of map.values()) {
    const last = c.last || c.refundedAt || 0;
    const days = last ? Math.max(0, Math.floor((now - last) / DAY)) : 0;
    c.best = (c.spent >= VIP_SPEND || c.orders >= VIP_ORDERS) && days <= AT_RISK_DAYS;
  }
  return map;
}

module.exports = { AT_RISK_DAYS, CUSTOMER_FIELDS, VIP_SPEND, readersFrom, refundedAmount };
