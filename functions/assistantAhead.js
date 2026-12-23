// Looking ahead (docs/agent-notes/assistant.md › Looking ahead): how long the copies on hand last, what a reprint costs
// and when it has paid for itself, and what other shops still owe. Pure, and the same answer every time: the AI only
// passes these figures on. Every figure that rests on something not known says so in `note`; nothing is filled in.
//
// A book here is jobFacts' (assistantInventory.js): { id, title, onHand, price, currency, unitCost, sales: [{ date,
// copies, fair, money, currency }], shops: [{ shop, owes, currency, since }] }.
const { spanWords, dayNo } = require("./assistantJobMath");

const YEAR = 365, QUARTER = 90;
const ENOUGH = 3; // copies sold in a year before a pace is worth saying
const FAR = 730; // days: anything later is "more than two years"
const cents = (value) => Math.round(value * 100) / 100;
const dayAfter = (today, days) => new Date(Date.parse(`${today}T12:00:00Z`) + Math.round(days) * 86400000).toISOString().slice(0, 10);
const sum = (rows, of) => rows.reduce((total, row) => total + of(row), 0);

/** Copies a day: the faster of the last 90 days and the last year, as the restock list counts it. */
function paceOf(book, today) {
  const now = dayNo(today);
  const within = (days) => sum(book.sales.filter((s) => { const ago = now - dayNo(s.date); return ago >= 0 && ago < days; }), (s) => s.copies);
  const quarter = within(QUARTER), year = within(YEAR);
  return { quarter, year, perDay: Math.max(quarter / QUARTER, year / YEAR, 0) };
}

/** How long one book's copies last. `runsOut` = a day, or "" when there is no telling. */
function lasts(book, today) {
  const { quarter, year, perDay } = paceOf(book, today);
  const base = { inventoryId: book.id, title: book.title, onHand: book.onHand, soldIn90Days: quarter, soldInAYear: year, aMonth: Math.round(perDay * 30 * 10) / 10 };
  if (book.onHand === null) return { ...base, runsOut: "", note: "Its copies aren't counted in the inventory app." };
  if (book.onHand <= 0) return { ...base, runsOut: "", note: "None are left now." };
  if (year < ENOUGH) return { ...base, runsOut: "", note: "Too few sold in the last year to say when it runs out." };
  const days = book.onHand / perDay;
  if (days > FAR) return { ...base, runsOut: "", days: Math.round(days), note: "At this pace the copies last more than two years." };
  return { ...base, runsOut: dayAfter(today, days), days: Math.round(days), lasts: spanWords(days) };
}

/** What a copy really brought in over the last year, in the book's own currency. null when nothing sold in it. */
function perCopy(book, today) {
  const now = dayNo(today);
  const rows = book.sales.filter((s) => { const ago = now - dayNo(s.date); return ago >= 0 && ago < YEAR && s.currency === book.currency && s.copies > 0; });
  const copies = sum(rows, (s) => s.copies), money = sum(rows, (s) => s.money);
  return copies > 0 && money > 0 ? { amount: cents(money / copies), copies } : null;
}

/**
 * What printing `copies` more costs and when it has paid for itself. `cost` = the printer's whole price when the owner
 * gave one; without it, what each copy cost the last time. The copies on hand sell first, so the day counts them too.
 */
function reprint(book, { copies, cost = null, today }) {
  const base = { inventoryId: book.id, title: book.title, copies, currency: book.currency };
  const total = cost > 0 ? cents(cost) : book.unitCost > 0 ? cents(book.unitCost * copies) : null;
  if (total === null) return { ...base, needs: "What the printer asks. The inventory app has no printing cost for this book." };
  const earned = perCopy(book, today), each = earned?.amount ?? (book.price > 0 ? book.price : null);
  if (!each) return { ...base, cost: total, needs: "What a copy sells for. It has no price and no sales in the last year." };
  const { year, perDay } = paceOf(book, today);
  const breakEven = Math.ceil(total / each), onHand = Math.max(0, book.onHand ?? 0);
  const known = year >= ENOUGH;
  const day = (n) => (known && n / perDay <= FAR * 2 ? dayAfter(today, n / perDay) : "");
  const notes = [
    cost > 0 ? "" : "The cost is what each copy cost at the last printing. A new quote may differ.",
    earned ? "" : "Nothing sold in the last year in its own currency, so its full price is used. Shops and fairs bring in less.",
    onHand ? `The ${onHand} on hand sell first, so the days count those too.` : "",
    known ? "" : "Too few sold in the last year to give a day.",
    breakEven > copies ? "Even if every copy sells, it doesn't earn back what it costs." : "",
  ].filter(Boolean);
  return {
    ...base, cost: total, costACopy: cents(total / copies), bringsInACopy: each, paidBackAfterCopies: breakEven,
    paidBackBy: breakEven <= copies ? day(onHand + breakEven) : "", allSoldBy: day(onHand + copies), leftOverIfAllSell: cents(copies * each - total), soldInAYear: year, notes,
  };
}

/** What other shops still owe, oldest first, and the day each has owed for `remind` days. Currencies stay apart. */
function moneyComing(books, { today, remind = 30 }) {
  const now = dayNo(today), shops = new Map(), totals = new Map();
  for (const book of books) {
    for (const s of book.shops.filter((x) => x.owes > 0)) {
      const key = `${s.shop.toLowerCase()}|${s.currency}`;
      const row = shops.get(key) || { shop: s.shop, owes: 0, currency: s.currency, since: "" };
      row.owes = cents(row.owes + s.owes);
      if (s.since && (!row.since || s.since < row.since)) row.since = s.since;
      shops.set(key, row);
      totals.set(s.currency, cents((totals.get(s.currency) || 0) + s.owes));
    }
  }
  const rows = [...shops.values()].map((r) => {
    if (!r.since) return { ...r, note: "The day of the sale isn't known." };
    const days = now - dayNo(r.since);
    return { ...r, owedForDays: days, ...(days >= remind ? { remindNow: true } : { remindOn: dayAfter(r.since, remind) }) };
  }).sort((a, b) => (a.since || "9999").localeCompare(b.since || "9999") || b.owes - a.owes);
  return { shops: rows, totals: [...totals].map(([currency, amount]) => ({ currency, amount })) };
}

module.exports = { lasts, reprint, moneyComing, paceOf, perCopy };
