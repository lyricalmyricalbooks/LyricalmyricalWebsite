// The sums behind the Assistant's bigger jobs (assistantJobs.js): how many copies to print, what to pack for a fair and
// which shops to write to. Pure, and the same answer every time: the AI never works any of this out.
//
// A book here is { id, title, onHand (null = not counted), sales: [{ date, copies, fair }], shops: [{ shop, copies,
// owes, currency, since, last }] }; dates are YYYY-MM-DD, `last` = the shop's latest entry of any kind.
const DAY = 86400000;
const RUNS_OUT_WITHIN = 60; // days
const COVER = 180; // days of sales a reprint should last
const ENOUGH_TO_JUDGE = 3; // copies sold in a year before a number is worth suggesting
const FAIR_GAP = 3; // days between sales that still belong to one fair
const FAIRS_BACK = 730;
const FIRST_TIME = 3; // copies of a book that has never been to a fair
const QUIET_AFTER = 60;

const dayNo = (day) => Math.round(Date.parse(`${day}T12:00:00Z`) / DAY);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const copiesOf = (n) => plural(n, "copy", "copies");
const sum = (rows) => rows.reduce((total, row) => total + (Number(row.copies) || 0), 0);
const roundUp = (n, step) => Math.ceil(n / step) * step;
/** The owner's own number for a book, when they gave one. */
const chosen = (copies, id) => (Object.hasOwn(copies || {}, id) && Number.isInteger(copies[id]) && copies[id] >= 0 && copies[id] <= 100000 ? copies[id] : null);

/** "about 12 days", "about 5 weeks", "about 4 months" */
function spanWords(days) {
  if (days < 14) return `about ${plural(Math.max(1, Math.round(days)), "day")}`;
  if (days < 70) return `about ${Math.round(days / 7)} weeks`;
  return `about ${Math.round(days / 30)} months`;
}

/**
 * Books that run out within two months at the pace they sell, or are at or under the owner's low number. The pace is
 * the faster of the last 90 days and the last year. `only` = these books, whatever their pace.
 */
function restockRows(books, { today, low = 5, only = [], copies = {} }) {
  const now = dayNo(today);
  const rows = [];
  for (const book of books) {
    if (only.length ? !only.includes(book.id) : book.onHand === null) continue;
    const within = (days) => sum(book.sales.filter((s) => { const ago = now - dayNo(s.date); return ago >= 0 && ago < days; }));
    const quarter = within(90), year = within(365);
    const pace = Math.max(quarter / 90, year / 365);
    const onHand = book.onHand ?? 0;
    const lasts = pace > 0 ? onHand / pace : Infinity;
    if (!only.length && !(year > 0 && (onHand <= low || lasts < RUNS_OUT_WITHIN))) continue;
    const known = year >= ENOUGH_TO_JUDGE;
    const suggested = known ? Math.max(25, roundUp(pace * COVER - onHand, 25)) : null;
    const sold = quarter ? `${quarter} sold in 90 days` : year ? `${year} sold in a year` : "none sold in a year";
    const until = !onHand ? "" : known ? `gone in ${spanWords(lasts)}` : "too few sales to suggest a number";
    rows.push({ id: book.id, title: book.title, sub: `${book.onHand === null ? "Not counted" : onHand ? `${onHand} left` : "None left"}, ${sold}${until && `, ${until}`}`, copies: chosen(copies, book.id) ?? suggested, lasts });
  }
  return rows.sort((a, b) => a.lasts - b.lasts || a.title.localeCompare(b.title)).map(({ lasts, ...row }) => row);
}

/** The fairs in these books' sales: runs of days with in-person sales, newest last. */
function fairsIn(books, today) {
  const now = dayNo(today);
  const days = [...new Set(books.flatMap((b) => b.sales.filter((s) => s.fair && s.copies > 0).map((s) => dayNo(s.date))))]
    .filter((d) => d <= now && now - d <= FAIRS_BACK).sort((a, b) => a - b);
  const fairs = [];
  for (const day of days) {
    if (fairs.length && day - fairs.at(-1).to <= FAIR_GAP) fairs.at(-1).to = day;
    else fairs.push({ from: day, to: day });
  }
  return fairs;
}

/**
 * What to pack: a quarter more than each book sold on average at the fairs it sold at, never more than there is. A book
 * that sells elsewhere but has never sold at a fair gets a few. `only` = just these books.
 */
function fairRows(books, { today, only = [], copies = {} }) {
  const now = dayNo(today);
  const fairs = fairsIn(books, today);
  const rows = [];
  for (const book of books) {
    if (only.length && !only.includes(book.id)) continue;
    const mine = chosen(copies, book.id);
    const sold = fairs.map((f) => sum(book.sales.filter((s) => s.fair && dayNo(s.date) >= f.from && dayNo(s.date) <= f.to))).filter((n) => n > 0);
    const alive = book.sales.some((s) => { const ago = now - dayNo(s.date); return ago >= 0 && ago < 365; });
    if (!only.length && mine === null && !(book.onHand > 0 && (sold.length || alive))) continue;
    const average = sold.length ? sold.reduce((a, b) => a + b, 0) / sold.length : 0;
    const wanted = sold.length ? Math.ceil(average * 1.25) : FIRST_TIME;
    const most = book.onHand ?? Infinity;
    const pack = Math.min(wanted, Math.max(0, most));
    const history = sold.length ? `${sold.length === 1 ? `${sold[0]} sold at its one fair` : `About ${Math.round(average)} sold at each of ${sold.length} fairs`}` : "New to fairs";
    rows.push({
      id: book.id, title: book.title, copies: mine ?? pack, order: average,
      sub: `${history}, ${book.onHand === null ? "not counted" : `${book.onHand} on hand`}${(mine ?? wanted) > most ? ", so fewer than you may need" : ""}`,
    });
  }
  return rows.sort((a, b) => b.order - a.order || a.title.localeCompare(b.title)).map(({ order, ...row }) => row);
}

/** Shops that have owed for `remind` days or more, or have copies and haven't been heard from for two months. */
function shopRows(books, { today, remind = 30, only = [] }) {
  const now = dayNo(today);
  const shops = new Map();
  for (const book of books) {
    for (const s of book.shops) {
      const key = s.shop.toLowerCase();
      const row = shops.get(key) || { shop: s.shop, owes: new Map(), since: "", last: "", copies: 0, titles: [] };
      if (s.owes > 0) {
        row.owes.set(s.currency, Math.round(((row.owes.get(s.currency) || 0) + s.owes) * 100) / 100);
        if (s.since && (!row.since || s.since < row.since)) row.since = s.since;
      }
      if (s.last > row.last) row.last = s.last;
      if (s.copies > 0) { row.copies += s.copies; row.titles.push(book.title); }
      shops.set(key, row);
    }
  }
  return [...shops.values()].map((row) => {
    const owes = [...row.owes].map(([currency, amount]) => ({ currency, amount }));
    const owedFor = row.since ? now - dayNo(row.since) : null;
    const quietFor = row.last ? now - dayNo(row.last) : null;
    return { ...row, owes, owedFor, quietFor, late: owes.length > 0 && (owedFor === null || owedFor >= remind), quiet: row.copies > 0 && quietFor !== null && quietFor >= QUIET_AFTER };
  }).filter((row) => (only.length ? only.includes(row.shop.toLowerCase()) : row.late || row.quiet))
    .sort((a, b) => Number(b.late) - Number(a.late) || (b.owedFor ?? 0) - (a.owedFor ?? 0) || (b.quietFor ?? 0) - (a.quietFor ?? 0) || a.shop.localeCompare(b.shop));
}

module.exports = { restockRows, fairRows, fairsIn, shopRows, spanWords, plural, copiesOf, dayNo };
