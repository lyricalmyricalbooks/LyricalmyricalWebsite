// Early buying (Promote › Launches): the readers the owner chose can buy a Coming soon book before everyone else.
//
//   launches/{bookId}.plan                { on, who, first, picked, keep, max, round, open, openedAt, expected }: the owner's
//                                         choice. Private until the owner presses "Open early buying".
//   books/{bookId}.early                  { round, keep, max }: written only while early buying is open, so the book page
//                                         knows to ask. Early buying is open while the book is Coming soon and has this.
//   launchGuests/{bookId}__{hash email}   { bookId, round, email, name, mail, orders: { orderId: copies }, open: { orderId: until } }: one
//                                         reader let in (`open`: checkouts that may still be paid), written when it opens, so who gets in is settled at that moment.
//   the pass                              "{hash}.{signature}": in the reader's own link, or given to them when they sign in
//                                         with that address. It is kept on the bag's line (`earlyPass`), and every pricing
//                                         reads the guest again (checkLine), so nothing the browser says is believed.
// The hold taken before payment (stockHolds.js) counts what the reader already bought and leaves the kept copies alone.
"use strict";
const crypto = require("node:crypto");
const { bundleComponents, isGiftCardProduct } = require("./shared/promotions");

const GUESTS = "launchGuests";
const PLANS = "launches";
const WHO = ["best", "list", "first", "picked"];
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/;
const PASS = /^([a-f0-9]{64})\.([a-f0-9]{40})$/;
const MAX_GUESTS = 5000;
const MAX_PICKED = 200;

const lower = v => String(v || "").trim().toLowerCase();
const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
const guestId = (bookId, hash) => `${bookId}__${hash}`;
const sign = (key, bookId, round, hash) => crypto.createHmac("sha256", String(key)).update(`early:${bookId}:${round}:${hash}`).digest("hex").slice(0, 40);
const passFor = (key, bookId, round, hash) => `${hash}.${sign(key, bookId, round, hash)}`;

/** { round, keep, max } while this book can be bought early, else null. Pure. */
function earlyOf(book) {
  const early = book?.comingSoon === true ? book.early : null;
  if (!early || typeof early.round !== "string" || !early.round) return null;
  if (book.isTest === true || (book.status && book.status !== "published")) return null;
  return { round: early.round, keep: whole(early.keep, 1e6), max: whole(early.max, 99) };
}

/** The hash of the address this pass was made for, or "" when it isn't one of ours for this launch. Pure. */
function passHolder(pass, { key, bookId, round }) {
  const [, hash, given] = PASS.exec(String(pass || "")) || [];
  if (!hash || !key) return "";
  return crypto.timingSafeEqual(Buffer.from(sign(key, bookId, round, hash)), Buffer.from(given)) ? hash : "";
}

/** The guest a pass or a signed-in address belongs to, while early buying is open: { id, hash, guest } or null. */
async function findGuest(db, { key, bookId, book, pass, hash: signedIn = "" }) {
  const early = earlyOf(book);
  if (!early || !ID.test(bookId)) return null;
  const hash = passHolder(pass, { key, bookId, round: early.round }) || signedIn;
  if (!hash) return null;
  const snap = await db.collection(GUESTS).doc(guestId(bookId, hash)).get();
  const guest = snap.exists ? snap.data() : null;
  return guest && guest.round === early.round ? { id: snap.id, hash, guest } : null;
}

/**
 * May this line buy a book that isn't on sale yet? { guest } when it may, { message, code } when the pass is real but
 * can't be used like this, or null (no early buying here: the book is simply not for sale).
 */
async function checkLine(db, { key, bookId, book, pass, email, copies, optOutId }) {
  if (!pass || !earlyOf(book) || cantBeEarly(book)) return null;
  const found = await findGuest(db, { key: await key(), bookId, book, pass });
  if (!found) return null;
  const title = book.title || "this book";
  if (optOutId(email) !== found.hash) return { code: "early_email", message: `Buying "${title}" early belongs to the address we wrote to. Use that email address at checkout.` };
  const { max } = earlyOf(book);
  if (max && copies > max) return { code: "early_limit", message: `You can buy up to ${max} of "${title}" before everyone else. Please lower the number in your bag.` };
  return { guest: found.id };
}

/** An order that really bought: paid, or placed to be paid by hand. A refunded, cancelled or abandoned one frees its copies. Pure. */
function orderCounts(order) {
  if (!order || order.isTest === true) return false;
  return !["cancelled", "refunded"].includes(String(order.status || "")) && ["paid", "pending"].includes(String(order.paymentStatus || ""));
}

/** What a guest's record keeps: every order that counts, and the latest few that may still be paid. Pure. */
function keptOrders(orders, counted, latest = 10) {
  const ids = Object.keys(orders || {});
  const open = ids.filter(id => !counted.has(id)).slice(-latest);
  return Object.fromEntries(ids.filter(id => counted.has(id) || open.includes(id)).map(id => [id, orders[id]]));
}

// ---------------------------------------------------------------- the owner's side

/** Why this book can't be sold early at all, or "". Pure. */
function cantBeEarly(book) {
  if (bundleComponents(book).length) return "Early buying doesn't work for box sets.";
  if (isGiftCardProduct(book)) return "Early buying doesn't work for gift cards.";
  return "";
}

/** The plan as the page may save it, or a plain sentence saying what's missing. Pure. */
function cleanPlan(body, book) {
  if (book?.comingSoon !== true) return "This book is on sale already, so there is no early buying to set.";
  const no = cantBeEarly(book);
  if (no) return no;
  const who = WHO.includes(body.who) ? body.who : "best";
  const first = whole(body.first, MAX_GUESTS);
  if (who === "first" && !first) return "Choose how many readers can buy first.";
  const picked = [...new Set((Array.isArray(body.picked) ? body.picked : []).map(lower).filter(e => EMAIL.test(e) && e.length <= 254))];
  if (picked.length > MAX_PICKED) return `You can pick up to ${MAX_PICKED} readers.`;
  return { who, first: who === "first" ? first : 0, picked: who === "picked" ? picked : [], keep: whole(body.keep, 1e6), max: whole(body.max, 99) };
}

/** Copies in stock over every edition (a shared pile counts once), or null when the shop doesn't count them. Pure. */
function copiesOf(book, pools = {}, bookId = "") {
  if (!book || book.trackInventory !== true || book.allowBackorder === true) return null;
  const editions = Array.isArray(book.variants) ? book.variants : [];
  if (!editions.length) return Math.max(0, Number(book.stockLevel) || 0);
  const piles = new Set();
  return editions.reduce((n, v) => {
    const pile = pools?.[bookId]?.[v.id];
    if (pile && piles.has(pile)) return n;
    if (pile) piles.add(pile);
    return n + Math.max(0, Number(v.stock ?? v.stockLevel) || 0);
  }, 0);
}

/** A sensible start for "Keep … for everyone else": about two thirds, in fives. Pure. */
const usualKeep = copies => (copies ? Math.floor((copies * 2) / 3 / 5) * 5 : 0);

/** The addresses that already bought early, so "Out now" doesn't tell them what they have. */
async function earlyBuyers(db, bookId, round) {
  if (!round) return new Set();
  const snap = await db.collection(GUESTS).where("bookId", "==", bookId).limit(MAX_GUESTS).get();
  const guests = snap.docs.map(d => d.data()).filter(g => g.round === round && Object.keys(g.orders || {}).length);
  const ids = [...new Set(guests.flatMap(g => Object.keys(g.orders)))];
  const bought = new Set();
  for (let i = 0; i < ids.length; i += 300) {
    for (const o of await db.getAll(...ids.slice(i, i + 300).map(id => db.collection("orders").doc(id)))) if (o.exists && orderCounts(o.data())) bought.add(o.id);
  }
  return new Set(guests.filter(g => Object.keys(g.orders).some(id => bought.has(id))).map(g => lower(g.email)));
}

/** "m…@example.com": enough to recognise your own address, nothing for anyone the link was passed to. Pure. */
const hintOf = email => { const [name, host] = lower(email).split("@"); return host ? `${name[0]}…@${host}` : ""; };

/**
 * The book page asks: may this visitor buy early? With the link's pass, or a signed-in address.
 * { early: false } or { early: true, pass, name, email (a hint), max, bought }.
 * deps: { db, key(), identityOf(req), allowed(req), optOutId }
 */
function earlyAction({ db, key, identityOf, allowed, optOutId }) {
  return async function handleLaunchEarly(req, res) {
    if (!(await allowed(req))) return res.status(429).json({ error: "too_many" });
    try {
      const bookId = typeof req.body?.bookId === "string" ? req.body.bookId : "";
      const snap = ID.test(bookId) ? await db.collection("books").doc(bookId).get() : null;
      const book = snap?.exists ? snap.data() : null;
      const early = earlyOf(book);
      if (!early) return res.status(200).json({ early: false });
      const signing = await key();
      let found = typeof req.body.pass === "string" ? await findGuest(db, { key: signing, bookId, book, pass: req.body.pass }) : null;
      if (!found) {
        const who = await identityOf(req);
        if (who?.email && who.email_verified === true) found = await findGuest(db, { key: signing, bookId, book, hash: optOutId(who.email) });
      }
      if (!found) return res.status(200).json({ early: false });
      const orders = Object.entries(found.guest.orders || {});
      const docs = orders.length ? await db.getAll(...orders.map(([id]) => db.collection("orders").doc(id))) : [];
      const bought = docs.reduce((n, d) => n + (d.exists && orderCounts(d.data()) ? Number(found.guest.orders[d.id]) || 0 : 0), 0);
      return res.status(200).json({
        early: true, pass: passFor(signing, bookId, early.round, found.hash), name: String(found.guest.name || "").trim().split(/\s+/)[0] || "",
        email: hintOf(found.guest.email), max: early.max, bought,
      });
    } catch (err) {
      console.error("launchEarly failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  };
}

module.exports = {
  EMAIL, GUESTS, ID, MAX_GUESTS, PLANS, cantBeEarly, checkLine, cleanPlan, copiesOf, earlyAction, earlyBuyers, earlyOf, findGuest, guestId,
  hintOf, keptOrders, lower, orderCounts, passFor, passHolder, usualKeep,
};
