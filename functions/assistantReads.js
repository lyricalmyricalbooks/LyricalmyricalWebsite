// What the website's Assistant can look up (docs/agent-notes/assistant.md). Every answer is numbers and the shop's own
// words: orders are read without their customer fields and only ever leave here as counts and totals, and a book in an
// order is named from the catalogue, never from the order (a visitor's browser wrote that).
const { shopDate } = require("./shared/preorder");
const { saleActive } = require("./shared/promotions");
const { inventoryReport } = require("./assistantInventory");

const MAX_BOOKS = 400;
const MAX_ORDERS = 2000;
const INVENTORY_PARTS = ["hist", "ledger", "stores"];
const ORDER_FIELDS = ["paymentStatus", "isTest", "status", "fulfillmentStatus", "createdAt", "total", "items", "refundedAmountMinor", "expectedAmountMinor"];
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
    if (order.paymentStatus !== "paid" || order.isTest === true) continue;
    if (!DONE.includes(order.fulfillmentStatus) && !["completed", "cancelled"].includes(order.status)) {
      waitingToSend += 1;
      oldest = Math.min(oldest, Date.parse(order.createdAt || "") || Infinity);
    }
    const at = Date.parse(order.createdAt || "");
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
function createReads({ db, store, now = () => new Date() }) {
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
    return { id: found[0], title: text(book.title, 200), description: text(book.description, 6000), searchTitle: text(book.metaTitle, 120), searchDescription: text(book.metaDescription, 320) };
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

  async function codes() {
    const snap = await db.collection("discounts").limit(200).get();
    return snap.docs.map((doc) => doc.data()).filter((d) => d.code).map((d) => ({
      code: text(d.code, 40), type: d.type || "percentage", value: d.value ?? 0, on: (d.isActive ?? d.active) !== false,
      starts: d.startDate || "", ends: d.expiryDate || "", used: Number(d.usageCount) || 0, limit: d.usageLimit ?? null,
    }));
  }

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

  /** What waits for the owner in either app, as each app already lists it (no AI, no new alerts). */
  async function waiting() {
    const waitingReviews = db.collection("reviews").where("status", "==", "pending").limit(100).get().then((snap) => snap.docs.length);
    const [state, sales, reviewsToRead] = await Promise.all([linkState(), websiteSales(), waitingReviews]);
    const app = state.app || {};
    return {
      website: { ordersToSend: sales.waitingToSend, ...(sales.oldestWaiting ? { oldestOrderToSend: sales.oldestWaiting } : {}), reviewsToRead, ordersNotInInventoryYet: Number(state.pendingImport?.count) || 0, connectionProblem: state.connection?.ok === false },
      inventoryApp: { checkedAt: app.todo?.at || null, items: (app.todo?.items || []).map((item) => ({ title: text(item.title, 200), count: item.count })) },
    };
  }

  return { books, bookWords, websiteSales, codes, inventory, waiting, linkState, rawBooks };
}

module.exports = { createReads, salesFrom, bookFacts };
