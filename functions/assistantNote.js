// The Assistant's morning note: one short list of what is worth doing today in either app, put together here from both
// apps' own records. No AI and no guesses: a part that couldn't be read is said to be missing, never shown as nothing.
//
//   { at, items: [{ id, title, sub, action }], used: [ids of the rules it went by], missing: "inventory" | "" }
//   action = { label, short } with `tab` (an admin page), `ask` (words for the chat) or `app: true` (the inventory app). `job`
//   beside `ask` = the bigger job it stands for (assistantJobs.js), planned at once without the AI. `goal: { id, step }` =
//   a step of an open job to tick off (assistantGoals.js). An item with `hush` can be told to stop (assistantTrouble.js)
//
// What the inventory app holds is read at most every 20 minutes (`adminSecrets/assistantNote`): it is a few hundred
// records. Orders and messages are read each time, so sending an order takes it off the list at once.
const { shopDate } = require("./shared/preorder");
const { createReads } = require("./assistantReads");
const { readFacts, codeOf } = require("./assistantInventory");
const { createGoals, goalItems } = require("./assistantGoals");
const { inventoryTrouble, websiteTrouble, together, troubleItems, stillLoud } = require("./assistantTrouble");
const { differences } = require("./assistantMatch");
const { rulesOf, numbersFrom } = require("./assistantRules");
const { weekItem, soldIn, mondayOf, plusDays } = require("./assistantWeek");

const KEEP_FOR = 20 * 60000;
const JUST_SOLD_OUT = 7 * 86400000;
const MAX_BOOKS = 200;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listOf = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const dayNumber = (day) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86400000);
const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
const isoOf = (value) => (typeof value === "string" ? value : value?.toDate ? value.toDate().toISOString() : "");

/** "today", "yesterday", "Saturday" (this past week), "3 December" */
function dayWords(day, today) {
  const ago = daysBetween(day, today);
  if (ago <= 0) return "today";
  if (ago === 1) return "yesterday";
  const at = new Date(`${day}T12:00:00Z`);
  if (ago < 7) return DAYS[at.getUTCDay()];
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]}${day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${at.getUTCFullYear()}`}`;
}
const SIGN = { CAD: "$", USD: "US$", EUR: "€", GBP: "£" };
const moneyWords = (amount, currency) => `${SIGN[currency] ?? `${currency} `}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

/** Books with few copies left, and ones that sold out in the last week. `low` = that many copies or fewer. */
function lowBooks(books, low, at) {
  return books
    .filter((b) => Number.isFinite(b.onHand) && b.onHand <= low && (b.onHand > 0 || at - Date.parse(b.feedAt || "") < JUST_SOLD_OUT))
    .sort((a, b) => a.onHand - b.onHand);
}
function lowItem(books) {
  if (!books.length) return null;
  const said = books.slice(0, 3).map((b) => (b.onHand > 0 ? `${b.title} has ${b.onHand} left` : `${b.title} just sold out`));
  if (books.length > 3) said.push(`${books.length - 3} more`);
  const names = listOf(books.slice(0, 12).map((b) => b.title));
  return {
    id: "low", title: books.length === 1 ? `${books[0].title} is running low` : `${books.length} books are running low`,
    sub: books.length === 1 ? (books[0].onHand > 0 ? `${plural(books[0].onHand, "copy", "copies")} left` : "It just sold out") : said.join(", "),
    action: { label: "Plan a restock", short: "Plan", ask: `Plan a restock for ${names}. Go by what each sold everywhere in the last 90 days, and say how many copies to print and why.`, job: { job: "restock", only: books.map((b) => b.id) } },
  };
}

/** Shops that have owed money for at least `after` days. */
function owedItems(rows, after, today) {
  const late = rows.filter((r) => !r.since || daysBetween(r.since, today) >= after).sort((a, b) => String(a.since || "0").localeCompare(String(b.since || "0")));
  if (!late.length) return [];
  const about = (r) => `${r.store}, ${moneyWords(r.amount, r.currency)}${r.since ? ` since ${dayWords(r.since, today)}` : ""}`;
  const ask = (some) => `Draft a short, friendly payment reminder ${some.length === 1 ? "to this shop" : "to each of these shops"}: ${some.map(about).join("; ")}. I'll send ${some.length === 1 ? "it" : "them"} myself.`;
  if (late.length <= 2) {
    return late.map((r, i) => ({
      id: `owed-${i}`, title: `${r.store} owes ${moneyWords(r.amount, r.currency)}`,
      sub: r.since ? `Owed for ${plural(daysBetween(r.since, today), "day")}` : "For copies it sold",
      action: { label: "Draft a reminder", short: "Draft", ask: ask([r]), job: { job: "shops", only: [r.store] } },
    }));
  }
  return [{
    id: "owed", title: `${late.length} shops owe you`,
    sub: `${late.slice(0, 3).map((r) => `${r.store} ${moneyWords(r.amount, r.currency)}`).join(", ")}${late.length > 3 ? `, ${late.length - 3} more` : ""}`,
    action: { label: "Draft reminders", short: "Draft", ask: ask(late.slice(0, 8)), job: { job: "shops", only: late.map((r) => r.store) } },
  }];
}

/** What the two apps disagree on (assistantMatch.js). */
function matchItem(found) {
  if (!found.length) return null;
  const said = found.slice(0, 2).map((d) => `${d.title}: ${d.sub}`);
  if (found.length > 2) said.push(`${found.length - 2} more`);
  return {
    id: "match", title: found.length === 1 ? "1 thing doesn't match" : `${found.length} things don't match`, sub: said.join(". "),
    action: { label: "See the fix", short: "Fix", ask: "Show me everything the website and the inventory app disagree on, with the fix for each.", job: { job: "match" } },
  };
}

/** What each shop owes over all its books, a currency at a time, since its oldest unpaid sale. */
function owedTogether(rows) {
  const shops = new Map();
  for (const r of rows) {
    const key = `${r.store.toLowerCase()}|${r.currency}`;
    const kept = shops.get(key);
    if (!kept) shops.set(key, { ...r });
    else {
      kept.amount = Math.round((kept.amount + r.amount) * 100) / 100;
      kept.since = kept.since && r.since ? (kept.since < r.since ? kept.since : r.since) : kept.since || r.since;
    }
  }
  return [...shops.values()];
}

/** deps: { db, store (inventoryLinkStore), now }. `own` = adminSecrets/assistant. */
async function morningNote({ db, store, now = () => new Date() }, own) {
  const at = now(), today = shopDate(at);
  const rules = numbersFrom(rulesOf(own));
  const kept = db.collection("adminSecrets").doc("assistantNote");

  async function fromInventory() {
    const snap = await kept.get();
    const old = snap.exists ? snap.data() : null;
    if (old?.v === 4 && old.day === today && at.getTime() - Date.parse(old.at) < KEEP_FOR) return old;
    const books = (await store.readCatalog()).slice(0, MAX_BOOKS);
    const { books: facts, unread } = await readFacts(store, books);
    if (unread.length) throw new Error(`${unread.length} books' records couldn't be read`);
    const owed = facts.flatMap((b) => b.shops.filter((s) => s.owes > 0).map((s) => ({ store: s.shop, amount: s.owes, currency: s.currency, since: s.since })));
    const fresh = { v: 4, week: soldIn(facts, plusDays(mondayOf(today), -7), plusDays(mondayOf(today), -1)), day: today, at: at.toISOString(), trouble: inventoryTrouble(facts, today), books: books.map(({ id, title, author, isbn, price, currency, onHand, feedAt, unitCost }) => ({ id, title, unitCost: unitCost ?? null, author: author || "", isbn: isbn || "", price: price ?? null, currency: currency || "", onHand: onHand ?? null, feedAt: feedAt || null })), owed: owedTogether(owed) };
    await kept.set(fresh);
    return fresh;
  }
  const inventory = fromInventory().catch((err) => { console.warn("assistantNote: the inventory app couldn't be read:", err?.message || err); return null; });
  const messagesIn = (status) => db.collection("contactMessages").where("status", "==", status).select("createdAt").limit(100).get();
  const reads = createReads({ db, store, now });
  const [waiting, fresh, emailed, app, state, books, goals, codes] = await Promise.all([reads.waiting(), messagesIn("new"), messagesIn("emailed"), inventory, reads.linkState(), reads.rawBooks(), createGoals({ db, now }).list(), db.collection("discounts").limit(200).get()]);

  const items = [];
  // Monday only: by Tuesday it is old news, and the Week page keeps it.
  if (app && mondayOf(today) === today) items.push(weekItem(app.week));
  const { ordersToSend, oldestOrderToSend, reviewsToRead, bookshopsAsking, bookshopInvoicesLate } = waiting.website;
  if (ordersToSend) {
    items.push({
      id: "orders", title: `${plural(ordersToSend, "order")} to send`,
      sub: oldestOrderToSend ? `${ordersToSend === 1 ? "It is" : "The oldest is"} from ${dayWords(oldestOrderToSend, today)}` : "",
      action: { label: ordersToSend === 1 ? "Get it out" : "Get them out", short: "Start", ask: "Get today's orders out", job: { job: "send" } },
    });
  }
  if (bookshopsAsking.length) items.push({ id: "bookshops", title: bookshopsAsking.length === 1 ? `${bookshopsAsking[0]} asks to order as a bookshop` : `${bookshopsAsking.length} bookshops ask to order`, sub: "They can order once you approve them", action: { label: "Answer them", short: "Answer", tab: "bookshops" } });
  if (bookshopInvoicesLate.length) items.push({ id: "bookshop-invoices", title: bookshopInvoicesLate.length === 1 ? `${bookshopInvoicesLate[0].shop} is late with an invoice` : `${bookshopInvoicesLate.length} bookshop invoices are late`, sub: listOf(bookshopInvoicesLate.slice(0, 3).map((i) => `${moneyWords(i.totalCAD, "CAD")}, due ${dayWords(i.due, today)}`)), action: { label: "See them", short: "See", tab: "bookshops" } });
  items.push(...goalItems(goals, today));
  const low = app ? lowBooks(app.books, rules.low, at.getTime()) : [];
  if (low.length) items.push(lowItem(low));
  const owed = app ? owedItems(app.owed, rules.remind, today) : [];
  items.push(...owed);
  const unmatched = app ? matchItem(differences({ state, books, appBooks: app.books, at: at.getTime() })) : null;
  if (unmatched) items.push(unmatched);
  // The inventory app keeps a book's currency as it was typed; only a Canadian price can be held against the website's.
  const costs = (app?.books || []).map((b) => ({ ...b, currency: codeOf(b.currency, "EUR") }));
  items.push(...troubleItems(stillLoud(together(app?.trouble || [], websiteTrouble({ books, codes: codes.docs.map((d) => d.data()), appBooks: costs, links: state.links || {}, now: at })), own)));
  const messages = [...fresh.docs, ...emailed.docs].map((d) => isoOf(d.data().createdAt)).filter(Boolean).sort();
  const count = fresh.docs.length + emailed.docs.length;
  if (count) {
    items.push({
      id: "messages", title: count === 1 ? "1 message is waiting" : `${count} messages are waiting`,
      sub: messages[0] ? `${count === 1 ? "It came" : "The oldest came"} ${/^\d/.test(dayWords(shopDate(new Date(messages[0])), today)) || DAYS.includes(dayWords(shopDate(new Date(messages[0])), today)) ? "on " : ""}${dayWords(shopDate(new Date(messages[0])), today)}` : "",
      action: { label: count === 1 ? "Read it" : "Read them", short: "Read", tab: "messages" },
    });
  }
  if (reviewsToRead) items.push({ id: "reviews", title: `${plural(reviewsToRead, "review")} to read`, sub: "Shown on the book's page once you say so", action: { label: reviewsToRead === 1 ? "Read it" : "Read them", short: "Read", tab: "reviews" } });
  const there = waiting.inventoryApp.items.filter((i) => i.title && Number(i.count) !== 0);
  if (there.length) {
    items.push({
      id: "inventory", title: there.length === 1 ? there[0].title : `${there.length} things wait in the inventory app`,
      sub: there.length === 1 ? "In the inventory app" : there.slice(0, 3).map((i) => i.title).join(", "),
      action: { label: "Open inventory", short: "Open", app: true },
    });
  }
  return {
    at: at.toISOString(), items, missing: app ? "" : "inventory",
    used: [low.length && rules.lowRule, owed.length && rules.remindRule].filter(Boolean),
  };
}

module.exports = { morningNote, dayWords, lowBooks, owedItems, owedTogether };
