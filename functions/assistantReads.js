// What the website's Assistant can look up (docs/agent-notes/assistant.md). Every answer is numbers and the shop's own
// words: orders are read without their customer fields and only ever leave here as counts and totals, and a book in an
// order is named from the catalogue, never from the order (a visitor's browser wrote that).
const { shopDate } = require("./shared/preorder");
const { saleActive } = require("./shared/promotions");
const { inventoryReport, readFacts } = require("./assistantInventory");
const { createGoals } = require("./assistantGoals");
const { lasts, reprint, moneyComing } = require("./assistantAhead");
const { inventoryTrouble, websiteTrouble, together, stillLoud } = require("./assistantTrouble");
const { rulesOf, numbersFrom } = require("./assistantRules");
const { websiteOrderNumber } = require("./inventoryLink");
const { queueOf, addressIssues, preorderShipDate, disputeOpen, refundFailed } = require("./shared/orderQueue");
const { withoutDetails } = require("./assistantReply");
const { detailsOf } = require("./assistantBookFields");
const { discountsForAi } = require("./assistantDiscounts");
const { findSettings } = require("./assistantSite");
const { lookAt } = require("./assistantSetup");
const { keptList } = require("./assistantUpkeep");
const { bookshopsForAi, tradeWaiting } = require("./assistantTrade");
const { clearedToShip, openTradeInvoice } = require("./shared/tradeOrder");
const { collectionsOf, inCollection, pageWords, reviewWords, matchOrder } = require("./assistantRecords");

const MAX_BOOKS = 400;
const MAX_ORDERS = 2000;
const MAX_FACTS = 200;
const INVENTORY_PARTS = ["hist", "ledger", "stores"];
const ORDER_FIELDS = ["paymentStatus", "tradeInvoice", "isTest", "status", "fulfillmentStatus", "createdAt", "total", "items", "refundedAmountMinor", "expectedAmountMinor"];
/** What tells where an order stands (shared/orderQueue.js). Read here, never passed on: the AI is told the state only. */
const WORK_FIELDS = [...ORDER_FIELDS, "trade.shop", "customer.name", "customer.address", "addressVerified", "addressError", "fulfillmentSelection", "customerRequest", "disputeStatus", "refund", "paymentMismatch", "giftCardConflict", "archivedAt", "trackingCarrier", "trackingNumber", "labelUrl", "shippedAt"];
const DONE = ["shipped", "out_for_delivery", "delivered", "collected"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const cents = (value) => Math.round(value * 100) / 100;
const dayOr = (value) => (DAY.test(String(value || "")) ? String(value) : "");

/** The part of an order's total that was given back (mirrors refundedAmount in overviewInsights.ts). */
function refunded(order) {
  const total = Number(order.total) || 0, minor = Number(order.refundedAmountMinor) || 0, expected = Number(order.expectedAmountMinor) || 0;
  if (minor <= 0 || total <= 0) return 0;
  return Math.min(total, expected > 0 ? (total * minor) / expected : minor / 100);
}

/** One website book as the Assistant sees it: public facts, status, stock and which inventory book it is. */
function bookFacts(id, book, links, now) {
  const editions = (Array.isArray(book.variants) ? book.variants : []).filter(Boolean);
  const tracked = book.trackInventory === true;
  const link = links?.[id] || {};
  return {
    id, title: text(book.title, 200), ...(book.subtitle || book.authorName ? { by: text(book.subtitle || book.authorName, 120) } : {}),
    status: book.status || "draft",
    ...(editions.length ? {
      editions: editions.slice(0, 40).map((v) => ({
        id: v.id, name: text(v.name ?? v.title, 80), price: v.price ?? null,
        ...(tracked ? { stock: v.stockLevel ?? v.stock ?? 0 } : {}), ...(link[v.id] ? { inventoryId: link[v.id] } : {}),
      })),
    } : { price: book.retailPrice ?? null, ...(tracked ? { stock: book.stockLevel ?? 0 } : {}) }),
    ...(link._ ? { inventoryId: link._ } : {}),
    ...(saleActive(book, now) ? { onSaleFor: book.salePrice } : book.isOnSale ? { saleSetFor: book.salePrice, saleStarts: book.saleStartsAt || "", saleEnds: book.saleEndsAt || "" } : {}),
    ...(book.productType === "giftCard" ? { giftCard: true } : {}),
    ...(Array.isArray(book.categories) && book.categories.length ? { categories: book.categories.slice(0, 5).map((c) => text(c, 60)) } : {}),
  };
}

/** Paid website orders between two Toronto days, as counts and money only. */
function salesFrom(orders, titles, { from = "", to = "" } = {}) {
  const copies = new Map();
  let count = 0, money = 0, waitingToSend = 0, oldest = Infinity;
  for (const order of orders) {
    if (!clearedToShip(order) || order.isTest === true) continue;
    if (!DONE.includes(order.fulfillmentStatus) && !["completed", "cancelled"].includes(order.status)) {
      waitingToSend += 1;
      oldest = Math.min(oldest, Date.parse(order.createdAt || "") || Infinity);
    }
    // A bookshop's open invoice waits to be sent like any order, but is no money yet.
    const at = order.paymentStatus === "paid" ? Date.parse(order.createdAt || "") : NaN;
    if (!Number.isFinite(at)) continue;
    const day = shopDate(new Date(at));
    if ((from && day < from) || (to && day > to)) continue;
    count += 1;
    money = cents(money + (Number(order.total) || 0) - refunded(order));
    for (const item of Array.isArray(order.items) ? order.items : []) {
      if (!item || !titles.has(item.id)) continue;
      copies.set(item.id, (copies.get(item.id) || 0) + (Number(item.quantity) || 1));
    }
  }
  const books = [...copies].map(([id, sold]) => ({ id, title: titles.get(id), sold })).sort((a, b) => b.sold - a.sold);
  return { orders: count, moneyCAD: money, books, waitingToSend, ...(Number.isFinite(oldest) ? { oldestWaiting: shopDate(new Date(oldest)) } : {}) };
}

/** `store` = inventoryLinkStore (or a stand-in). One look-up set per question, so each thing is read once. */
/** `prepared` lists the changes on cards, as the owner sees them (assistantActions.js `list`). */
function createReads({ db, store, now = () => new Date(), prepared = async () => [] }) {
  const once = (fn) => { let kept; return () => (kept = kept || fn()); };
  const linkState = once(async () => { const snap = await db.collection("systemStatus").doc("inventoryLink").get(); return snap.exists ? snap.data() || {} : {}; });
  const rawBooks = once(async () => (await db.collection("books").limit(MAX_BOOKS).get()).docs.map((doc) => [doc.id, doc.data()]));
  const catalog = once(() => store.readCatalog());

  async function books() {
    const [rows, state] = await Promise.all([rawBooks(), linkState()]);
    return rows.filter(([, book]) => book.status !== "archived").map(([id, book]) => bookFacts(id, book, state.links, now()));
  }

  async function bookWords({ id } = {}) {
    const found = (await rawBooks()).find(([key]) => key === String(id || ""));
    if (!found) return { error: "There's no such book on the website." };
    const [, book] = found;
    return { id: found[0], title: text(book.title, 200), description: text(book.description, 6000), searchTitle: text(book.metaTitle, 120), searchDescription: text(book.metaDescription, 320), aboutTheArtist: text(book.artistBio, 4000) };
  }

  /** The details of these books, or of every book: what a shopper reads and what only the owner sees (its cost, its shelf). */
  async function bookDetails({ ids } = {}) {
    const wanted = Array.isArray(ids) && ids.length ? ids.map(String) : null;
    const rows = (await rawBooks()).filter(([id, book]) => (wanted ? wanted.includes(id) : book.status !== "archived"));
    if (!rows.length) return { error: "There's no such book on the website." };
    const refs = rows.map(([id]) => db.collection("books").doc(id).collection("private").doc("admin"));
    const [kept, costs] = await Promise.all([db.getAll(...refs), db.getAll(...rows.map(([id]) => db.collection("inventoryCosts").doc(id)))]);
    return { books: rows.map(([id, book], i) => ({ id, title: text(book.title, 200), ...detailsOf(book, kept[i].exists ? kept[i].data() : {}, costs[i].exists ? costs[i].data().costPrice : null) })), note: "What a book doesn't list isn't filled in." };
  }

  /** The shop's collections and how many books are filed in each. */
  async function collections() {
    const [snap, rows] = await Promise.all([db.collection("settings").doc("website").get(), rawBooks()]);
    const live = rows.map(([, book]) => book).filter((b) => b.status !== "archived");
    return collectionsOf(snap.exists ? snap.data() : {}).map((c) => (c.names.includes("PUBLICATIONS")
      ? { name: c.name, books: live.length, everyBookByItself: true }
      : { name: c.name, books: live.filter((b) => inCollection(b, c)).length, inMenu: c.showInNav !== false }));
  }

  /** Reviews without who wrote them: the ones to answer first, then the newest. */
  async function reviews({ bookId } = {}) {
    const all = db.collection("reviews");
    const [waiting, newest, rows] = await Promise.all([all.where("status", "==", "pending").limit(40).get(), all.orderBy("createdAt", "desc").limit(60).get(), rawBooks()]);
    const titles = new Map(rows.map(([id, book]) => [id, text(book.title, 200)]));
    const byId = new Map([...waiting.docs, ...newest.docs].map((d) => [d.id, d.data()]));
    const list = [...byId].filter(([, r]) => !bookId || r.bookId === bookId).sort(([, a], [, b]) => (b.status === "pending") - (a.status === "pending") || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return list.slice(0, 40).map(([id, r]) => ({
      id, book: titles.get(r.bookId) || "A book no longer in the shop", stars: Number(r.rating) || 0, words: reviewWords(r), date: String(r.createdAt || "").slice(0, 10),
      status: r.status === "approved" ? "on the website" : r.status === "rejected" ? "kept off the website" : "waiting for you", ...(r.featured ? { pinned: true } : {}), ...(r.reply?.body ? { yourReply: text(r.reply.body, 300) } : {}),
    }));
  }

  async function pages() {
    const snap = await db.collection("pages").limit(100).get();
    return snap.docs.map((d) => ({ id: d.id, name: text(d.data().title, 120), status: d.data().status === "published" ? "on the website" : "hidden draft" }));
  }
  async function pageText({ id } = {}) {
    const found = (await db.collection("pages").limit(100).get()).docs.find((d) => d.id === String(id || ""));
    if (!found) return { error: "There's no such page on the website." };
    const page = found.data();
    return { id: found.id, name: text(page.title, 120), status: page.status === "published" ? "on the website" : "hidden draft", words: text(pageWords(page.body), 8000), searchTitle: text(page.seoTitle, 120), searchDescription: text(page.metaDescription, 320) };
  }

  /** Single orders: number, day, money, what was in them and where each one stands. Never who bought them. */
  async function orders({ order: named, waiting: onlyWaiting, bookId, from, to, archived } = {}) {
    const [snap, rows] = await Promise.all([db.collection("orders").orderBy("createdAt", "desc").limit(400).select(...WORK_FIELDS).get(), rawBooks()]);
    const titles = new Map(rows.map(([id, book]) => [id, text(book.title, 200)]));
    const start = dayOr(from), end = dayOr(to);
    let all = snap.docs.map((d) => ({ ...d.data(), id: d.id })).filter((o) => o.isTest !== true && clearedToShip(o));
    if (named) {
      all = matchOrder(all.map((o) => ({ id: o.id, data: o })), text(named, 120)).map(({ data }) => data);
      if (!all.length) return { orders: [], note: `No paid order fits ${text(named, 60)}.` };
    }
    const paid = all.map((o) => {
      const at = Date.parse(o.createdAt || "");
      const items = (Array.isArray(o.items) ? o.items : []).filter((i) => i && titles.has(i.id));
      return { raw: o, ids: items.map((i) => i.id), items, day: Number.isFinite(at) ? shopDate(new Date(at)) : "", state: o.status === "cancelled" ? "cancelled" : DONE.includes(o.fulfillmentStatus) || o.status === "completed" ? "sent" : "waiting to be sent" };
    }).filter((o) => (!onlyWaiting || o.state === "waiting to be sent") && (!bookId || o.ids.includes(bookId)) && (!start || o.day >= start) && (!end || o.day <= end) && (archived === undefined || !!o.raw.archivedAt === archived));
    const list = paid.slice(0, 40);
    const open = list.filter((o) => o.state === "waiting to be sent");
    const ops = open.length ? await db.getAll(...open.map((o) => db.collection("order-operations").doc(o.raw.id))) : [];
    const own = new Map(open.map((o, i) => [o.raw.id, ops[i].exists ? ops[i].data() || {} : {}]));
    return { orders: list.map(({ raw, items, day, state }) => ({ order: websiteOrderNumber(raw.id), day, totalCAD: cents(Number(raw.total) || 0), ...(refunded(raw) ? { refundedCAD: cents(refunded(raw)) } : {}),
      books: items.map((i) => `${Number(i.quantity) || 1} x ${titles.get(i.id)}`), state, ...(own.has(raw.id) ? { next: nextStep({ ...raw, operations: own.get(raw.id) }) } : {}), ...(raw.archivedAt ? { archived: true } : {}), ...(raw.trade?.shop ? { bookshop: text(raw.trade.shop, 120) } : {}), ...(openTradeInvoice(raw) ? { notPaidYet: `on invoice, due ${raw.tradeInvoice.dueAt}` } : {}),
      ...(raw.customerRequest?.status === "open" ? { customerAsks: raw.customerRequest.type === "return" ? "to send it back" : "to cancel it" } : {}), ...(raw.trackingNumber ? { tracking: `${text(raw.trackingCarrier, 80)} ${text(raw.trackingNumber, 100)}`.trim() } : {}) })),
    ...(paid.length > 40 ? { more: paid.length - 40 } : {}), note: "Website orders that are paid, or a bookshop's on invoice, newest first. Who bought them is never shown to you." };
  }
  /** Where an unsent order stands, in the owner's words. */
  function nextStep(order) {
    const at = now().getTime(), queue = queueOf(order, at), ops = order.operations;
    if (ops.hold) return `on hold: ${withoutDetails(text(ops.hold, 300), order.customer?.name)}`;
    if (queue === "Awaiting release") return `waits for a book that comes out ${preorderShipDate(order, at) || "on a day not known yet"}`;
    if (queue !== "Needs attention") return { "Ready to pack": "to pack", "Ready to ship": "packed, ready to send", "Ready for pickup": "ready to be picked up", "Ready for local delivery": "ready to be delivered" }[queue] || queue.toLowerCase();
    if (order.customerRequest?.status === "open") return "the customer is waiting for your answer";
    if (disputeOpen(order)) return "the card payment is disputed";
    if (refundFailed(order)) return "its refund failed at the bank";
    return addressIssues(order).length ? "its address has something missing or wrong" : "its address has to be checked";
  }

  const TO_PRINT = { "to pack": ["Ready to pack"], "to send": ["Ready to ship"], "to pack or send": ["Ready to pack", "Ready to ship", "Ready for pickup", "Ready for local delivery"] };
  /** Orders to print: named ones, or every one that stands somewhere. The page prints them; only how many is told. */
  async function printList({ what, orders: named, which } = {}) {
    const snap = await db.collection("orders").orderBy("createdAt", "desc").limit(400).select(...WORK_FIELDS).get();
    const all = snap.docs.map((d) => ({ ...d.data(), id: d.id })).filter((o) => o.isTest !== true);
    let picked;
    if (Array.isArray(named) && named.length) {
      picked = [];
      for (const said of named.slice(0, 100)) {
        const found = matchOrder(all.map((o) => ({ id: o.id, data: o })), said);
        if (found.length !== 1) return { error: found.length ? `More than one order fits ${text(said, 60)}. Ask which number.` : `There's no order ${text(said, 60)}.` };
        picked.push(found[0].id);
      }
    } else {
      const queues = TO_PRINT[which] || TO_PRINT["to pack or send"];
      const paid = all.filter((o) => clearedToShip(o) && !o.archivedAt && !DONE.includes(o.fulfillmentStatus) && o.status !== "completed" && o.status !== "cancelled");
      const ops = paid.length ? await db.getAll(...paid.map((o) => db.collection("order-operations").doc(o.id))) : [];
      picked = paid.filter((o, i) => queues.includes(queueOf({ ...o, operations: ops[i].exists ? ops[i].data() || {} : {} }, now().getTime()))).map((o) => o.id);
      if (!picked.length) return { error: paid.length ? "No order is ready for that yet: the ones waiting still need their address checked, or are on hold." : "No order is waiting to be sent." };
    }
    const ids = [...new Set(picked)], pick = what === "pick_list";
    return { print: { what: pick ? "pick" : "slips", ids }, onScreen: pick ? `a button to print the pick list for ${ids.length} ${ids.length === 1 ? "order" : "orders"}` : `a button to print ${ids.length} packing ${ids.length === 1 ? "slip" : "slips"}` };
  }

  async function websiteSales({ from, to } = {}) {
    const range = { from: dayOr(from), to: dayOr(to) };
    const [snap, rows] = await Promise.all([db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select(...ORDER_FIELDS).get(), rawBooks()]);
    const titles = new Map(rows.map(([id, book]) => [id, text(book.title, 200)]));
    return {
      ...range, ...salesFrom(snap.docs.map((doc) => doc.data()), titles, range),
      note: `Website orders only, paid, test orders left out, refunds taken off.${snap.docs.length === MAX_ORDERS ? ` Counted from the latest ${MAX_ORDERS} orders only.` : ""}`,
    };
  }

  const codes = () => discountsForAi({ db });
  const get = (ref) => ref.get();
  const findSetting = (input) => findSettings({ db, get }, input);
  const lookAtPart = (input) => lookAt({ db, get, now: now() }, input);

  async function inventory({ from, to, inventoryIds } = {}) {
    let all;
    try { all = await catalog(); } catch { return { error: "The inventory app couldn't be reached just now." }; }
    const wanted = Array.isArray(inventoryIds) && inventoryIds.length ? all.filter((book) => inventoryIds.includes(book.id)) : all;
    const some = wanted.slice(0, 60);
    const records = {};
    for (let i = 0; i < some.length; i += 10) {
      await Promise.all(some.slice(i, i + 10).map(async (book) => {
        try { records[book.id] = await store.readBookRecords(book.id, INVENTORY_PARTS); } catch { records[book.id] = null; }
      }));
    }
    const range = { from: dayOr(from), to: dayOr(to) };
    return { ...range, ...inventoryReport(some, records, range), ...(wanted.length > some.length ? { more: wanted.length - some.length } : {}) };
  }

  const own = once(async () => { const snap = await db.collection("adminSecrets").doc("assistant").get(); return snap.exists ? snap.data() || {} : {}; });
  const facts = once(async () => readFacts(store, (await catalog()).slice(0, MAX_FACTS)));
  /** The inventory app's books for a look-up, or the plain words for why not. `ids` may be website book ids too. */
  async function factsFor(ids) {
    let all;
    try { all = await facts(); } catch { return { error: "The inventory app couldn't be reached just now." }; }
    if (!Array.isArray(ids) || !ids.length) return all;
    const { links = {} } = await linkState();
    const wanted = new Set(ids.flatMap((id) => [id, ...Object.values(links[id] || {})]));
    const books = all.books.filter((b) => wanted.has(b.id));
    return books.length ? { ...all, books } : { error: "The inventory app has no such book, or it couldn't be read." };
  }
  const unreadNote = (unread) => (unread.length ? { couldNotRead: unread.slice(0, 10) } : {});

  /** The jobs kept open, with what is left of each (assistantGoals.js). */
  const openJobs = () => createGoals({ db, now }).list();
  const kept = (input) => keptList({ db, get: (ref) => ref.get(), now: now() }, input);
  async function stockAhead({ inventoryIds } = {}) {
    const found = await factsFor(inventoryIds);
    if (found.error) return found;
    const rows = found.books.map((b) => lasts(b, shopDate(now()))).sort((a, b) => (a.runsOut || "9999").localeCompare(b.runsOut || "9999"));
    return { books: rows.slice(0, 80), ...unreadNote(found.unread), note: "Counted from sales everywhere. The pace is the faster of the last 90 days and the last year." };
  }
  async function reprintSums({ inventoryId, copies, cost } = {}) {
    const n = Number(copies);
    if (!Number.isInteger(n) || n < 1 || n > 100000) return { error: "How many copies would be printed? Ask the owner." };
    const found = await factsFor([String(inventoryId || "")]);
    return found.error ? found : reprint(found.books[0], { copies: n, cost: Number(cost) > 0 ? Number(cost) : null, today: shopDate(now()) });
  }
  async function moneyDue() {
    const found = await factsFor();
    return found.error ? found : { ...moneyComing(found.books, { today: shopDate(now()), remind: numbersFrom(rulesOf(await own())).remind }), ...unreadNote(found.unread), note: "Only what shops owe for copies they sold. Never add different currencies together." };
  }
  /** Everything that looks wrong in either app, but for what the owner asked not to hear about (assistantTrouble.js). */
  async function oddThings() {
    const [rows, state, codeSnap, found] = await Promise.all([rawBooks(), linkState(), db.collection("discounts").limit(200).get(), factsFor()]);
    const all = together(found.error ? [] : inventoryTrouble(found.books, shopDate(now())), websiteTrouble({ books: rows, codes: codeSnap.docs.map((d) => d.data()), appBooks: found.books || [], links: state.links || {}, now: now() }));
    return { found: stillLoud(all, await own()).slice(0, 40).map(({ title, sub }) => ({ what: title, why: sub })), ...(found.error ? { inventoryApp: found.error } : unreadNote(found.unread)) };
  }

  /** What waits for the owner in either app, as each app already lists it (no AI, no new alerts). */
  const bookshops = () => bookshopsForAi({ db, now: now() });
  async function waiting() {
    const waitingReviews = db.collection("reviews").where("status", "==", "pending").limit(100).get().then((snap) => snap.docs.length);
    const [state, sales, reviewsToRead, trade, cards] = await Promise.all([linkState(), websiteSales(), waitingReviews, tradeWaiting({ db, now: now() }), prepared()]);
    const needYes = cards.filter((c) => c.status === "proposed" || c.status === "unsure");
    const app = state.app || {};
    return {
      waitingForTheOwnersYes: { count: needYes.length, shownUnder: "Needs your yes, beside the chat", changes: needYes.slice(0, 20).map((c) => ({ change: text(c.summary, 200), ...(c.askedBy === "inventory" ? { askedFrom: "the inventory app" } : {}) })) },
      website: { ordersToSend: sales.waitingToSend, ...(sales.oldestWaiting ? { oldestOrderToSend: sales.oldestWaiting } : {}), reviewsToRead, bookshopsAsking: trade.asking, bookshopInvoicesLate: trade.late.map(({ shop, total, due }) => ({ shop, totalCAD: total, due })), ordersNotInInventoryYet: Number(state.pendingImport?.count) || 0, connectionProblem: state.connection?.ok === false },
      inventoryApp: { checkedAt: app.todo?.at || null, items: (app.todo?.items || []).map((item) => ({ title: text(item.title, 200), count: item.count })) },
    };
  }

  return { books, bookWords, bookDetails, collections, reviews, pages, pageText, orders, printList, websiteSales, codes, findSetting, lookAtPart, inventory, waiting, openJobs, kept, stockAhead, reprintSums, moneyDue, oddThings, bookshops, linkState, rawBooks };
}

module.exports = { createReads, salesFrom, bookFacts };
