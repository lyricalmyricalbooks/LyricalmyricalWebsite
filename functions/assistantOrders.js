// The Assistant and the shop's orders: what Orders does to an order that can be put back. Each step is held to the same
// rules as its button there (src/shared/orderQueue.ts), when it is shown and again when it happens. Sending, cancelling,
// refunding, answering a return and anything that writes to the customer are not here: they can't be undone.
//
//   order.work     { orders: [number or name] or orderIds, do, reason?, before? }   see DO
//   order.address  { order, street?, unit?, city?, postalCode?, province?, country? }   only what is wrong
//   order.tracking { order, carrier?, number?, link? }                  a parcel already on its way
//   customer.note  { customer: order number, name or email, note?, addTags?, removeTags? }   Customers › private note
//
// Who bought something, and where they live, is shown to the owner on the card and never to the AI: such a line is
// `secret` (assistantAsk.js leaves its words out).
"use strict";
const crypto = require("crypto");
const { websiteOrderNumber } = require("./inventoryLink");
const { queueOf, addressIssues, addressKey, packingKey, fulfillmentMethod, preorderShipDate } = require("./shared/orderQueue");
const { shopDate } = require("./shared/preorder");
const { clearedToShip, openTradeInvoice } = require("./shared/tradeOrder");
const { matchOrder } = require("./assistantRecords");

const DO = ["hold", "release", "confirm_address", "packed", "not_packed", "ready_early", "archive", "unarchive"];
const NOT_SENT = ["Needs attention", "Ready to pack", "Ready to ship", "Ready for pickup", "Ready for local delivery", "Awaiting release"];
const MAX_ORDERS = 500;
const MAX_AT_ONCE = 50;
const ADDRESS = { street: ["street", "Street"], unit: ["unit", "Unit"], city: ["city", "City"], postalCode: ["zip", "Postal code"], province: ["state", "Province or state"], country: ["country", "Country"] };

const noteId = (email) => crypto.createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex");
const placeOf = (order) => { const a = order.customer?.address || {}; return [a.street, a.unit, a.city, a.state, a.zip, a.country].map((v) => String(v || "").trim()).filter(Boolean).join(", "); };
const tidyTags = (tags) => {
  const out = [];
  for (const raw of Array.isArray(tags) ? tags : []) { const t = String(raw || "").replace(/,/g, " ").trim().slice(0, 40); if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t); }
  return out;
};
/** Https only: the link is put in the customer's emails and on their order page. */
function cleanLink(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : ""; } catch { return ""; }
}

/**
 * Each step: `can(order, now)` = why not, or ""; `shown` = what the card says; `set` = what is written, on the order itself
 * and on its private record (null = the field goes); `label` = the card's row. `order.operations` is that private record.
 * `now` (ms) is always passed in, never read from the clock: whether a pre-order still waits depends on it.
 */
const STEPS = {
  hold: {
    label: "On hold", say: (n) => `Hold ${n}`, done: "Held by the owner through the Assistant",
    can: (o, now) => (!["Needs attention", "Ready to pack", "Ready to ship"].includes(queueOf(o, now)) ? "Only an order that hasn't been sent can be held." : ""),
    shown: (o, { reason }) => ({ from: o.operations.hold || "No", to: reason }), set: (o, { reason }) => ({ ops: { hold: reason } }),
  },
  release: {
    label: "On hold", say: (n) => `Take ${n} off hold`, done: "Hold released through the Assistant",
    can: (o) => (o.operations.hold ? "" : "It isn't on hold."),
    shown: (o) => ({ from: o.operations.hold, to: "No" }), set: () => ({ ops: { hold: "" } }),
  },
  confirm_address: {
    label: "Address checked", say: (n) => `Mark the address of ${n} as checked`, done: "Address confirmed through the Assistant", secret: true,
    can: (o, now) => {
      if (fulfillmentMethod(o) === "pickup") return "It is picked up, so there is no address to check.";
      if (!NOT_SENT.includes(queueOf(o, now))) return "It has already been sent.";
      if (addressIssues(o).length) return addressIssues(o).join(" ");
      return o.operations.addressReviewed === addressKey(o) ? "Its address was already checked." : "";
    },
    shown: (o) => ({ from: "", to: placeOf(o) }), set: (o) => ({ ops: { addressReviewed: addressKey(o) } }), holdsTo: addressKey,
  },
  packed: {
    label: "Packed", say: (n) => `Mark ${n} as packed`, done: "Packed, noted through the Assistant",
    can: (o, now) => {
      const queue = queueOf(o, now);
      if (queue === "Ready to pack") return "";
      if (o.operations.packed === packingKey(o)) return "It is already packed.";
      if (queue === "Needs attention") return o.operations.hold ? "It is on hold. Take it off hold first." : "Its address has to be checked first, or something else about it needs you.";
      return queue === "Awaiting release" ? "It waits for a book that isn't out yet." : "It isn't waiting to be packed.";
    },
    shown: () => ({ from: "No", to: "Yes" }), holdsTo: packingKey,
    set: (o, _, at) => ({ ops: { packed: packingKey(o), packedAt: at }, order: { fulfillmentStatus: "processing" } }),
  },
  /** Both ticks at once, for "get today's orders out" (assistantDays.js): the owner packed it and read where it goes. */
  checked_and_packed: {
    label: "Goes to", say: (n) => `Mark ${n} as packed, with the ${n.includes("orders") ? "addresses" : "address"} checked`, done: "Packed and its address checked, noted through the Assistant", secret: true,
    can: (o, now) => (fulfillmentMethod(o) !== "pickup" && addressIssues(o).length ? addressIssues(o).join(" ") : STEPS.packed.can(checkedOf(o), now)),
    shown: (o) => ({ from: "", to: fulfillmentMethod(o) === "pickup" ? "Picked up at the shop" : placeOf(o) }), holdsTo: (o) => `${addressKey(o)}|${packingKey(o)}`,
    set: (o, _, at) => ({ ops: { ...(fulfillmentMethod(o) === "pickup" ? {} : { addressReviewed: addressKey(o) }), packed: packingKey(o), packedAt: at }, order: { fulfillmentStatus: "processing" } }),
  },
  not_packed: {
    label: "Packed", say: (n) => `Mark ${n} as not packed yet`, done: "Packing undone through the Assistant",
    can: (o, now) => (!o.operations.packed ? "It isn't packed yet." : !["Ready to ship", "Ready to pack", "Needs attention"].includes(queueOf(o, now)) ? "It is past packing already." : o.labelUrl || o.operations.labelPurchasePending ? "It already has a label." : ""),
    shown: () => ({ from: "Yes", to: "No" }), set: () => ({ ops: { packed: "", packedAt: "" } }),
  },
  ready_early: {
    label: "Can be sent", say: (n) => `Send ${n} without waiting for the release day`, done: "Pre-order released early through the Assistant",
    can: (o, now) => (queueOf(o, now) === "Awaiting release" ? "" : "It isn't waiting for a book to come out."),
    shown: (o, _, now) => ({ from: preorderShipDate(o, now) ? `From ${preorderShipDate(o, now)}` : "When the book is out", to: "Now" }),
    set: (_, __, at) => ({ ops: { preorderReleased: true, preorderReleasedAt: at }, order: { preorderReleasedAt: at } }),
  },
  archive: {
    label: "Archived", say: (n) => `Archive ${n}`, done: "Archived through the Assistant", any: true,
    can: (o, now) => (o.archivedAt ? "It is already archived." : openTradeInvoice(o) ? "Its invoice isn't paid yet." : clearedToShip(o) && NOT_SENT.includes(queueOf(o, now)) ? "It still has to be sent." : o.customerRequest?.status === "open" ? "The customer is waiting for an answer about it." : ""),
    shown: () => ({ from: "No", to: "Yes" }), set: (_, __, at) => ({ order: { archivedAt: at } }),
  },
  unarchive: {
    label: "Archived", say: (n) => `Bring ${n} back from the archive`, done: "Brought back from the archive through the Assistant", any: true,
    can: (o) => (o.archivedAt ? "" : "It isn't archived."),
    shown: () => ({ from: "Yes", to: "No" }), set: () => ({ order: { archivedAt: null } }),
  },
};

/** The same order once its address has been read. */
const checkedOf = (o) => (fulfillmentMethod(o) === "pickup" ? o : { ...o, operations: { ...o.operations, addressReviewed: addressKey(o) } });

/** `kit` = assistantActions.js's own helpers. */
function orderActions({ refuse, text, same }) {
  const orderRef = (db, id) => db.collection("orders").doc(id);
  const opsRef = (db, id) => db.collection("order-operations").doc(id);
  const read = async (get, db, id) => {
    const [snap, ops] = [await get(orderRef(db, id)), await get(opsRef(db, id))];
    return snap.exists ? { ...snap.data(), id, operations: ops.exists ? ops.data() || {} : {} } : null;
  };
  async function find({ db, get }, said) {
    const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("customer.name", "createdAt", "total"));
    const found = matchOrder(snap.docs.map((d) => ({ id: d.id, data: d.data() })), said);
    if (!found.length) refuse(`I can't find the order ${text(said, 60)}. Give its number, or the buyer's name.`);
    if (found.length > 1) refuse(`More than one order fits ${text(said, 60)}: ${found.slice(0, 5).map(({ id, data }) => `${websiteOrderNumber(id)} from ${String(data.createdAt || "").slice(0, 10)}`).join(", ")}. Say which number.`);
    return found[0].id;
  }
  const nameOf = (id) => `Order ${websiteOrderNumber(id)}`;
  const canWork = (order, step, now) => {
    if (!order) return "It isn't there any more.";
    if (!step.any && (order.isTest === true || !clearedToShip(order) || order.status === "cancelled" || ["cancelled", "refunded"].includes(order.fulfillmentStatus))) return "Only a paid order that hasn't been cancelled can be prepared.";
    return step.can(order, now);
  };

  async function planWork(ctx, request) {
    const { db, get, now } = ctx;
    const act = Object.hasOwn(STEPS, request.do) ? request.do : refuse("Say what to do with the order.");
    const step = STEPS[act], reason = text(request.reason, 500);
    if (act === "hold" && !reason) refuse("Say why the order should wait. Only the owner sees it.");
    let ids = [];
    const before = text(request.before, 10);
    if (before) {
      if (act !== "archive") refuse("Name the orders.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) refuse("Give dates as year-month-day.");
      const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("createdAt", "archivedAt", "paymentStatus", "tradeInvoice", "status", "fulfillmentStatus", "items", "fulfillmentSelection", "customerRequest", "isTest"));
      // Only what is finished: sent, cancelled or refunded. An unpaid order or invoice may still be paid.
      ids = snap.docs.filter((d) => { const o = d.data(); return Date.parse(o.createdAt || "") && shopDate(new Date(o.createdAt)) < before && !o.archivedAt && !openTradeInvoice(o) && ["Completed", "In transit"].includes(queueOf({ ...o, operations: {} }, now.getTime())); }).map((d) => d.id);
      if (!ids.length) refuse("There are no finished orders from before then.");
      ids = ids.slice(-MAX_AT_ONCE); // the oldest first
    } else if (Array.isArray(request.orderIds)) {
      ids = [...new Set(request.orderIds.map(String))].filter((id) => /^[A-Za-z0-9_-]{1,128}$/.test(id)).slice(0, MAX_AT_ONCE); // a job's own, already found
    } else {
      const said = (Array.isArray(request.orders) ? request.orders : [request.order]).map((o) => text(o, 80)).filter(Boolean);
      if (!said.length) refuse("Say which order.");
      if (said.length > MAX_AT_ONCE) refuse(`Choose up to ${MAX_AT_ONCE} orders at a time.`);
      for (const one of said) ids.push(await find(ctx, one));
      ids = [...new Set(ids)];
    }
    const lines = [], orders = [], not = [], people = new Set();
    for (const id of ids) {
      const order = await read(get, db, id);
      const why = canWork(order, step, now.getTime());
      if (why) { not.push(`${nameOf(id)}: ${why}`); continue; }
      if (order.customer?.email) people.add(noteId(order.customer.email));
      orders.push({ id, ...(step.holdsTo ? { held: noteId(step.holdsTo(order)) } : {}) });
      lines.push({ productId: "", variantId: "", field: `order.${act}`, from: null, to: true, label: step.label, product: nameOf(id), shown: step.shown(order, { reason }, now.getTime()), ...(step.secret || order.operations.hold ? { secret: true } : {}) });
    }
    if (!orders.length) refuse(not.slice(0, 5).join(" "));
    return { lines, people: [...people], make: { type: "orderWork", data: { act, reason, orders, ...(not.length ? { not: not.slice(0, 20) } : {}) } } };
  }
  const workSummary = ({ make }) => {
    const { act, orders } = make.data;
    return STEPS[act].say(orders.length === 1 ? `order ${websiteOrderNumber(orders[0].id)}` : `${orders.length} orders`);
  };

  async function planAddress(ctx, request) {
    const { db, get } = ctx;
    const id = await find(ctx, request.order);
    const order = await read(get, db, id);
    const given = Object.entries(ADDRESS).filter(([key]) => request[key] !== undefined);
    if (!given.length) refuse("Say what is wrong with the address, and what it should be.");
    const old = order.customer?.address || {};
    const next = Object.fromEntries(Object.values(ADDRESS).map(([field]) => [field, text(old[field], 200)]));
    for (const [key, [field]] of given) next[field] = text(request[key], 200);
    const why = addressProblem(order, next);
    if (why) refuse(why);
    const lines = given.filter(([, [field]]) => next[field] !== text(old[field], 200)).map(([, [field, label]]) => ({
      productId: "", variantId: "", field: `address.${field}`, from: null, to: true, label, product: nameOf(id), secret: true, shown: { from: text(old[field], 200) || "Empty", to: next[field] || "Empty" },
    }));
    if (!lines.length) refuse("Its address already says that.");
    return { lines, people: order.customer?.email ? [noteId(order.customer.email)] : [], make: { type: "orderAddress", data: { orderId: id, number: websiteOrderNumber(id), address: next, held: noteId(addressKey(order)) } } };
  }
  /** The same limits as Orders › Correct the address: what was charged for can't move. */
  function addressProblem(order, next) {
    const method = order.fulfillmentSelection?.method, old = order.customer?.address || {};
    if (method === "pickup") return "It is picked up at the shop, so it has no address to change.";
    if (order.isTest || !clearedToShip(order) || ["completed", "cancelled"].includes(order.status) || ["shipped", "out_for_delivery", "delivered", "cancelled", "refunded"].includes(order.fulfillmentStatus)) return "Its address can't change any more: it was sent, cancelled or never paid.";
    if (order.labelUrl) return "It already has a label with the old address. Cancel that label first.";
    if (order.operations.labelPurchasePending) return "Its label is being bought right now. Wait until that is settled.";
    const moved = (keys) => keys.some((k) => text(next[k], 200).toLowerCase() !== text(old[k], 200).toLowerCase());
    if (method === "local_delivery" && moved(["state", "zip", "country"])) return "It is a paid local delivery, so its province, postal code and country can't change. Refund it and place a new one for the new area.";
    if (moved(["state", "country"])) return "Shipping and tax were charged for its province and country, so those can't change. Refund it and have the customer order again.";
    return addressIssues({ customer: { address: next } }).join(" ");
  }

  async function planTracking(ctx, request) {
    const { db, get } = ctx;
    const id = await find(ctx, request.order);
    const order = await read(get, db, id);
    const why = trackingProblem(order);
    if (why) refuse(why);
    const next = {}, lines = [];
    const push = (key, value, label) => {
      if (value === undefined || same(order[key] || "", value)) return;
      next[key] = value;
      lines.push({ productId: "", variantId: "", field: key, from: null, to: value, label, product: nameOf(id), shown: { from: order[key] || "None", to: value || "None" } });
    };
    if (order.labelUrl && (request.carrier !== undefined || request.number !== undefined)) refuse("Its label was bought here, so the number comes with it. Only the link can change.");
    push("trackingCarrier", request.carrier === undefined ? undefined : text(request.carrier, 80) || refuse("Give the carrier."), "Carrier");
    push("trackingNumber", request.number === undefined ? undefined : text(request.number, 100) || refuse("Give the tracking number."), "Tracking number");
    push("trackingUrl", request.link === undefined ? undefined : text(request.link, 500) ? cleanLink(text(request.link, 500)) || refuse("The tracking link must start with https://") : "", "Tracking link");
    if (!lines.length) refuse("Its tracking already says that.");
    return { lines, people: order.customer?.email ? [noteId(order.customer.email)] : [], make: { type: "orderTracking", data: { orderId: id, number: websiteOrderNumber(id), next, was: Object.fromEntries(Object.keys(next).map((k) => [k, order[k] ?? null])) } } };
  }
  const trackingProblem = (order) => (!order ? "It isn't there any more." : fulfillmentMethod(order) !== "shipping" || queueOf(order) !== "In transit" ? "Tracking can only be corrected while the parcel is on its way." : "");

  async function planCustomer(ctx, request) {
    const { db, get } = ctx;
    const said = text(request.customer, 120);
    if (!said) refuse("Say which customer, by an order number or their name.");
    let email, name;
    if (said.includes("@")) {
      const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("customer.name", "customer.email"));
      const mine = snap.docs.map((d) => d.data().customer).find((c) => String(c?.email || "").trim().toLowerCase() === said.toLowerCase());
      if (!mine) refuse("No order has that email address.");
      [email, name] = [mine.email, mine.name];
    } else {
      const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("customer.name", "customer.email", "createdAt"));
      const found = matchOrder(snap.docs.map((d) => ({ id: d.id, data: d.data() })), said);
      if (!found.length) refuse("I can't find that customer. Give an order number, or their name as it is on the order.");
      const people = new Map(found.map(({ data }) => [String(data.customer?.email || "").trim().toLowerCase(), data.customer]));
      if (people.size > 1) refuse("More than one customer has that name. Give the number of one of their orders.");
      const [[, one]] = people;
      [email, name] = [one?.email, one?.name];
    }
    email = String(email || "").trim().toLowerCase();
    if (!email) refuse("That order has no email address, so there's nobody to keep a note on.");
    const id = noteId(email);
    const snap = await get(db.collection("customerNotes").doc(id));
    const now = snap.exists ? snap.data() || {} : {};
    const tags = tidyTags(now.tags), gone = tidyTags(request.removeTags).map((t) => t.toLowerCase());
    const nextTags = tidyTags([...tags.filter((t) => !gone.includes(t.toLowerCase())), ...tidyTags(request.addTags)]);
    if (nextTags.length > 20) refuse("A customer can have up to 20 tags. Take one off first.");
    const added = text(request.note, 2000), old = String(now.note || "");
    const note = added ? [old, added].filter(Boolean).join("\n") : old;
    if (note.length > 5000) refuse("Their note is full. Shorten it in Customers first.");
    const lines = [];
    const row = (field, from, to, label, shown) => { if (!same(from, to)) lines.push({ productId: "", variantId: "", field, from: null, to: true, label, product: text(name, 80) || "This customer", secret: true, shown }); };
    row("customer.tags", tags, nextTags, "Tags", { from: tags.join(", ") || "None", to: nextTags.join(", ") || "None" });
    row("customer.note", old, note, "Note", { from: old, to: note });
    if (!lines.length) refuse("Nothing would change for that customer.");
    return { lines, people: [id], make: { type: "customerNote", data: { id, email, next: { note, tags: nextTags }, was: { note: old, tags } } } };
  }

  const LEFT = "It has changed since.";
  const keep = (from, keys) => Object.fromEntries(keys.map((k) => [k, from?.[k] ?? null]));
  const putBack = (values, deleted) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === null ? deleted() : v]));
  /** A step on the order's own history, as Orders writes it. */
  const history = (ops, message, at) => [...(Array.isArray(ops.activity) ? ops.activity : []), { type: "event", message, createdAt: at }];
  const plainOps = (ops, values) => Object.fromEntries(Object.entries({ ...ops, ...values }).filter(([, v]) => v !== null));

  /** Every read comes before the first write. `apply` returns { skipped, kept }; `kept` comes back to `undo`. */
  const makers = {
    orderWork: {
      /** What the card needs of it; the rest stays on the server. */
      shows: ({ act, not = [] }) => ({ act, not }),
      async apply({ db, tx, data, deleted, at }) {
        const step = STEPS[data.act], skipped = [], ready = [], kept = {};
        for (const { id, held } of data.orders) {
          const order = await read((r) => tx.get(r), db, id);
          const why = canWork(order, step, Date.parse(at)) || (held && held !== noteId(step.holdsTo(order)) ? LEFT : "");
          if (why) skipped.push({ product: nameOf(id), label: step.label, reason: why }); else ready.push(order);
        }
        if (!ready.length) refuse(skipped.map((s) => `${s.product}: ${s.reason}`).slice(0, 3).join(" "));
        for (const order of ready) {
          const set = step.set(order, data, at), ops = set.ops || {};
          kept[order.id] = { set, was: { ops: keep(order.operations, Object.keys(ops)), order: keep(order, Object.keys(set.order || {})) } };
          if (set.order) tx.update(orderRef(db, order.id), { ...putBack(set.order, deleted), updatedAt: at });
          tx.set(opsRef(db, order.id), { ...order.operations, ...ops, updatedAt: at, activity: history(order.operations, `${step.done}${data.act === "hold" ? `: ${data.reason}` : ""}.`, at) });
        }
        return { skipped, kept };
      },
      async undo({ db, tx, data, kept = {}, deleted, at }) {
        const step = STEPS[data.act], skipped = [], ready = [];
        for (const [id, { set, was }] of Object.entries(kept)) {
          const order = await read((r) => tx.get(r), db, id);
          const moved = !order || Object.entries(set.ops || {}).some(([k, v]) => !same(order.operations[k], v)) || Object.entries(set.order || {}).some(([k, v]) => !same(order[k], v));
          // A step back is only possible while the parcel is still here.
          if (moved || (!step.any && !NOT_SENT.includes(queueOf(order))) || (order.labelUrl && !step.any)) skipped.push({ product: nameOf(id), label: step.label, reason: order?.labelUrl && !moved ? "It has a label by now." : LEFT });
          else ready.push([order, was]);
        }
        for (const [order, was] of ready) {
          if (Object.keys(was.order).length) tx.update(orderRef(db, order.id), { ...putBack(was.order, deleted), updatedAt: at });
          tx.set(opsRef(db, order.id), { ...plainOps(order.operations, was.ops), updatedAt: at, activity: history(order.operations, `Undone: ${step.done}.`, at) });
        }
        return skipped;
      },
    },
    orderAddress: {
      shows: () => ({}),
      async apply({ db, tx, data, deleted, at }) {
        const order = await read((r) => tx.get(r), db, data.orderId);
        if (!order) refuse("That order isn't there any more.");
        if (noteId(addressKey(order)) !== data.held) refuse("Its address has changed since. Ask again.");
        const why = addressProblem(order, data.address);
        if (why) refuse(why);
        const checked = addressKey({ customer: { address: data.address } });
        tx.update(orderRef(db, order.id), { "customer.address": data.address, addressVerified: deleted(), addressError: deleted(), updatedAt: at });
        tx.set(opsRef(db, order.id), { ...order.operations, addressReviewed: checked, updatedAt: at, activity: history(order.operations, "Shipping address corrected and confirmed through the Assistant.", at) });
        return { skipped: [], kept: { address: order.customer?.address || {}, ...keep(order, ["addressVerified", "addressError"]), addressReviewed: order.operations.addressReviewed ?? null } };
      },
      async undo({ db, tx, data, kept, deleted, at }) {
        const order = await read((r) => tx.get(r), db, data.orderId);
        const label = "Address", product = nameOf(data.orderId);
        if (!order || addressKey(order) !== addressKey({ customer: { address: data.address } })) return [{ product, label, reason: LEFT }];
        if (order.labelUrl || order.operations.labelPurchasePending || !NOT_SENT.includes(queueOf(order))) return [{ product, label, reason: "It has a label or was sent by now." }];
        tx.update(orderRef(db, order.id), { "customer.address": kept.address, ...putBack({ addressVerified: kept.addressVerified, addressError: kept.addressError }, deleted), updatedAt: at });
        tx.set(opsRef(db, order.id), { ...plainOps(order.operations, { addressReviewed: kept.addressReviewed }), updatedAt: at, activity: history(order.operations, "Undone: shipping address put back as it was.", at) });
        return [];
      },
    },
    orderTracking: {
      shows: () => ({}),
      async apply({ db, tx, data, at }) {
        const order = await read((r) => tx.get(r), db, data.orderId);
        const why = trackingProblem(order) || (Object.entries(data.was).some(([k, v]) => !same(order[k], v)) ? "Its tracking has changed since. Ask again." : "");
        if (why) refuse(why);
        tx.update(orderRef(db, order.id), { ...data.next, updatedAt: at });
        tx.set(opsRef(db, order.id), { ...order.operations, updatedAt: at, activity: history(order.operations, "Tracking corrected through the Assistant.", at) });
        return { skipped: [] };
      },
      async undo({ db, tx, data, deleted, at }) {
        const order = await read((r) => tx.get(r), db, data.orderId);
        if (trackingProblem(order) || Object.entries(data.next).some(([k, v]) => !same(order[k], v))) return [{ product: nameOf(data.orderId), label: "Tracking", reason: LEFT }];
        tx.update(orderRef(db, order.id), { ...putBack(data.was, deleted), updatedAt: at });
        tx.set(opsRef(db, order.id), { ...order.operations, updatedAt: at, activity: history(order.operations, "Undone: tracking put back as it was.", at) });
        return [];
      },
    },
    customerNote: {
      shows: () => ({}),
      async apply({ db, tx, data, at }) {
        const ref = db.collection("customerNotes").doc(data.id);
        const snap = await tx.get(ref), own = snap.exists ? snap.data() || {} : {};
        if (String(own.note || "") !== data.was.note || !same(tidyTags(own.tags), data.was.tags)) refuse("Their note has changed since. Ask again.");
        tx.set(ref, { ...own, email: data.email, ...data.next, updatedAt: at });
        return { skipped: [] };
      },
      async undo({ db, tx, data, at }) {
        const ref = db.collection("customerNotes").doc(data.id);
        const snap = await tx.get(ref), own = snap.exists ? snap.data() || {} : {};
        if (String(own.note || "") !== data.next.note || !same(tidyTags(own.tags), data.next.tags)) return [{ product: "Their note", label: "Note", reason: LEFT }];
        tx.set(ref, { ...own, ...data.was, updatedAt: at });
        return [];
      },
    },
  };

  return {
    makers,
    actions: {
      "order.work": { plan: planWork, log: "orders", summary: workSummary },
      "order.address": { plan: planAddress, log: "orders", summary: (p) => `Correct the address of order ${p.make.data.number}` },
      "order.tracking": { plan: planTracking, log: "orders", summary: (p) => `Correct the tracking of order ${p.make.data.number}` },
      // No name in it: a summary is also read by the AI and kept in the record.
      "customer.note": { plan: planCustomer, log: "orders", summary: (p) => (p.lines.every((l) => l.field === "customer.tags") ? "Change a customer's tags" : p.lines.length > 1 ? "Change a customer's note and tags" : "Add to a customer's private note") },
    },
  };
}

module.exports = { orderActions, DO, NOT_SENT, noteIdOf: noteId };
