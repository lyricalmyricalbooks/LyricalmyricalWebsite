// The Assistant's whole days of work (approved 23 December 2026, step 8): "get today's orders out" and "launch this book
// on March 1". Two of the bigger jobs (assistantJobs.js), in the same shape: every fact here is worked out by code.
//
//   send    what to take from the shelves, one yes for "packed, and the addresses are right", then one named button for each
//           packed order (postage, sent, ready to pick up). Nothing in it is ever pressed together.
//   launch  what the book still misses, its date, and a job that stays open with a day for each step up to the launch.
//
// An order is named by its number only: who bought it and where it goes stands on the parts' cards, never in a row.
"use strict";
const { shopDate } = require("./shared/preorder");
const { addressMissing } = require("./shared/addressRules");
const { queueOf, fulfillmentMethod, addressIssues, physicalItems, preorderShipDate, disputeOpen, refundFailed } = require("./shared/orderQueue");
const { clearedToShip } = require("./shared/tradeOrder");
const { websiteOrderNumber } = require("./inventoryLink");

const MAX_ORDERS = 2000;
const AT_ONCE = 40; // the oldest orders looked at in one go
const MAX_ASKS = 8; // drafts to customers in one plan
const GONE = ["shipped", "out_for_delivery", "delivered", "collected"];
const BOXES = { street: "the street address", city: "the city", country: "the country", state: "the province or state", zip: "the postal code" };
const LOCAL_NEXT = { pickup: "ready_for_pickup", local_delivery: "ready_for_delivery" };

const fold = (value) => String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const shift = (day, by) => new Date(Date.parse(`${day}T12:00:00Z`) + by * 86400000).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);

/** Why an order can't be sent today, in the owner's words; "" when it can. `ask` = the boxes its address misses. */
function stuck(o, now) {
  if (o.customerRequest?.status === "open") return { why: `The buyer asked to ${o.customerRequest.type === "return" ? "send it back" : "cancel it"}. Answer that first` };
  if (disputeOpen(o)) return { why: "Its payment is disputed. Keep the books until that is settled" };
  if (refundFailed(o)) return { why: "Its refund didn't go through at the bank. Settle that first" };
  if (queueOf(o, now) === "Awaiting release") return { why: `Waits for a book that comes out ${preorderShipDate(o, now) || "on a day not known yet"}` };
  if (o.operations.hold) return { why: "You put it on hold" };
  if (o.operations.labelPurchasePending) return { why: "A label was being bought and nobody heard how that ended. Look in Shippo" };
  if (fulfillmentMethod(o) === "pickup" || !addressIssues(o).length) return null;
  const boxes = addressMissing(o.customer?.address).map((box) => BOXES[box]);
  return { why: boxes.length ? "Its address isn't complete" : "Its address doesn't look right. Open the order to correct it", ask: boxes };
}

/** `kit` = assistantJobs.js's own helpers. */
function dayJobs({ db, now, refuse, text, plural, copiesOf, listOf, letter, longDay, isDay, shopBooks, linkState }) {
  const today = () => shopDate(now());

  async function send() {
    const list = await db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("paymentStatus", "tradeInvoice", "isTest", "status", "fulfillmentStatus", "createdAt", "items").get();
    const open = list.docs.map((d) => ({ id: d.id, ...d.data() }))
      .filter((o) => clearedToShip(o) && o.isTest !== true && !GONE.includes(o.fulfillmentStatus) && !["completed", "cancelled"].includes(o.status) && physicalItems(o).length)
      .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
    const orders = (await Promise.all(open.slice(0, AT_ONCE).map(async ({ id }) => {
      const [order, ops] = await Promise.all([db.collection("orders").doc(id).get(), db.collection("order-operations").doc(id).get()]);
      return order.exists ? { ...order.data(), id, operations: ops.exists ? ops.data() || {} : {} } : null;
    }))).filter(Boolean);

    const pack = [], presses = [], waits = [], texts = [];
    let toFetch = 0;
    const at = now().getTime();
    for (const o of orders) {
      const number = websiteOrderNumber(o.id), queue = queueOf(o, at), problem = o.fulfillmentStatus === "ready_for_pickup" ? null : stuck(o, at);
      if (problem) {
        waits.push({ id: o.id, title: number, sub: problem.why });
        if (problem.ask?.length && texts.length < MAX_ASKS) texts.push({ title: `Ask about the address on ${number}`, text: letter(`Thank you for your order ${number}. Before we can send it we need ${listOf(problem.ask)}. Could you reply with your full address?`, "Thank you,") });
      } else if (queue === "Ready to pack" || queue === "Needs attention") pack.push(o); // only its address and packing are left to tick
      else if (o.fulfillmentStatus === "ready_for_pickup") toFetch += 1; // the buyer's move
      else {
        const labelled = o.trackingNumber && (o.trackingCarrier || o.labelCarrier);
        presses.push({ action: "order.step", orderId: o.id, do: o.fulfillmentStatus === "ready_for_delivery" ? "out_for_delivery" : LOCAL_NEXT[fulfillmentMethod(o)] || (labelled ? "sent" : "buy_postage") });
      }
    }

    // One list for the shelves: the same book over all its orders stands on it once.
    const shelves = new Map();
    for (const o of pack) for (const item of physicalItems(o)) {
      const title = [text(item.title || item.name || item.id, 160), text(item.variantName, 60)].filter(Boolean).join(", "), key = `${item.id || item.bookId || title}|${item.variantId || item.variantName || ""}`;
      const row = shelves.get(key) || { title, copies: 0, orders: [] };
      row.copies += Math.max(0, Number(item.quantity) || 0);
      if (!row.orders.includes(o.id)) row.orders.push(o.id);
      shelves.set(key, row);
    }
    const fetch = [...shelves.entries()].sort(([, a], [, b]) => a.title.localeCompare(b.title)).map(([key, r]) => ({ id: `take-${key}`.slice(0, 200), title: r.title, sub: `Take ${copiesOf(r.copies)}, for ${r.orders.length > 4 ? plural(r.orders.length, "order") : listOf(r.orders.map(websiteOrderNumber))}` }));

    const said = [
      pack.length ? `${plural(pack.length, "order")} to pack` : "", presses.length ? `${plural(presses.length, "order")} packed and ready for the next step` : "",
      waits.length ? `${plural(waits.length, "order")} that can't go yet` : "", toFetch ? `${plural(toFetch, "order")} waiting to be picked up` : "",
    ].filter(Boolean);
    const ids = pack.map((o) => o.id), more = open.length - Math.min(open.length, AT_ONCE);
    return {
      title: "Today's orders",
      basis: (said.length ? `${listOf(said)}, the oldest first.` : "Every paid order has been sent.")
        + (pack.length ? " Take the books, pack them, and check each address. Then say yes, and the next step for each comes up." : "")
        + (more ? ` ${plural(more, "more order")} after these.` : ""),
      rows: [...fetch, ...waits],
      requests: [...(ids.length ? [{ action: "order.work", do: "checked_and_packed", orderIds: ids }] : []), ...presses],
      texts, ...(ids.length ? { prints: [{ what: "pick", ids }, { what: "slips", ids }] } : {}),
      links: waits.length ? [{ label: "Open Orders", tab: "orders" }] : [],
      ...(pack.length ? { next: { label: "Next step for each", after: true, job: { job: "send" } } } : presses.length ? { next: { label: "See what is left", job: { job: "send" } } } : {}),
    };
  }

  /** The website book the owner means: its id, its inventory book, its whole title, or the one title that holds the words. */
  async function bookCalled(said) {
    const [books, state] = await Promise.all([shopBooks(), linkState()]), name = fold(said);
    const real = books.filter(([, b]) => b.productType !== "giftCard");
    const linked = Object.entries(state.links || {}).filter(([, l]) => Object.values(l || {}).includes(said)).map(([id]) => id);
    for (const fits of [([id]) => id === said || linked.includes(id), ([, b]) => fold(b.title) === name, ([, b]) => fold(b.title).includes(name)]) {
      const found = real.filter(fits);
      if (found.length === 1) return { id: found[0][0], book: found[0][1], linked: Object.values(state.links?.[found[0][0]] || {}).length > 0 };
      if (found.length > 1) refuse(`More than one book fits: ${listOf(found.slice(0, 5).map(([, b]) => text(b.title, 120)))}. Say which.`);
    }
    return refuse(`${text(said, 80)} isn't on the website yet, not even as a hidden page. Ask me to set up the new book first.`);
  }

  async function launch(input) {
    if (!input.book) refuse("Say which book you are launching.");
    if (!input.day) refuse("Say which day it comes out.");
    if (!isDay(input.day)) refuse("Give the launch day as a real date.");
    const { id, book, linked } = await bookCalled(input.book), day = today(), title = text(book.title, 200);
    if (input.day < day) refuse("That day is already over. Give the day from today on.");
    const shown = book.status === "published", soon = shown && book.comingSoon === true, early = shown && book.preorder === true;
    if (shown && !soon && !early) refuse(`${title} is already on sale on the website.`);
    const editions = (Array.isArray(book.variants) ? book.variants : []).filter(Boolean);
    const words = String(book.description || "").replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
    const lacks = [
      !(book.photos || []).length && ["photo", "A photo", "Shoppers decide by the cover"],
      words < 30 && ["words", "A description", words ? "It says only a line or two" : "Its page is empty"],
      !(editions.length ? editions.every((v) => Number(v.price) > 0) : Number(book.retailPrice) > 0) && ["price", "A price", "It can't be put on sale without one"],
      !book.weight && !editions.some((v) => v.weight) && ["weight", "Its weight", "The postage is worked out from it"],
      !book.isbn && !editions.some((v) => v.isbn) && ["isbn", "An ISBN", "Shops order by it. Leave it if the book has none"],
      book.trackInventory === true && !(editions.length ? editions.some((v) => Number(v.stockLevel ?? v.stock) > 0) : Number(book.stockLevel) > 0) && !early && ["copies", "Copies to sell", linked ? "The inventory app counts none yet" : "None are counted yet"],
    ].filter(Boolean);
    const lack = (key) => lacks.some(([k]) => k === key);
    const before = (n) => { const at = shift(input.day, -n); return at < day ? day : at; };
    const go = soon ? { do: "release", words: `Put ${title} on sale` } : shown ? null : { do: "publish", words: `Publish ${title}` };
    const steps = [
      lack("photo") && { title: "Add its photos", by: before(14), do: { tab: "catalog" } },
      lack("words") && { title: "Write its page", by: before(12), do: { ask: `Write the description and the words for Google for ${title}` } },
      ["price", "weight", "isbn", "copies"].some(lack) && { title: "Fill in what its page still misses", by: before(10), do: { tab: "catalog" } },
      { title: "Tell the shops that sell your books", by: before(7), do: { ask: `Write a short note to the shops that sell our books: ${title} comes out on ${longDay(input.day)}` } },
      { title: "Get the newsletter ready", by: before(3), do: { app: true } },
      go && { title: go.words, by: input.day, do: { ask: go.words } },
      { title: "Show it on the home page", by: input.day, do: { ask: `Make ${title} a featured book` } },
    ].filter(Boolean);
    const left = daysBetween(day, input.day);
    return {
      title: `Launch of ${title}, ${longDay(input.day)}`, about: title,
      basis: `${left ? `${plural(left, "day")} to go.` : "That is today."} ${lacks.length ? `Its page still misses ${lacks.length === 1 ? "this" : `these ${lacks.length} things`}.` : "Its page has everything it needs."} Say yes to keep the launch open: I'll name each step in the morning note when it is due.`,
      rows: lacks.map(([key, name, why]) => ({ id: key, title: name, sub: why })),
      requests: [
        { action: "goal.open", kind: "launch", key: `launch|${id}`, title: `Launch of ${title}`, from: input.day, to: input.day, steps },
        ...(book.publishDate === input.day ? [] : [{ action: "product.update", items: [{ productId: id, set: { publicationDate: input.day } }] }]),
        ...(linked ? [] : [{ action: "inventory.request", what: "book", note: `Add the new book ${title}. It comes out on ${longDay(input.day)}.` }]),
        ...(!left && go ? [{ action: "shop.publish", what: "book", do: go.do, id }] : []),
      ],
      texts: [], links: lacks.length ? [{ label: "Open Books", tab: "catalog" }] : [],
    };
  }

  return { send, launch };
}

module.exports = { dayJobs };
