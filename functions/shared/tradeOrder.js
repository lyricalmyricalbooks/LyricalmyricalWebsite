// GENERATED from src/shared/tradeOrder.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// The rules of the bookshops' trade page (/trade), shared by the shop page, the admin and the server.
// A trade order is an ordinary order with `trade` (the shop's account). When the shop pays by invoice it also has
// `tradeInvoice`: it stays unpaid ("pending") until the money is confirmed, but may be packed and shipped at once.
// Both fields are written only by the server (firestore.rules keep browsers from adding them to an order).
Object.defineProperty(exports, "__esModule", { value: true });
exports.tradeInvoiceOverdue = exports.clearedToShip = exports.openTradeInvoice = exports.MAX_TRADE_DAYS = exports.MAX_TRADE_PERCENT = exports.DEFAULT_TRADE_TERMS = void 0;
exports.tradeUnitPrice = tradeUnitPrice;
exports.cleanTradeTerms = cleanTradeTerms;
exports.addDays = addDays;
/** 40% off, by card: what a newly approved shop gets unless the owner picks something else. */
exports.DEFAULT_TRADE_TERMS = { percent: 40, pay: "card", days: 30 };
exports.MAX_TRADE_PERCENT = 70;
exports.MAX_TRADE_DAYS = 120;
/** An order sent on an invoice that has not been paid yet. */
const openTradeInvoice = (o) => !!o?.tradeInvoice && o.paymentStatus === "pending" && o.status !== "cancelled";
exports.openTradeInvoice = openTradeInvoice;
/** May this order be packed and sent? Paid orders, and trade orders on an open invoice. */
const clearedToShip = (o) => o?.paymentStatus === "paid" || (0, exports.openTradeInvoice)(o);
exports.clearedToShip = clearedToShip;
/** A trade invoice still unpaid after its due day (days are "YYYY-MM-DD"). */
const tradeInvoiceOverdue = (o, today) => (0, exports.openTradeInvoice)(o) && !!o.tradeInvoice.dueAt && String(o.tradeInvoice.dueAt) < today;
exports.tradeInvoiceOverdue = tradeInvoiceOverdue;
/** The shop's price for one copy: its discount off the full price, or today's sale price when that is lower. */
function tradeUnitPrice(fullPrice, currentPrice, percent) {
    const full = Number(fullPrice), current = Number(currentPrice);
    if (!Number.isFinite(full) || full <= 0)
        return NaN;
    const trade = Math.round(full * (100 - percent)) / 100;
    return Number.isFinite(current) && current > 0 ? Math.min(trade, current) : trade;
}
/** Terms as saved; null when one is out of range (the owner typed it under "Other"). */
function cleanTradeTerms(value) {
    const percent = Number(value?.percent), days = Number(value?.days ?? exports.DEFAULT_TRADE_TERMS.days);
    const pay = value?.pay;
    if (!Number.isFinite(percent) || percent < 1 || percent > exports.MAX_TRADE_PERCENT)
        return null;
    if (pay !== "card" && pay !== "invoice")
        return null;
    if (!Number.isInteger(days) || days < 1 || days > exports.MAX_TRADE_DAYS)
        return null;
    return { percent: Math.round(percent * 10) / 10, pay, days };
}
/** `day` ("YYYY-MM-DD") plus a number of days. */
function addDays(day, days) {
    const at = new Date(`${day}T12:00:00Z`);
    at.setUTCDate(at.getUTCDate() + days);
    return at.toISOString().slice(0, 10);
}
