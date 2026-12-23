// The weekly look back (docs/agent-notes/assistant.md › A weekly look back): one page about Monday to Sunday in both apps.
// What sold and where, what the Assistant prepared and what became of it, and what is worth doing next. Counted here from
// the apps' own records, never by the AI. A part that couldn't be read is null, never shown as nothing.
//
//   { from, to, earlier, later, sold: { copies, before, books: [{ title, copies, before }], places: [{ place, copies }], unread } | null,
//     website: { orders, money, before: { orders, money } }, did: { asked, done, undone, no, waiting, costMicros,
//     changes: [{ id, summary, status }] }, next: [{ id, title, sub, action }] }
//
// The inventory side is a few hundred records, so a week's count is kept for six hours in `assistantWeeks/{monday}` (server
// only, no rule in firestore.rules). It is counted again after that: a fair's sales are often typed in days later.
const { shopDate } = require("./shared/preorder");
const { createReads } = require("./assistantReads");
const { readFacts } = require("./assistantInventory");
const { lasts } = require("./assistantAhead");
const { toTidy } = require("./assistantTidy");

const KEEP_FOR = 6 * 3600000;
const MAX_BOOKS = 200;
const SOON = 42; // days
const TOP = 6;
const BACK = 26; // weeks
const noon = (day) => Date.parse(`${day}T12:00:00Z`);
const plusDays = (day, n) => new Date(noon(day) + n * 86400000).toISOString().slice(0, 10);
const mondayOf = (day) => plusDays(day, -((new Date(noon(day)).getUTCDay() + 6) % 7));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listOf = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Copies sold everywhere from `from` to `to`, a book at a time, beside the seven days before. `facts` = jobFacts' books. */
function soldIn(facts, from, to) {
  const back = plusDays(from, -7), places = new Map();
  const books = facts.map((b) => {
    const row = { title: b.title, copies: 0, before: 0 };
    for (const s of b.sales) {
      if (s.date >= from && s.date <= to) { row.copies += s.copies; const place = s.place || "Direct"; places.set(place, (places.get(place) || 0) + s.copies); }
      else if (s.date >= back && s.date < from) row.before += s.copies;
    }
    return row;
  });
  return {
    copies: books.reduce((n, b) => n + b.copies, 0), before: books.reduce((n, b) => n + b.before, 0),
    books: books.filter((b) => b.copies > 0).sort((a, b) => b.copies - a.copies || a.title.localeCompare(b.title)).slice(0, TOP),
    places: [...places].map(([place, copies]) => ({ place, copies })).filter((p) => p.copies > 0).sort((a, b) => b.copies - a.copies),
  };
}
/** "9 more than the week before" */
const against = (now, before) => (now === before ? "the same as the week before" : `${Math.abs(now - before)} ${now > before ? "more" : "fewer"} than the week before`);

/** The Monday morning line in the note. `sold` = soldIn() for last week. */
const weekItem = (sold) => ({
  id: "week", title: "Last week, looked back on", sub: sold.copies ? `${plural(sold.copies, "copy", "copies")} sold, ${against(sold.copies, sold.before)}` : "Nothing sold in either app",
  action: { label: "Read it", short: "Read", tab: "assistant/week" },
});

/** deps: { db, store (inventoryLinkStore), now }. `week` = any day of the week wanted; "" = the last whole one. */
async function weekBack({ db, store, now = () => new Date() }, week = "") {
  const at = now(), today = shopDate(at), last = plusDays(mondayOf(today), -7);
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(week) && Number.isFinite(noon(week)) ? mondayOf(week) : last;
  const first = plusDays(last, -7 * BACK), from = asked > last ? last : asked < first ? first : asked, to = plusDays(from, 6);
  const reads = createReads({ db, store, now });

  async function fromInventory() {
    const ref = db.collection("assistantWeeks").doc(from), snap = await ref.get(), old = snap.exists ? snap.data() : null;
    if (old?.v === 1 && old.day === today && at.getTime() - Date.parse(old.at) < KEEP_FOR) return old;
    const books = (await store.readCatalog()).slice(0, MAX_BOOKS);
    const { books: facts, unread } = await readFacts(store, books);
    if (books.length && !facts.length) throw new Error("no book's records could be read");
    const soon = facts.map((b) => lasts(b, today)).filter((r) => r.runsOut && r.days <= SOON).sort((a, b) => a.days - b.days).map((r) => ({ id: r.inventoryId, title: r.title, lasts: r.lasts }));
    const fresh = { v: 1, day: today, at: at.toISOString(), sold: { ...soldIn(facts, from, to), unread: unread.length }, soon };
    await ref.set(fresh);
    return fresh;
  }
  /** What was asked and prepared from Monday 00:00 to Sunday 24:00 in Toronto; read a little wide, then cut by the shop's day. */
  const within = async (collection, field) => (await db.collection(collection).where(field, ">=", `${from}T00:00:00.000Z`).where(field, "<", `${plusDays(to, 2)}T00:00:00.000Z`).limit(1000).get()).docs
    .map((d) => ({ id: d.id, ...d.data() })).filter((r) => { const day = shopDate(new Date(r[field])); return day >= from && day <= to; });

  const [app, sales, before, entries, changes, books] = await Promise.all([
    fromInventory().catch((err) => { console.warn("assistantWeek: the inventory app couldn't be read:", err?.message || err); return null; }),
    reads.websiteSales({ from, to }), reads.websiteSales({ from: plusDays(from, -7), to: plusDays(from, -1) }),
    within("assistantRecord", "at"), within("assistantChanges", "createdAt"), reads.rawBooks(),
  ]);

  const stands = (c) => (c.status === "proposed" ? (Date.parse(c.expiresAt) > at.getTime() ? "waiting" : "late") : c.status === "dismissed" ? "no" : c.status === "undone" ? "undone" : "done");
  const prepared = [
    ...changes.map((c) => ({ id: c.id, summary: c.summary, status: stands(c), at: c.createdAt })),
    ...entries.flatMap((e) => (e.did || []).map((d, i) => ({ id: `${e.id}-${i}`, summary: d.summary, status: d.status, at: e.at }))),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const count = (status) => prepared.filter((c) => c.status === status).length;

  const next = [];
  const soon = app?.soon || [];
  if (soon.length) {
    next.push({
      id: "low", title: soon.length === 1 ? `${soon[0].title} runs out soon` : `${soon.length} books run out within six weeks`,
      sub: soon.length === 1 ? `Gone in ${soon[0].lasts} at the pace it sells` : `${listOf(soon.slice(0, 3).map((b) => b.title))}${soon.length > 3 ? ` and ${soon.length - 3} more` : ""}`,
      action: { label: "Plan a restock", short: "Plan", ask: "Plan a restock", job: { job: "restock", only: soon.slice(0, 40).map((b) => b.id) } },
    });
  }
  const bare = toTidy(books).filter((r) => !r.mute);
  if (bare.length) {
    next.push({
      id: "tidy", title: bare.length === 1 ? `${bare[0].title}'s page says too little` : `${bare.length} book pages say too little`, sub: "No description, a very short one, or nothing written for Google",
      action: { label: "Draft the words", short: "Draft", ask: "Tidy the book pages", job: { job: "tidy" } },
    });
  }
  return {
    from, to, earlier: from > first ? plusDays(from, -7) : "", later: from < last ? plusDays(from, 7) : "",
    sold: app?.sold || null,
    website: { orders: sales.orders, money: sales.moneyCAD, before: { orders: before.orders, money: before.moneyCAD } },
    did: {
      asked: entries.filter((e) => e.kind === "question").length, done: count("done"), undone: count("undone"), no: count("no"), waiting: count("waiting"),
      costMicros: entries.reduce((n, e) => n + (Number(e.costMicros) || 0), 0), changes: prepared.map(({ id, summary, status }) => ({ id, summary, status })).slice(-40).reverse(),
    },
    // What to do next is about today, so only the newest week carries it.
    next: from === last ? next : [],
  };
}

module.exports = { weekBack, weekItem, soldIn, mondayOf, plusDays, against };
