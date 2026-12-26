// The website Assistant's safe actions: the only changes it may prepare, each shown old beside new before anything
// happens, checked again when it happens, kept in `assistantChanges/{id}` and undoable. (Plan approved 22 December 2026;
// docs/agent-notes/assistant.md.) What can't be undone (a refund, an email, publishing, deleting) is prepared here too, but
// only ever happens on its own named button, one press each: press() and pressed() below, assistantPress.js.
//
//   propose({ action, ... })  reads the shop and writes down exactly what would change. Changes nothing.
//   apply(id)                 makes those changes, leaving out any line whose value moved since it was shown.
//   undo(id)                  puts the old values back, leaving out any line changed since. A made draft is archived and
//                             a made code is switched off, never deleted.
//   press(id, { choice, words })   the owner pressed a named button: worked out again, claimed once, and handed to the
//                             browser, which runs that screen's own admin call. Moved since? The card shows how it is now.
//   pressed(id, { ok, sure, problem })   how that ended. Not known (the connection dropped)? The card says so.
//   dismiss(id), list()
//
// Actions:
//   product.update  { items: [{ productId, variantId?, set: { title, description, metaTitle, metaDescription, price, stock } }] }
//                   and every other detail of a book page, its editions among them (assistantBookFields.js)
//                   `set.subtitle` (the author) and `asIs` come only from the match job (assistantMatch.js)
//   product.draft   { title, description?, price, stock? }
//   sale.start      { productIds, percentOff, startsAt?, endsAt? }   (books without editions: an edition has no sale price)
//   sale.end        { productIds }
//   inventory.request { what: "price"|"title"|"isbn"|"stock"|"fair"|"book"|"other", inventoryId?, value?, note? }
//                   leaves a card in the inventory app's Approvals and changes nothing there (assistantRequests.js)
//                   what "reprint" (with `draft`), "month", and a fair's `pack` come only from a bigger job (assistantJobs.js)
//   the rest of the website (collections, artist pages, reviews, order notes, existing codes, page drafts): assistantRecords.js
//   any word, colour, switch, setting or email of the shop: assistantSite.js; what is put together out of parts (a page, the
//                   menus, messages, collections, shipping, taxes, pickup, photos): assistantSetup.js
//   orders and customers (hold, packed, address, tracking, archive, private notes): assistantOrders.js
//   discount.create, discount.update: every kind of code and automatic offer (assistantDiscounts.js)
//
// `assistantChanges` has no rule in firestore.rules: only the server reads or writes it.
"use strict";
const { shopDate } = require("./shared/preorder");
const { planRequest, requestSummary } = require("./assistantRequests");
const { collectionsOf, recordActions } = require("./assistantRecords");
const { discountActions, discountDocument } = require("./assistantDiscounts");
const { goalActions } = require("./assistantGoals");
const { orderActions } = require("./assistantOrders");
const { bookFields, waitingFor } = require("./assistantBookFields");
const { restampPreorderItems } = require("./shared/preorder");
const { changeDocument, inStudio } = require("./assistantPaths");
const { pressActions } = require("./assistantPress");
const { planSet, setSummary } = require("./assistantSite");
const { planSetup, setupSummary } = require("./assistantSetup");

const COLLECTION = "assistantChanges";
const DAYS_TO_ANSWER = 7;
const MAX_PRODUCTS = 100;
const LIST_LIMIT = 30;
/** A press nobody reported back on for this long: its tab was closed or the connection dropped. */
const PRESS_WAIT_MS = 3 * 60 * 1000;

const WORDS = { title: ["Name", 200], description: ["Description", 10000], metaTitle: ["Search title", 120], metaDescription: ["Search description", 320], subtitle: ["Author", 200] };
/** Changed only by the actions of assistantRecords.js, never through product.update. */
const ELSEWHERE = { categories: "Collections", genres: "Collections", artistBio: "About the artist" };
const LABELS = { isbn: "ISBN", retailPrice: "Price", price: "Price", stockLevel: "Stock", isOnSale: "On sale", salePrice: "Sale price", saleStartsAt: "Sale starts", saleEndsAt: "Sale ends" };

/** Something the owner can read; anything else thrown is a fault and stays a fault. */
class Refused extends Error {}
Refused.prototype.refused = true;
const refuse = (message) => { throw new Refused(message); };

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const cents = (value) => Math.round(value * 100) / 100;
/** Firestore refuses a value left undefined. */
const plain = (value) => JSON.parse(JSON.stringify(value));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const variantsOf = (book) => (Array.isArray(book.variants) ? book.variants.filter(Boolean) : []);

function money(value) {
  const n = Number(value);
  if (value === "" || value === null || !Number.isFinite(n) || n < 0 || n > 1000000) refuse("Give a price of 0 or more.");
  return cents(n);
}
function count(value) {
  const n = Number(value);
  if (value === "" || value === null || !Number.isInteger(n) || n < 0 || n > 1000000) refuse("Give the stock as a whole number, 0 or more.");
  return n;
}
function day(value) {
  const raw = text(value, 10);
  if (!raw) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)) || new Date(raw).toISOString().slice(0, 10) !== raw) refuse("Give dates as year-month-day.");
  return raw;
}
function period(from, to, now) {
  const start = day(from), end = day(to);
  if (end && end < shopDate(now)) refuse("That end date has passed.");
  if (start && end && end < start) refuse("The end date must be on or after the start date.");
  return { start, end };
}

/** A field of the book itself, or of one of its editions. Absent reads as null. */
function valueAt(book, variantId, field) {
  if (field === "isActive") return (book.isActive ?? book.active) !== false; // older discount codes say `active`
  if (!variantId) return book[field] ?? null;
  const variant = variantsOf(book).find((v) => v.id === variantId);
  if (field === "edition") return variant ?? null; // a whole edition, added or taken off
  if (!variant) return undefined;
  if (field === "stockLevel") return variant.stockLevel ?? variant.stock ?? null;
  return variant[field] ?? null;
}

/** The product patch for these lines. `clear` is what takes a field away again (it had no value before). */
function patchFor(book, lines, side, clear) {
  const patch = {};
  let variants = null;
  for (const line of lines) {
    const value = line[side];
    if (!line.variantId) {
      patch[line.field] = value === null ? clear() : value;
      continue;
    }
    variants = variants || variantsOf(book).map((v) => ({ ...v }));
    if (line.field === "edition") {
      if (value === null) variants = variants.filter((v) => v.id !== line.variantId);
      else variants.splice(line.place ?? variants.length, 0, value);
      continue;
    }
    const variant = variants.find((v) => v.id === line.variantId);
    if (value === null) { delete variant[line.field]; if (line.field === "stockLevel") delete variant.stock; }
    else { variant[line.field] = value; if (line.field === "stockLevel") variant.stock = value; }
  }
  if (variants) {
    patch.variants = variants;
    // The book's own count is its editions added up, as the book's page keeps it.
    if (variants.length && lines.some((l) => l.field === "edition" || l.field === "stockLevel")) patch.stockLevel = variants.reduce((sum, v) => sum + (Number(v.stockLevel ?? v.stock) || 0), 0);
  }
  return patch;
}

function lineFor(book, productId, variantId, field, to, extra = {}) {
  const from = valueAt(book, variantId, field);
  if (from === undefined) refuse("That edition isn't on the book any more.");
  const variant = variantId ? variantsOf(book).find((v) => v.id === variantId) : null;
  const name = text(book.title, 200);
  return {
    productId, variantId: variantId || "", field, from, to,
    label: LABELS[field] || ELSEWHERE[field] || (WORDS[field] || [field])[0],
    product: variant ? `${name}, ${text(variant.name ?? variant.title, 80)}` : name,
    ...extra,
  };
}

/** The stock the inventory link looks after is changed there: the link would undo a change made here. */
const linked = (links, productId, variantId) => typeof links?.[productId]?.[variantId || "_"] === "string";

async function readProduct(get, db, productId) {
  if (!isId(productId)) refuse("Give the book.");
  const snap = await get(db.collection("books").doc(productId));
  if (!snap.exists) refuse("There's no such book.");
  return snap.data();
}

const refAt = (db, at) => { const parts = at.split("/"); let ref = db.collection(parts[0]).doc(parts[1]); for (let i = 2; i < parts.length; i += 2) ref = ref.collection(parts[i]).doc(parts[i + 1]); return ref; };
const details = bookFields({ refuse, lineFor, money, count });

/**
 * Switching "coming soon" off emails everyone who asked to hear about the book, so it isn't done here while anybody
 * waits. Looked at when it is planned, when it is said yes to, and before an Undo.
 */
async function nobodyWaits(get, db, lines, side) {
  for (const line of lines.filter((l) => l.field === "comingSoon" && l[side] !== true)) {
    const people = await waitingFor(get, db, line.productId);
    if (people) refuse(`${people} ${people === 1 ? "person has" : "people have"} asked to hear when ${line.product} is out, and switching off "coming soon" emails them. Do that on the book's page, under Inventory.`);
  }
}

async function planUpdate({ db, get, links }, request) {
  const items = Array.isArray(request.items) ? request.items : [];
  if (!items.length || items.length > MAX_PRODUCTS) refuse(`Choose between 1 and ${MAX_PRODUCTS} books.`);
  const lines = [];
  const seen = new Set();
  for (const item of items) {
    const productId = text(item?.productId, 128);
    const variantId = text(item?.variantId, 128);
    const set = item?.set || {};
    const book = await readProduct(get, db, productId);
    const push = (field, to) => {
      const key = `${productId}|${variantId}|${field}`;
      if (seen.has(key)) refuse("The same change is listed twice.");
      seen.add(key);
      const line = lineFor(book, productId, variantId, field, to);
      if (!same(line.from, line.to)) lines.push(line);
    };
    for (const [field, [label, max]] of Object.entries(WORDS)) {
      if (set[field] === undefined) continue;
      if (variantId) refuse("The words belong to the book, not to one edition.");
      const words = text(set[field], max);
      if (field === "title" && !words) refuse(`${label} can't be empty.`);
      push(field, words);
    }
    const more = await details.linesFor({ db, get, book, productId, variantId, set, trusted: request.asIs === true, linkedHere: Object.keys(links?.[productId] || {}).length > 0 });
    more.push(...details.editionLines({ book, productId, links, newId: () => db.collection("books").doc().id }, { add: item?.addEditions, remove: item?.removeEditions }));
    for (const line of more) {
      const key = `${line.at || line.productId}|${line.variantId}|${line.field}`;
      if (seen.has(key)) refuse("The same change is listed twice.");
      seen.add(key);
      lines.push(line);
    }
    if (set.price !== undefined) {
      const price = money(set.price);
      if (!price) refuse("Give a price above 0.");
      // Editions sell at their own price only (functions/catalogPrice.js), so the book's own price would change nothing.
      if (!variantId && variantsOf(book).length) refuse(`${text(book.title, 200)} has editions: say which one.`);
      if (!variantId && book.isOnSale && Number(book.salePrice) > 0 && Number(book.salePrice) >= price) {
        refuse(`${text(book.title, 200)} is on sale for ${book.salePrice}. End the sale first, or give a higher price.`);
      }
      push(variantId ? "price" : "retailPrice", price);
    }
    if (set.stock !== undefined) {
      if (!variantId && variantsOf(book).length) refuse("This book has editions: say which one.");
      if (book.trackInventory !== true) refuse(`The shop doesn't count stock for ${text(book.title, 200)}.`);
      if (linked(links, productId, variantId)) refuse(`${text(book.title, 200)}'s stock comes from the inventory app. Change it there.`);
      push("stockLevel", count(set.stock));
    }
  }
  await nobodyWaits(get, db, lines, "to");
  return { lines };
}

async function planSale({ db, get, now }, request, starting) {
  const ids = [...new Set((Array.isArray(request.productIds) ? request.productIds : []).map((id) => text(id, 128)))];
  if (!ids.length || ids.length > MAX_PRODUCTS) refuse(`Choose between 1 and ${MAX_PRODUCTS} books.`);
  const off = Number(request.percentOff);
  if (starting && !(Number.isInteger(off) && off >= 1 && off <= 90)) refuse("Give the sale as 1 to 90 percent off.");
  const { start, end } = starting ? period(request.startsAt, request.endsAt, now) : { start: "", end: "" };
  const reduced = (price) => cents(Number(price) * (1 - off / 100));
  const lines = [];
  for (const productId of ids) {
    const book = await readProduct(get, db, productId);
    if (!starting) {
      if (book.isOnSale) lines.push(lineFor(book, productId, "", "isOnSale", false));
      continue;
    }
    if (book.productType === "giftCard") refuse("Gift cards can't go on sale.");
    if (variantsOf(book).length) refuse(`${text(book.title, 200)} has editions, and an edition has no sale price. A discount code works instead.`);
    if (!(Number(book.retailPrice) > 0)) refuse(`${text(book.title, 200)} has no price yet.`);
    // The price the sale was worked out from: if it moves before the yes, the whole book is left out.
    const guards = [{ variantId: "", field: "retailPrice", value: book.retailPrice }];
    const own = [
      lineFor(book, productId, "", "isOnSale", true),
      lineFor(book, productId, "", "salePrice", reduced(book.retailPrice), { was: book.retailPrice }),
      lineFor(book, productId, "", "saleStartsAt", start),
      lineFor(book, productId, "", "saleEndsAt", end),
    ].filter((line) => !same(line.from, line.to) && !(line.from === null && line.to === ""));
    if (own.length) lines.push(...own.map((line, i) => (i === 0 ? { ...line, guards } : line)));
  }
  return { lines };
}

/** A draft may wait for its price: it can't be published without one. */
const draftPrice = (value) => (value === undefined || value === "" ? 0 : money(value));

async function planDraft(_ctx, request) {
  const title = text(request.title, 200);
  if (!title) refuse("Give the book's title.");
  return {
    lines: [],
    make: {
      type: "product",
      data: {
        title, ...(request.author ? { subtitle: text(request.author, 200) } : {}), description: text(request.description, 10000),
        ...Object.fromEntries(["metaTitle", "metaDescription"].filter((f) => text(request[f], WORDS[f][1])).map((f) => [f, text(request[f], WORDS[f][1])])), retailPrice: draftPrice(request.price),
        stockLevel: request.stock === undefined ? 0 : count(request.stock), status: "draft", trackInventory: true, chargeTax: true, format: "Paperback", language: "English", variants: [], tags: [],
      },
    },
  };
}

const codeTaken = async ({ db, get }, code) => !(await get(db.collection("discounts").where("code", "==", code))).empty;

/** A standing rule the owner stated in the chat ("from now on…"): kept only on their yes, like any change. */
async function planRule({ db, get, now }, request) {
  const { rulesOf, ruleWords, withRule } = require("./assistantRules");
  const snap = await get(db.collection("adminSecrets").doc("assistant"));
  withRule(rulesOf(snap.exists ? snap.data() : {}), { id: "new", text: request.rule, at: now.toISOString() });
  return { lines: [], make: { type: "rule", data: { text: ruleWords(request.rule) } } };
}

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 70) || "book";
const others = recordActions({ refuse, text, isId, same, lineFor, readProduct, slugOf });
const goals = goalActions({ refuse });
const orders = orderActions({ refuse, text, same });
const presses = pressActions({ refuse, text, isId, day });
const makers = { ...others.makers, ...goals.makers, ...orders.makers };
/** A made thing as the card may see it: a maker that touches a customer says what that is. */
const shownMake = (make) => (make && makers[make.type]?.shows ? { type: make.type, data: makers[make.type].shows(make.data) } : make || null);
const ACTIONS = {
  ...others.actions,
  ...goals.actions,
  ...orders.actions,
  ...presses,
  ...discountActions({ refuse, text, isId, period, money, collectionsOf }),
  "site.set": { plan: planSet, log: "settings", summary: setSummary },
  "site.setup": { plan: planSetup, log: "settings", together: true, summary: setupSummary },
  "rule.add": { plan: planRule, log: "settings", summary: () => "Follow a new rule" },
  "product.update": { plan: planUpdate, summary: updateSummary },
  "product.draft": { plan: planDraft, summary: (p) => `Add the draft book “${p.make.data.title}”` },
  "sale.start": { plan: (c, r) => planSale(c, r, true), together: true, summary: (p, r) => `Put ${books_(p)} on sale, ${Number(r.percentOff)}% off` },
  "sale.end": { plan: (c, r) => planSale(c, r, false), together: true, summary: (p) => `End the sale on ${books_(p)}` },
  "inventory.request": { plan: (c, r) => planRequest({ ...c, refuse }, r), summary: requestSummary },
};
/** The one book (or edition) by name, or how many. */
function books_({ lines }) {
  const names = new Set(lines.map((l) => l.product));
  return names.size === 1 ? [...names][0] : `${names.size} books`;
}
function updateSummary(plan) {
  const seen = plan.lines.filter((l) => !l.quiet);
  const fields = new Set(seen.map((l) => (l.field === "retailPrice" ? "price" : l.field)));
  if (fields.size === 1 && seen.every((l) => l.shown)) {
    if (fields.has("edition")) return `${seen.every((l) => l.to) ? (seen.length === 1 ? "Add an edition to" : "Add editions to") : seen.every((l) => !l.to) ? "Take an edition off" : "Change the editions of"} ${books_({ lines: seen.map((l) => ({ product: l.product.replace(/, [^,]*$/, "") })) })}`;
    return `${seen[0].label} for ${books_(plan)}`;
  }
  const one = new Set(plan.lines.map((l) => l.product)).size === 1;
  const what = fields.size > 1 ? "Changes to" : fields.has("price") ? (one ? "New price for" : "New prices for")
    : fields.has("stockLevel") ? "New stock count for" : fields.has("title") ? (one ? "New name for" : "New names for") : fields.has("subtitle") ? "New author for" : fields.has("isbn") ? "New ISBN for" : "New words for";
  return `${what} ${books_(plan)}`;
}

/**
 * `{ db, deleted }`: the shop's database, and what takes a field away (FieldValue.delete()). `requests` =
 * assistantRequests.createRequests, for asking the inventory app; without it nothing can be asked there.
 */
function createAssistantActions({ db, deleted, requests = null, draft = null, now = () => new Date() }) {
  const records = () => db.collection(COLLECTION);
  const isPress = (record) => record.make?.type === "press";
  const standing = (record) => (record.status === "pressing" && now().getTime() - Date.parse(record.pressedAt) > PRESS_WAIT_MS ? "unsure" : record.status);
  const shownPress = ({ button, choose, takes, edit, args }, record) => ({ button, ...(choose ? { choose, ...(takes ? { takes } : { orderId: args.orderId }) } : {}), ...(edit ? { edit } : {}), ...(record.problem ? { problem: record.problem } : {}) });
  const view = (id, record) => ({
    id, action: record.action, summary: record.summary, status: standing(record), createdAt: record.createdAt, expiresAt: record.expiresAt,
    appliedAt: record.appliedAt || "", undoneAt: record.undoneAt || "",
    changes: record.lines.map(({ guards, path, made, productId, variantId, ...line }) => ({ ...line, productId, variantId })),
    ...(isPress(record) ? { make: null, press: shownPress(record.make.data, record) } : { make: shownMake(record.make) }), skipped: record.skipped || [], askedBy: record.askedBy || "", ...(record.warn ? { warn: record.warn } : {}), ...(record.says ? { says: record.says } : {}), ...(record.job ? { job: record.job } : {}),
  });
  const stockLinks = async (get) => {
    const snap = await get(db.collection("systemStatus").doc("inventoryLink"));
    return (snap.exists ? snap.data()?.links : null) || {};
  };
  const note = (tx, record, message, at, by) =>
    tx.set(db.collection("audit-log").doc(), { type: ACTIONS[record.action]?.log || "catalog", message, by, createdAt: at });

  async function planned(request = {}, by = "", { askedBy = "", job = null, rehearsing = false } = {}) {
    const action = Object.hasOwn(ACTIONS, request.action) ? ACTIONS[request.action] : refuse("The Assistant can't make that change.");
    const at = now();
    const get = (ref) => ref.get();
    const plan = await action.plan({ db, get, now: at, refuse, links: await stockLinks(get), requests, draft: rehearsing ? null : draft }, request);
    if (!plan.lines.length && !plan.make && !plan.press) refuse("Nothing would change.");
    return {
      ...(plan.people?.length ? { people: plan.people } : {}),
      action: request.action, summary: action.summary(plan, request), status: "proposed", by, ...(askedBy ? { askedBy } : {}), ...(job ? { job } : {}), ...(plan.request ? { request: plan.request } : {}),
      lines: plan.lines, make: plan.press ? { type: "press", data: plain(plan.press) } : plan.make || null, ...(plan.warn ? { warn: plan.warn } : {}), ...(plan.says ? { says: plan.says.map(([label, text]) => ({ label, text })) } : {}),
      createdAt: at.toISOString(), expiresAt: new Date(at.getTime() + DAYS_TO_ANSWER * 86400000).toISOString(),
    };
  }
  async function propose(request, by, from) {
    const record = await planned(request, by, from);
    const ref = records().doc();
    await ref.set(record);
    return view(ref.id, record);
  }
  /** A request for the inventory app as that app would prepare it itself, for a job asked from there. Written nowhere. */
  const outline = async (request) => { const { summary, request: there } = await planned(request); return { summary, ...there }; };
  /** What propose would show, without writing it down (practice). */
  const rehearse = async (request) => view("rehearsal", await planned(request, "", { rehearsing: true }));

  async function readRecord(tx, id) {
    if (!isId(id)) refuse("That change isn't there.");
    const ref = records().doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) refuse("That change isn't there.");
    return { ref, record: snap.data() };
  }

  /**
   * Writes one side of the record's lines where the product still holds the other. A sale's lines for one product go
   * together or not at all; other lines are judged one by one. Reads everything before it writes anything.
   */
  async function writeLines(tx, record, { side, expect, only }) {
    const links = await stockLinks((ref) => tx.get(ref));
    const byProduct = new Map();
    record.lines.forEach((line, index) => {
      if (only && !only.includes(index)) return;
      const at = line.at || `books/${line.productId}`;
      if (!byProduct.has(at)) byProduct.set(at, []);
      byProduct.get(at).push({ line, index });
    });
    const writes = [], done = [], skipped = [];
    let workspace = null;
    if (record.lines.some(inStudio)) { const own = await tx.get(db.collection("themes").doc("workspace")); workspace = own.exists ? own.data() : null; }
    for (const [at, entries] of byProduct) {
      const [collection, productId] = at.split("/");
      const ref = refAt(db, at);
      const snap = await tx.get(ref);
      // A document that may not be there yet (a book's private one) is made, as long as its book is.
      const create = entries.every((e) => e.line.create) && (snap.exists || (await tx.get(db.collection(collection).doc(productId))).exists);
      const skip = (entry, reason) => skipped.push({ product: entry.line.product, label: entry.line.label, reason });
      // Lines inside one big document say where they sit; that document may not be there yet (assistantPaths.js).
      const inside = entries.every((e) => Array.isArray(e.line.path));
      if (!snap.exists && !create && !(inside && (collection === "settings" || entries.some((e) => !e.line.path.length)))) { entries.forEach((e) => skip(e, collection === "books" ? "The book is gone." : "It isn't there any more.")); continue; }
      if (inside) {
        const { reasons, writes: own } = changeDocument(entries, { db, ref, at, doc: snap.exists ? snap.data() : null, workspace, side, expect, together: ACTIONS[record.action].together, deleted, when: now().toISOString() });
        reasons.forEach((reason, i) => (reason ? skip(entries[i], reason) : done.push(entries[i].index)));
        writes.push(...own);
        continue;
      }
      const book = snap.exists ? snap.data() : {};
      const movedPrice = side === "to" && entries.some((e) => (e.line.guards || []).some((g) => !same(valueAt(book, g.variantId, g.field), g.value)));
      const problem = ({ line }) => {
        const current = valueAt(book, line.variantId, line.field);
        if (current === undefined) return "That edition is gone.";
        if (collection === "books" && line.field === "stockLevel" && linked(links, productId, line.variantId)) return "Its stock now comes from the inventory app.";
        return same(current, line[expect]) ? "" : "It has changed since.";
      };
      const problems = entries.map((e) => (movedPrice ? "Its price has changed since." : problem(e)));
      const whole = ACTIONS[record.action].together && problems.find(Boolean);
      const good = entries.filter((e, i) => {
        const reason = whole || problems[i];
        if (reason) skip(e, reason);
        return !reason;
      });
      if (!good.length) continue;
      writes.push([ref, { ...patchFor(book, good.map((e) => e.line), side, deleted), ...(collection === "reviews" ? {} : { updatedAt: now().toISOString() }) }, create]);
      done.push(...good.map((e) => e.index));
    }
    return { writes, done, skipped };
  }

  const write = (tx, [ref, patch, create]) => (create === "delete" ? tx.delete(ref) : create === "set" ? tx.set(ref, patch) : create === "merge" ? tx.set(ref, patch, { merge: true }) : create ? tx.set(ref, patch, { mergeFields: Object.keys(patch) }) : tx.update(ref, patch));

  /**
   * A book's pre-order switch or date moved: paid orders still waiting for it follow, as they do when the book's page is
   * saved. Afterwards and apart from the change itself; what couldn't be moved is said, never hidden.
   */
  async function followPreorders(change, record) {
    const ids = [...new Set((record.applied || []).map((i) => record.lines[i]).filter((l) => l && !l.at && ["preorder", "publishDate"].includes(l.field)).map((l) => l.productId))];
    for (const id of ids) {
      try {
        const book = (await db.collection("books").doc(id).get()).data();
        const paid = await db.collection("orders").where("paymentStatus", "==", "paid").get();
        for (const { id: orderId } of paid.docs.filter((d) => restampPreorderItems(d.data(), id, book, now()))) {
          await db.runTransaction(async (tx) => {
            const ref = db.collection("orders").doc(orderId);
            const items = restampPreorderItems((await tx.get(ref)).data(), id, book, now());
            if (items) tx.update(ref, { items, updatedAt: now().toISOString() });
          });
        }
      } catch (err) {
        console.error(`assistant: pre-orders of ${id} not moved:`, err.message);
        change = { ...change, skipped: [...change.skipped, { product: record.lines.find((l) => l.productId === id).product, label: "Pre-orders already paid", reason: "Their release day couldn't be moved. Open the book and press Save." }] };
      }
    }
    return change;
  }

  const plainRead = { get: (ref) => ref.get() };
  /**
   * A request goes to the inventory app before it is written down as sent: a second try finds the same card there (its
   * id is this change's), so it can never be left twice, and nothing says "sent" that wasn't.
   */
  async function send(id, record) {
    const at = now().toISOString();
    if (record.status !== "proposed" || at > record.expiresAt) return;
    if (!requests) refuse("The inventory app isn't connected here.");
    await requests.send(id, record, at, refuse);
  }

  async function apply(id, by = "") {
    const before = (await readRecord(plainRead, id)).record;
    if (isPress(before)) refuse("That one has its own button.");
    if (before.request) await send(id, before);
    if (before.status === "proposed" && before.action === "product.update") await nobodyWaits(plainRead.get, db, before.lines, "to");
    let written = null;
    const result = await db.runTransaction(async (tx) => {
      written = null;
      const { ref, record } = await readRecord(tx, id);
      if (record.status === "done" || record.status === "partly") return view(id, record);
      if (record.status !== "proposed") refuse("That change was already answered.");
      const at = now().toISOString();
      if (at > record.expiresAt) refuse("That plan is more than a week old. Ask again.");
      let madeId = "", kept = null;
      let result = { writes: [], done: [], skipped: [] };
      if (record.request) result.done = record.lines.map((_, i) => i);
      else if (makers[record.make?.type]) {
        madeId = `assistant-${id}`;
        const made = await makers[record.make.type].apply({ db, tx, data: record.make.data, madeId, deleted, at });
        result.skipped = made?.skipped || [];
        if (made?.kept) kept = made.kept;
      }
      else if (record.make?.type === "discount") {
        if (await codeTaken({ db, get: (q) => tx.get(q) }, record.make.data.code)) refuse(`The code ${record.make.data.code} is now in use.`);
        madeId = `assistant-${id}`;
        tx.set(db.collection("discounts").doc(madeId), discountDocument(record.make.data, at));
      } else if (record.make?.type === "rule") {
        const { rulesOf, withRule } = require("./assistantRules");
        const own = await tx.get(db.collection("adminSecrets").doc("assistant"));
        madeId = `assistant-${id}`;
        tx.set(db.collection("adminSecrets").doc("assistant"), { rules: withRule(rulesOf(own.exists ? own.data() : {}), { id: madeId, text: record.make.data.text, at }) }, { merge: true });
      } else if (record.make?.type === "product") {
        madeId = `assistant-${id}`;
        tx.set(db.collection("books").doc(madeId), { ...record.make.data, slug: `${slugOf(record.make.data.title)}-${id.slice(0, 5).toLowerCase()}`, categories: [], createdAt: at, updatedAt: at });
      } else {
        result = await writeLines(tx, record, { side: "to", expect: "from" });
        for (const one of result.writes) write(tx, one);
      }
      const status = !record.make && !result.done.length ? "proposed" : result.skipped.length ? "partly" : "done";
      if (status === "proposed") refuse("Everything on this plan has changed since it was made. Ask again.");
      const update = { status, appliedAt: at, applied: result.done, madeId, skipped: result.skipped, appliedBy: by, ...(kept ? { kept } : {}) };
      tx.update(ref, update);
      note(tx, record, `Assistant: ${record.summary}`, at, by);
      written = { ...record, ...update };
      return view(id, written);
    });
    return written?.action === "product.update" ? followPreorders(result, written) : result;
  }

  async function undo(id, by = "") {
    const before = (await readRecord(plainRead, id)).record;
    if (isPress(before)) refuse("That can't be undone.");
    if (before.request && before.status === "done") {
      let back;
      try { back = !!requests && await requests.withdraw(id); } catch { refuse("The inventory app couldn't be reached just now. Try again in a minute."); }
      if (!back) refuse("It was already answered in the inventory app. Change it there.");
    }
    if (["done", "partly"].includes(before.status) && before.action === "product.update") await nobodyWaits(plainRead.get, db, before.lines.filter((_, i) => before.applied.includes(i)), "from");
    let written = null;
    const result = await db.runTransaction(async (tx) => {
      written = null;
      const { ref, record } = await readRecord(tx, id);
      if (record.status === "undone") return view(id, record);
      if (record.status !== "done" && record.status !== "partly") refuse("There's nothing to undo.");
      const at = now().toISOString();
      let skipped = [];
      if (record.request) { /* taken back above */ } else if (makers[record.make?.type]) {
        skipped = await makers[record.make.type].undo({ db, tx, data: record.make.data, madeId: record.madeId, kept: record.kept || {}, deleted, at });
      } else if (record.make?.type === "rule") {
        const { rulesOf } = require("./assistantRules");
        const settingsRef = db.collection("adminSecrets").doc("assistant");
        const own = await tx.get(settingsRef);
        tx.set(settingsRef, { rules: rulesOf(own.exists ? own.data() : {}).filter((r) => r.id !== record.madeId) }, { merge: true });
      } else if (record.make) {
        const made = db.collection(record.make.type === "discount" ? "discounts" : "books").doc(record.madeId);
        const snap = await tx.get(made);
        if (snap.exists && record.make.type === "discount") tx.update(made, { isActive: false, updatedAt: at });
        else if (snap.exists && snap.data().status === "draft") tx.update(made, { status: "archived", updatedAt: at });
        else if (snap.exists) skipped = [{ product: record.make.data.title, label: "Draft", reason: "It has been published or archived since." }];
      } else {
        const result = await writeLines(tx, record, { side: "from", expect: "to", only: record.applied });
        for (const one of result.writes) write(tx, one);
        skipped = result.skipped;
      }
      const update = { status: "undone", undoneAt: at, skipped, undoneBy: by };
      tx.update(ref, update);
      note(tx, record, `Assistant, undone: ${record.summary}`, at, by);
      written = { ...record, ...update };
      return view(id, written);
    });
    return written?.action === "product.update" ? followPreorders(result, written) : result;
  }

  /** Whether a gift card this change made is already there (a press whose answer never came back). */
  const alreadyMade = async (id) => (await db.collection("giftCards").limit(1000).get()).docs.some((d) => String(d.data().note || "").includes(id));

  /**
   * The owner pressed a named button. Everything is worked out again from the shop as it stands: the same → claimed, so a
   * second press or tab gets nothing, and handed over as { act, args }. Anything moved → the card is redrawn and nothing
   * happens. Never called for the owner by anything else.
   */
  async function press(id, { choice = null, words } = {}, by = "") {
    const before = (await readRecord(plainRead, id)).record;
    if (!isPress(before)) refuse("That change has no button of its own.");
    if (!["proposed", "unsure"].includes(standing(before))) refuse(standing(before) === "done" ? "That was already done." : standing(before) === "pressing" ? "That is being done right now." : "That was already answered.");
    if (now().toISOString() > before.expiresAt) refuse("That is more than a week old. Ask again.");
    const data = before.make.data;
    if (data.once && standing(before) === "unsure" && (await alreadyMade(id))) return { change: await settle(id, { ok: true }, by), stopped: "It had gone through after all, so nothing was done twice." };
    const get = plainRead.get;
    const plan = await ACTIONS[before.action].plan({ db, get, now: now(), refuse, links: await stockLinks(get), requests }, data.again);
    const said = data.edit ? text(words ?? data.edit.value, data.edit.max) : "";
    if (plan.press.held !== data.held) {
      const fresh = { people: plan.people || [], make: { type: "press", data: plain({ ...plan.press, ...(data.edit ? { edit: { ...data.edit, value: said || data.edit.value } } : {}) }) }, summary: ACTIONS[before.action].summary(plan), says: plan.says.map(([label, words]) => ({ label, text: words })), warn: plan.warn || "", status: "proposed", problem: "" };
      const change = await db.runTransaction(async (tx) => {
        const { ref, record } = await readRecord(tx, id);
        if (!["proposed", "unsure"].includes(standing(record))) refuse("That was already answered.");
        tx.update(ref, fresh);
        return view(id, { ...record, ...fresh });
      });
      return { change, stopped: "Something about it changed since this was prepared, so nothing was done. This is how it stands now." };
    }
    if (data.edit?.must && said !== data.edit.must) refuse(`Type ${data.edit.must} first.`);
    if (data.edit && !said) refuse(`Write ${data.edit.label.toLowerCase()} first.`);
    const gap = said.match(/\[[^[\]\n]{2,80}\]/);
    if (gap) refuse(`Fill in ${gap[0]} first.`);
    if (data.takes && choice?.file !== true) refuse("Choose the file first.");
    const picked = data.choose === "postage" ? { shipmentId: text(choice?.shipmentId, 200), rateId: text(choice?.rateId, 200) } : null;
    if (picked && !(picked.shipmentId && picked.rateId)) refuse("Pick one of the prices first.");
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (!["proposed", "unsure"].includes(standing(record))) refuse("That was already answered.");
      const at = now().toISOString();
      const update = { status: "pressing", pressedAt: at, pressedBy: by, problem: "", ...(data.edit ? { make: { ...record.make, data: { ...record.make.data, edit: { ...data.edit, value: said } } } } : {}) };
      tx.update(ref, update);
      note(tx, record, `Assistant, button pressed: ${record.summary}`, at, by);
      return { change: view(id, { ...record, ...update }), act: data.act, args: { ...data.args, ...(data.edit ? { words: said } : {}), ...(picked || {}), ...(data.once ? { mark: `From the Assistant (${id})` } : {}) } };
    });
  }
  /** How a press ended, as the browser saw it. */
  const pressed = (id, { ok, sure, problem }, by) => settle(id, { ok: ok === true, sure: sure === true, problem: text(problem, 400) }, by);
  async function settle(id, { ok, sure = true, problem = "" }, by) {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (!isPress(record)) refuse("That change has no button of its own.");
      if (record.status === "done" || !["pressing", "unsure"].includes(record.status)) return view(id, record);
      const at = now().toISOString();
      const update = ok ? { status: "done", appliedAt: at, appliedBy: by, problem: "" } : { status: sure ? "proposed" : "unsure", problem };
      tx.update(ref, update);
      if (!ok) note(tx, record, `Assistant, ${sure ? "not done" : "not known whether it was done"}: ${record.summary}`, at, by);
      return view(id, { ...record, ...update });
    });
  }

  async function dismiss(id) {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (!["proposed", "unsure"].includes(standing(record))) refuse("That change was already answered.");
      tx.update(ref, { status: "dismissed" });
      return view(id, { ...record, status: "dismissed" });
    });
  }

  /**
   * The owner's own words in place of a draft's, before the yes. `words` = null leaves that one out. Only words can be
   * changed this way, never a price, a stock count or a request.
   */
  async function reword(id, { productId, field, words }) {
    return db.runTransaction(async (tx) => {
      const { ref, record } = await readRecord(tx, id);
      if (record.status !== "proposed") refuse("That change was already answered.");
      const at = record.action === "product.update" && Object.hasOwn(WORDS, String(field)) ? record.lines.findIndex((l) => l.productId === productId && l.field === field) : -1;
      if (at < 0) refuse("Those words can't be changed here.");
      const [label, max] = WORDS[field];
      const next = words === null ? null : text(words, max);
      if (next === "") refuse(`Write the ${label.toLowerCase()}, or leave it out.`);
      const lines = next === null ? record.lines.filter((_, i) => i !== at) : record.lines.map((l, i) => (i === at ? { ...l, to: next } : l));
      if (!lines.length) refuse("That is all there is in this one. Say No to it instead.");
      const summary = updateSummary({ lines });
      tx.update(ref, { lines, summary });
      return view(id, { ...record, lines, summary });
    });
  }

  /** A plan made again takes the place of the one before: its parts still waiting for a yes are let go. Returns their ids. */
  async function replaceJob(key) {
    const snap = await records().orderBy("createdAt", "desc").limit(LIST_LIMIT).get();
    const old = snap.docs.filter((d) => d.data().status === "proposed" && d.data().job?.key === key).map((d) => d.id);
    for (const id of old) await dismiss(id).catch((err) => { if (!(err instanceof Refused)) throw err; });
    return old;
  }

  async function list() {
    const snap = await records().orderBy("createdAt", "desc").limit(LIST_LIMIT).get();
    const at = now().toISOString();
    const changes = snap.docs
      .map((d) => view(d.id, d.data()))
      .filter((c) => c.status !== "dismissed" && !(c.status === "proposed" && at > c.expiresAt));
    // What the inventory app made of the requests it was sent.
    const sent = changes.filter((c) => c.action === "inventory.request" && c.status === "done");
    const answers = requests && sent.length ? await requests.answers(sent.map((c) => c.id)) : {};
    return changes.map((c) => (answers[c.id] ? { ...c, answer: answers[c.id] } : c));
  }

  /** These changes as they stand now, whatever became of them (the record). */
  async function many(ids) {
    const wanted = [...new Set(ids.filter(isId))].slice(0, 200);
    if (!wanted.length) return [];
    const snaps = await db.getAll(...wanted.map((id) => records().doc(id)));
    return snaps.filter((s) => s.exists).map((s) => view(s.id, s.data()));
  }

  return { propose, outline, rehearse, apply, undo, press, pressed, dismiss, reword, replaceJob, list, many };
}

/**
 * A prepared change as the AI may read it back: no quiet lines, and of a customer's own details only that they change.
 * The owner reads those on the card.
 */
const linesForAi = (change) => change.changes.filter((l) => !l.quiet).slice(0, 40).map(({ productId, product, label, from, to, shown, secret }) => (secret
  ? { about: product.startsWith("Order ") ? product : "this customer", label, changes: "shown to the owner on the card, not to you" }
  : { [productId || !shown ? "book" : "about"]: product, label, from: shown ? shown.from : from, to: shown ? shown.to : to }));

module.exports = { createAssistantActions, linesForAi, Refused, ACTION_NAMES: Object.keys(ACTIONS), PRESS_NAMES: Object.keys(presses) };
