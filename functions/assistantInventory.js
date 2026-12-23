// What the website's Assistant may know from the inventory app: numbers per book, worked out here from the app's own
// saved records so no customer name, email, address, note or order number ever leaves this file. Pure; the reading is
// inventoryLinkStore.readBookRecords. The rules mirror lyrical-inventory src/lib/publisher-intel-tools.js
// (salesRowsForBook: a consignment sale counts from the store ledger, never from its copy in the history) and
// src/lib/stored-chunks.js (records kept in pieces).

const CHUNKED = "@chunked";
const num = (value) => Number(value) || 0;
const cents = (value) => Math.round(value * 100) / 100;
/** A label typed in the app (a channel, a shop's name): one short plain line. Authors can write some of these. */
const label = (value, max = 60) => String(value ?? "").replace(/[^\p{L}\p{N} &'’.,()/-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

const SIGNS = { "$": "CAD", "CA$": "CAD", "C$": "CAD", "US$": "USD", "€": "EUR", "£": "GBP" };
/** A currency kept as a code or a sign ("USD", "CA$"). A book with none is in euros, as the app itself reads it. */
const codeOf = (value, fallback) => { const raw = String(value || "").trim().toUpperCase(); return SIGNS[raw] || (/^[A-Z]{3}$/.test(raw) ? raw : fallback); };

/** The saved lists of one book: { hist, ledger, stores }. A record that can't be read whole throws, never half-counts. */
function bookLists(rows) {
  const byId = new Map((rows || []).map((row) => [row.id, row.fields || {}]));
  const list = (name) => {
    const fields = byId.get(name);
    if (!fields) return [];
    const pieces = Math.max(0, Math.floor(Number(fields.chunks) || 0));
    let text = fields.data;
    if (pieces) {
      text = "";
      for (let i = 1; i <= pieces; i += 1) {
        const piece = byId.get(`${name}@${i}`)?.data;
        if (typeof piece !== "string") throw new Error(`inventory record ${name} is missing piece ${i}`);
        text += piece;
      }
    } else if (text === CHUNKED) throw new Error(`inventory record ${name} is missing its pieces`);
    const parsed = typeof text === "string" ? JSON.parse(text) : text;
    if (parsed === undefined || parsed === null) return [];
    if (!Array.isArray(parsed)) throw new Error(`inventory record ${name} isn't a list`);
    return parsed.filter(Boolean);
  };
  return { hist: list("hist"), ledger: list("ledger"), stores: list("stores") };
}

const inRange = (date, from, to) => {
  const day = String(date || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && (!from || day >= from) && (!to || day <= to);
};

/** One book's copies sold and money by where they sold, between two days (inclusive; "" = open). */
function salesOf({ hist, ledger }, book, from = "", to = "") {
  const channels = new Map();
  const currencyOf = (row) => codeOf(row.cur, codeOf(book.currency, "EUR"));
  const add = (channel, copies, money, currency) => {
    const key = `${channel}|${currency}`;
    const row = channels.get(key) || { channel, copies: 0, money: 0, currency };
    row.copies += copies;
    row.money = cents(row.money + money);
    channels.set(key, row);
  };
  for (const row of hist) {
    if (row.voided || row.consignmentLink || row.gratuity || !inRange(row.date, from, to)) continue;
    const copies = num(row.qty);
    add(label(row.chan) || "Direct", copies, cents(copies * num(row.price ?? row.unitPrice)), currencyOf(row));
  }
  for (const row of ledger) {
    if (row.voided || row.type !== "Sale" || !inRange(row.date, from, to)) continue;
    add("Consignment", num(row.qty), cents(num(row.amountDue)), currencyOf(row));
  }
  const byChannel = [...channels.values()].filter((row) => row.copies || row.money).sort((a, b) => b.copies - a.copies);
  return { copies: byChannel.reduce((sum, row) => sum + row.copies, 0), byChannel };
}

/** Copies still sitting in other shops. */
function shelves({ stores }) {
  return stores
    .map((store) => ({ store: label(store.name), copies: Math.max(0, num(store.sent) - num(store.sold) - num(store.returned)) }))
    .filter((row) => row.store && row.copies > 0)
    .slice(0, 40);
}

/** What each shop owes for this book's copies it sold, and the day of its oldest unpaid sale ("" = not known). */
function owedBy({ stores, ledger }, book) {
  const currency = codeOf(book.currency, "EUR");
  return stores.filter((store) => num(store.amountOwed) > 0.004 && label(store.name)).map((store) => {
    const unpaid = ledger.filter((row) => !row.voided && row.type === "Sale" && row.paid === "pending" && (row.storeId ?? row.storeName) === (row.storeId !== undefined ? store.id : store.name))
      .map((row) => String(row.date || "").slice(0, 10)).filter((day) => inRange(day));
    return { store: label(store.name), amount: cents(num(store.amountOwed)), currency, since: unpaid.sort()[0] || "" };
  });
}

const IN_PERSON = ["pos", "fair", "event", "in person", "book fair"];
const dayOf = (value) => { const day = String(value || "").slice(0, 10); return inRange(day) ? day : ""; };

/** Where a sale typed into the history happened, in the few words the weekly look back uses. */
const placeOf = (chan) => { const c = String(chan || "").trim().toLowerCase(); return IN_PERSON.includes(c) ? "Fairs and in person" : /^(?:website|web|online)/.test(c) ? "Website" : "Direct"; };

/** One book as the bigger jobs count it (assistantJobMath.js): dated sales, and each shop's copies and debt. */
function jobFacts(lists, book) {
  const own = codeOf(book.currency, "EUR");
  const sales = [
    ...lists.hist.filter((r) => !r.voided && !r.consignmentLink && !r.gratuity).map((r) => ({ date: dayOf(r.date), copies: num(r.qty), fair: IN_PERSON.includes(String(r.chan || "").trim().toLowerCase()), place: placeOf(r.chan), money: cents(num(r.qty) * num(r.price ?? r.unitPrice)), currency: codeOf(r.cur, own) })),
    ...lists.ledger.filter((r) => !r.voided && r.type === "Sale").map((r) => ({ date: dayOf(r.date), copies: num(r.qty), fair: false, place: "Other shops", money: cents(num(r.amountDue)), currency: codeOf(r.cur, own) })),
  ].filter((s) => s.date);
  const owed = owedBy(lists, book);
  const shops = lists.stores.filter((store) => label(store.name)).map((store) => {
    const shop = label(store.name), debt = owed.find((o) => o.store === shop);
    const last = lists.ledger.filter((r) => !r.voided && (r.storeId !== undefined ? r.storeId === store.id : r.storeName === store.name)).map((r) => dayOf(r.date)).sort().at(-1) || "";
    const left = num(store.sent) - num(store.sold) - num(store.returned);
    return { shop, copies: Math.max(0, left), over: Math.max(0, -left), owes: debt?.amount || 0, currency: debt?.currency || own, since: debt?.since || "", last };
  });
  return { id: book.id, title: label(book.title, 200), onHand: Number.isFinite(book.onHand) ? book.onHand : null, price: book.price ?? null, unitCost: book.unitCost ?? null, currency: own, sales, shops };
}

/** Every one of these books as jobFacts. One whose records can't be read is named in `unread`, never counted as nothing. */
async function readFacts(store, books) {
  const read = [], unread = [];
  for (let i = 0; i < books.length; i += 10) {
    await Promise.all(books.slice(i, i + 10).map(async (book) => {
      try { read.push(jobFacts(bookLists(await store.readBookRecords(book.id, ["hist", "ledger", "stores"])), book)); } catch (err) {
        console.warn("assistant: inventory record skipped:", err?.message || err);
        unread.push(label(book.title, 200));
      }
    }));
  }
  return { books: read, unread: unread.sort() };
}

/**
 * Everything the Assistant may say about these inventory books. `records` = { [bookId]: rows | null } (null = couldn't be
 * read: said as such, never as zero).
 */
function inventoryReport(catalog, records, { from = "", to = "" } = {}) {
  return {
    books: catalog.map((book) => {
      const base = { inventoryId: book.id, title: label(book.title, 200), onHand: book.onHand ?? null, printRun: book.maxPrint ?? null };
      let lists = null;
      try { lists = records[book.id] ? bookLists(records[book.id]) : null; } catch (err) { console.warn("assistant: inventory record skipped:", err.message); }
      return lists ? { ...base, sold: salesOf(lists, book, from, to), atStores: shelves(lists) } : { ...base, sold: "couldn't be read" };
    }),
    note: "The Website channel already includes the website's own orders. Never add website sales to these. Consignment money is the press's share after the shop's cut. Never add different currencies together. onHand null = the app hasn't published a count.",
  };
}

module.exports = { bookLists, codeOf, salesOf, shelves, owedBy, jobFacts, readFacts, inventoryReport, label };
