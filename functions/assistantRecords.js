// The Assistant's changes to everything on the website that isn't a book's own details: collections, artist pages, reviews,
// notes on orders, discount codes that already exist, and drafts of page text. (Overnight plan approved 23 December 2026,
// step 1; docs/agent-notes/assistant.md.) They are planned here and made by assistantActions.js, with the same promise as
// the rest: old beside new, a yes, checked again, and an Undo.
//
//   collection.books  { collection, add?: [bookId], remove?: [bookId] }
//   collection.make   { name, description?, productIds? }   made out of the menu: the owner shows it there in Studio
//   artist.update     { name, bio }          the words about someone, kept on the books they made alone (artistPages.mjs)
//   reviews.update    { items: [{ reviewId, status?: "approved"|"rejected", reply?, pinned? }] }
//   order.note        { order, note }        for the owner only; the order itself is never written
//   discount.update   { code, on?, value?, startDate?, expiryDate?, usageLimit? }
//   page.draft        { title, text, pageId?, searchTitle?, searchDescription? }   never published: a page shoppers can
//                     see gets a second, hidden copy with the new words
"use strict";
const { websiteOrderNumber } = require("./inventoryLink");

const SHOP_COLLECTIONS = ["PUBLICATIONS", "EPHEMERA", "IMPRINT", "OUT OF PRINT"]; // features/site/constants.ts CATEGORIES
const EVERY_BOOK = "PUBLICATIONS";
const GROUP_CREDIT = /^(various|vari[eo]?\b|aa\.?\s*vv\.?|autori vari|artisti vari|multiple|anthology|collection of\b|collective\b)|\s[x×]\s|\bartists$/i;
const HOLDS_MORE = /<(?:img|iframe|video|audio|figure|picture|table|form|style|script|svg|button)\b/i;
const MAX_ORDERS = 500;

const fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const strings = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === "string") : []);
const escapeHtml = (words) => words.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The people a book names, by the shop's own rule (merchantFeed.mjs creatorNames; assistantRecords.test.js checks they agree). */
function creatorsOf(book) {
  const credit = String(book?.subtitle || "").replace(/\s+/g, " ").trim() || String(book?.authorName || "").replace(/\s+/g, " ").trim();
  if (!credit || GROUP_CREDIT.test(credit)) return [];
  return [...new Set(credit.split(/\s*(?:,|;|&|\s\+\s|\sand\s)\s*/i).map((n) => n.trim()).filter((n) => n.length > 1))].slice(0, 10);
}

/** The shop's collections, each with an id and every name it answers to. */
function collectionsOf(settings) {
  const stored = settings?.design?.categories;
  return (Array.isArray(stored) ? stored : SHOP_COLLECTIONS).map((c, i) => {
    const own = typeof c === "string" ? { name: c } : c || {};
    return { ...own, id: own.id || `cat-${i}`, names: [own.name, ...strings(own.aliases)].filter(Boolean) };
  }).filter((c) => c.name);
}
const inCollection = (book, { names }) => [...strings(book.categories), ...strings(book.genres)].some((tag) => names.includes(tag));

/** "## A heading", "- a line in a list" and paragraphs, as the page editor keeps them. */
function pageHtml(words) {
  const out = [];
  let list = [];
  const endList = () => { if (list.length) out.push(`<ul>${list.map((l) => `<li>${l}</li>`).join("")}</ul>`); list = []; };
  for (const raw of String(words || "").split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    const item = /^[-*•]\s+(.+)$/.exec(line), heading = /^#{1,4}\s+(.+)$/.exec(line);
    if (item) { list.push(escapeHtml(item[1])); continue; }
    endList();
    out.push(heading ? `<h2>${escapeHtml(heading[1])}</h2>` : `<p>${escapeHtml(line)}</p>`);
  }
  endList();
  return out.join("");
}
/** A page's body as plain words, for the AI and for telling two versions apart. */
const pageWords = (html) => String(html || "").replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ")
  .replace(/<h[1-6][^>]*>/gi, "\n## ").replace(/<li[^>]*>/gi, "\n- ").replace(/<\/(?:p|div|h[1-6]|li|ul|ol|blockquote)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&")
  .replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").trim();

/** A review's words with contact details taken out: safe to show the AI. The reviewer's name is never part of it. */
const reviewWords = (review) => require("./assistantReply").withoutDetails([review.title, review.body].map((w) => String(w || "").trim()).filter(Boolean).join(". "), review.authorName).slice(0, 700);

/** Finds an order by its number, or by the buyer's name as the owner typed it. The name never leaves the server. */
function matchOrder(rows, said) {
  const key = String(said || "").trim().replace(/^order\s+/i, "").replace(/^#/, "").replace(/^web-/i, "").toLowerCase();
  if (key.length < 2) return [];
  const exact = rows.filter(({ id }) => id.toLowerCase() === key);
  if (exact.length) return exact;
  const byNumber = key.length >= 4 ? rows.filter(({ id }) => id.toLowerCase().startsWith(key) || id.toLowerCase().endsWith(key)) : [];
  if (byNumber.length) return byNumber;
  return rows.filter(({ data }) => { const name = fold(data.customer?.name); return name && (name === fold(key) || name.split(" ").includes(fold(key))); });
}

/** `kit` = assistantActions.js's own helpers, so a refusal, a price and a date mean the same everywhere. */
function recordActions({ refuse, text, isId, same, lineFor, readProduct, period, money, slugOf }) {
  const settingsOf = async (db, get) => { const snap = await get(db.collection("settings").doc("website")); return snap.exists ? snap.data() || {} : {}; };
  const line = (at, data, field, to, label, product, extra = {}) => ({ at, productId: "", variantId: "", field, from: data[field] ?? null, to, label, product, ...extra });
  const count_ = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  function findCollection(all, name) {
    const wanted = fold(name);
    if (!wanted) refuse("Give the collection's name.");
    const found = all.find((c) => c.names.some((n) => fold(n) === wanted)) || all.find((c) => c.names.some((n) => fold(n).replace(/s$/, "") === wanted.replace(/s$/, "")));
    if (!found) refuse(`There's no collection called ${text(name, 60)}. The shop has ${all.map((c) => c.name).join(", ")}.`);
    if (found.names.includes(EVERY_BOOK)) refuse(`${found.name} holds every book by itself, so nothing needs adding or taking out.`);
    return found;
  }

  async function planCollectionBooks({ db, get }, request) {
    const collection = findCollection(collectionsOf(await settingsOf(db, get)), request.collection);
    const add = [...new Set(strings(request.add))], remove = [...new Set(strings(request.remove))];
    if (!add.length && !remove.length) refuse("Say which books.");
    if (add.length + remove.length > 100) refuse("Choose up to 100 books at a time.");
    if (add.some((id) => remove.includes(id))) refuse("The same book is both added and taken out.");
    const lines = [];
    for (const id of [...add, ...remove]) {
      const book = await readProduct(get, db, id);
      const inside = inCollection(book, collection), adding = add.includes(id);
      if (inside === adding) continue;
      if (adding) { lines.push(lineFor(book, id, "", "categories", [...strings(book.categories), collection.name])); continue; }
      for (const field of ["categories", "genres"]) {
        const kept = strings(book[field]).filter((tag) => !collection.names.includes(tag));
        if (kept.length !== strings(book[field]).length) lines.push(lineFor(book, id, "", field, kept));
      }
    }
    if (!lines.length) refuse(add.length ? `Already in ${collection.name}.` : `Not in ${collection.name} now.`);
    return { lines, name: collection.name, adding: !remove.length ? "Add" : !add.length ? "Take" : "" };
  }
  const collectionSummary = ({ lines, name, adding }) => {
    const names = [...new Set(lines.map((l) => l.product))];
    const books = names.length === 1 ? names[0] : `${names.length} books`;
    return adding === "Add" ? `Add ${books} to ${name}` : adding === "Take" ? `Take ${books} out of ${name}` : `Change which books are in ${name}`;
  };

  async function planCollectionMake({ db, get }, request) {
    const name = text(request.name, 60);
    if (!name) refuse("Give the collection's name.");
    const all = collectionsOf(await settingsOf(db, get));
    if (all.some((c) => c.names.some((n) => fold(n) === fold(name)))) refuse(`There's already a collection called ${name}.`);
    const books = [];
    for (const id of [...new Set(strings(request.productIds))].slice(0, 100)) books.push({ id, title: text((await readProduct(get, db, id)).title, 200) });
    return { lines: [], make: { type: "collection", data: { name, description: text(request.description, 600), books } } };
  }

  async function planArtist({ db }, request) {
    const name = text(request.name, 120), bio = text(request.bio, 4000);
    if (!name) refuse("Say whose page.");
    if (!bio) refuse("Give the words about them.");
    const rows = (await db.collection("books").limit(400).get()).docs.map((d) => [d.id, d.data()]).filter(([, b]) => b.status !== "archived" && b.productType !== "giftCard");
    const theirs = rows.filter(([, b]) => creatorsOf(b).some((n) => fold(n) === fold(name)));
    if (!theirs.length) refuse(`No book on the website names ${name} as its author.`);
    // Words on a book they made alone describe them; a shared book's words may be about someone else.
    const alone = theirs.filter(([, b]) => creatorsOf(b).length === 1);
    const from = alone.length ? alone : theirs.slice(0, 1);
    const shown = from.map(([, b]) => text(b.artistBio, 10000)).find(Boolean) || "";
    const lines = from.filter(([, b]) => { const own = text(b.artistBio, 10000); return !own || own === shown; })
      .map(([id, b]) => lineFor(b, id, "", "artistBio", bio)).filter((l) => !same(l.from, l.to));
    return { lines, name: creatorsOf(from[0][1]).find((n) => fold(n) === fold(name)) };
  }

  async function boughtIt(db, get, id, review) {
    const contact = await get(db.collection("reviewContacts").doc(id));
    const email = String((contact.exists ? contact.data().email : "") || review.email || "").trim().toLowerCase();
    if (!email) return false;
    const orders = (await get(db.collection("orders").where("customer.email", "==", email))).docs.map((d) => d.data());
    return orders.some((o) => o.isTest !== true && o.paymentStatus === "paid" && (Array.isArray(o.items) ? o.items : [])
      .some((i) => i && (i.id === review.bookId || (Array.isArray(i.components) ? i.components : []).some((p) => p?.id === review.bookId))));
  }
  async function planReviews({ db, get, now }, request) {
    const items = Array.isArray(request.items) ? request.items : [];
    if (!items.length || items.length > 50) refuse("Choose between 1 and 50 reviews.");
    const lines = [], seen = new Set();
    for (const item of items) {
      const id = text(item?.reviewId, 128);
      if (!isId(id) || seen.has(id)) refuse("Say which review.");
      seen.add(id);
      const snap = await get(db.collection("reviews").doc(id));
      if (!snap.exists) refuse("That review isn't there any more.");
      const review = snap.data();
      const about = await get(db.collection("books").doc(isId(String(review.bookId || "")) ? review.bookId : "none"));
      const stars = Math.round(Number(review.rating)) || 0;
      const product = `${text(about.exists ? about.data().title : "A book", 200)}, ${count_(stars, "star")}`;
      const push = (field, to, label, extra) => { const l = line(`reviews/${id}`, review, field, to, label, product, { quote: reviewWords(review), ...extra }); if (!same(l.from, l.to)) lines.push(l); };
      if (item.status !== undefined) {
        if (!["approved", "rejected"].includes(item.status)) refuse("A review can be approved, or kept off the website.");
        push("status", item.status, item.status === "approved" ? "Approve" : "Keep off the website");
        if (item.status === "approved" && review.verified !== true && await boughtIt(db, get, id, review)) push("verified", true, "Verified purchase");
      }
      if (item.reply !== undefined) {
        const reply = text(item.reply, 1000);
        if (!reply) refuse("Give the words of the reply.");
        push("reply", { body: reply, at: now.toISOString() }, "Reply");
      }
      if (item.pinned !== undefined) push("featured", item.pinned === true, item.pinned === true ? "Pin to the top" : "Unpin");
    }
    return { lines };
  }
  function reviewsSummary({ lines }) {
    const of = (field) => lines.filter((l) => l.field === field);
    const approved = of("status").filter((l) => l.to === "approved").length, rejected = of("status").length - approved;
    const one = new Set(lines.map((l) => l.at)).size === 1 ? `the review of ${lines[0].product.replace(/, \d+ stars?$/, "")}` : "";
    if (approved && !rejected) return one ? `Approve ${one}` : `Approve ${approved} reviews`;
    if (rejected && !approved) return one ? `Keep ${one} off the website` : `Keep ${rejected} reviews off the website`;
    if (approved) return `Answer ${approved + rejected} reviews`;
    if (of("reply").length) return one ? `Reply to ${one}` : `Reply to ${of("reply").length} reviews`;
    return lines[0].to ? `Pin ${one || "reviews"} to the top` : `Unpin ${one || "reviews"}`;
  }

  async function planOrderNote({ db, get }, request) {
    const note = text(request.note, 2000);
    if (!note) refuse("Give the words of the note.");
    const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS).select("customer.name", "createdAt", "total"));
    const found = matchOrder(snap.docs.map((d) => ({ id: d.id, data: d.data() })), request.order);
    if (!found.length) refuse("I can't find that order. Give its number, or the buyer's name.");
    if (found.length > 1) refuse(`More than one order fits: ${found.slice(0, 5).map(({ id, data }) => `${websiteOrderNumber(id)} from ${String(data.createdAt || "").slice(0, 10)}`).join(", ")}. Say which number.`);
    return { lines: [], make: { type: "orderNote", data: { orderId: found[0].id, number: websiteOrderNumber(found[0].id), note } } };
  }

  async function planCodeChange({ db, get, now }, request) {
    const wanted = fold(request.code);
    if (!wanted) refuse("Say which code.");
    const rows = (await get(db.collection("discounts").limit(300))).docs.map((d) => [d.id, d.data()]);
    const found = rows.filter(([, d]) => fold(d.code || d.title) === wanted);
    if (!found.length) refuse(`There's no code called ${text(request.code, 40)}.`);
    const [id, discount] = found.find(([, d]) => (d.isActive ?? d.active) !== false) || found[0];
    const name = text(discount.code || discount.title, 60);
    const current = { ...discount, isActive: (discount.isActive ?? discount.active) !== false };
    const lines = [];
    const push = (field, to, label, extra = {}) => { const l = line(`discounts/${id}`, current, field, to, label, name, extra); if (!same(l.from, l.to) && !(l.from === null && l.to === "")) lines.push(l); };
    if (request.value !== undefined) {
      if (!["percentage", "fixed"].includes(discount.type)) refuse(`${name} isn't a plain percentage or amount off. Change it in Discounts.`);
      const value = money(request.value);
      if (!(value > 0) || (discount.type === "percentage" && value > 100)) refuse("Give a discount above 0, and no more than 100 percent.");
      push("value", value, "Takes off", { kind: discount.type });
    }
    if (request.startDate !== undefined || request.expiryDate !== undefined) {
      const { start, end } = period(request.startDate ?? "", request.expiryDate ?? "", now);
      const first = request.startDate !== undefined ? start : String(discount.startDate || "").slice(0, 10), last = request.expiryDate !== undefined ? end : String(discount.expiryDate || "").slice(0, 10);
      if (first && last && last < first) refuse("The end date must be on or after the start date.");
      if (request.startDate !== undefined) push("startDate", start || null, "Starts");
      if (request.expiryDate !== undefined) push("expiryDate", end || null, "Ends");
    }
    if (request.usageLimit !== undefined) {
      const limit = request.usageLimit === null || request.usageLimit === 0 ? null : Number(request.usageLimit);
      if (limit !== null && !(Number.isInteger(limit) && limit >= 1)) refuse("Use a whole-number limit of at least 1.");
      if (limit !== null && limit <= (Number(discount.usageCount) || 0)) refuse(`${name} was already used ${count_(Number(discount.usageCount), "time")}. Give a higher limit, or switch it off.`);
      push("usageLimit", limit, "Can be used");
    }
    if (request.on !== undefined) {
      const { shopDate } = require("./shared/preorder");
      const ends = request.expiryDate !== undefined ? "" : String(discount.expiryDate || "").slice(0, 10);
      if (request.on === true && ends && ends < shopDate(now)) refuse(`${name} ended on ${ends}. Give it a new end date as well.`);
      push("isActive", request.on === true, "Working");
    }
    return { lines, name };
  }
  function codeSummary({ lines, name }) {
    const on = lines.find((l) => l.field === "isActive");
    if (on) return on.to ? `Switch the code ${name} back on` : `End the code ${name}`;
    return lines.length === 1 && lines[0].field === "expiryDate" ? `New end date for the code ${name}` : `Change the code ${name}`;
  }

  async function planPage({ db, get }, request) {
    const words = text(request.text, 20000);
    const search = { ...(text(request.searchTitle, 120) ? { seoTitle: text(request.searchTitle, 120) } : {}), ...(text(request.searchDescription, 320) ? { metaDescription: text(request.searchDescription, 320) } : {}) };
    if (!words) refuse("Give the words of the page.");
    const body = pageHtml(words);
    const id = text(request.pageId, 128);
    let copyOf = "";
    let title = text(request.title, 120);
    if (id) {
      const snap = await get(db.collection("pages").doc(isId(id) ? id : "none"));
      if (!snap.exists) refuse("There's no such page.");
      const page = snap.data(), name = text(page.title, 120);
      if (page.status !== "published" && !HOLDS_MORE.test(page.body || "")) {
        const fields = { ...(title ? { title } : {}), body, ...search };
        const LABEL = { title: "Name", body: "Words", seoTitle: "Search title", metaDescription: "Search description" };
        return { lines: Object.entries(fields).map(([f, to]) => line(`pages/${id}`, page, f, to, LABEL[f], name)).filter((l) => !same(l.from, l.to)), name };
      }
      copyOf = name;
      title = `${title || name}, new words`;
    }
    if (!title) refuse("Give the page's name.");
    return { lines: [], make: { type: "page", data: { title, body, ...search, ...(copyOf ? { copyOf } : {}) } } };
  }

  const gone = "It has been changed since.";
  /** How each new thing is made and unmade. Every read comes before the first write. `undo` returns what was left alone. */
  const makers = {
    orderNote: {
      async apply({ db, tx, data, madeId, at }) {
        const ref = db.collection("order-operations").doc(data.orderId);
        const snap = await tx.get(ref);
        const own = snap.exists ? snap.data() || {} : {};
        tx.set(ref, { ...own, activity: [...(Array.isArray(own.activity) ? own.activity : []), { type: "note", message: data.note, createdAt: at, id: madeId }] });
      },
      async undo({ db, tx, data, madeId }) {
        const ref = db.collection("order-operations").doc(data.orderId);
        const snap = await tx.get(ref);
        if (snap.exists) tx.set(ref, { ...snap.data(), activity: (snap.data().activity || []).filter((a) => a?.id !== madeId) });
        return [];
      },
    },
    page: {
      async apply({ db, tx, data, madeId, at }) {
        const all = (await tx.get(db.collection("pages").limit(300))).docs.map((d) => d.data());
        const base = slugOf(data.title);
        const slug = all.some((p) => p.slug === base) ? `${base}-${madeId.slice(-5).toLowerCase()}` : base;
        const { copyOf, ...page } = data;
        tx.set(db.collection("pages").doc(madeId), { ...page, slug, status: "draft", showInNav: false, showInFooter: false, order: Math.max(0, ...all.map((p) => Number(p.order) || 0)) + 1, createdAt: at, updatedAt: at });
      },
      /** Only its own untouched draft goes; the words stay in this change's record. */
      async undo({ db, tx, data, madeId }) {
        const ref = db.collection("pages").doc(madeId);
        const snap = await tx.get(ref);
        if (!snap.exists) return [];
        if (snap.data().status !== "draft" || snap.data().body !== data.body) return [{ product: data.title, label: "Page", reason: gone }];
        tx.delete(ref);
        return [];
      },
    },
    collection: {
      async apply({ db, tx, data, madeId, at }) {
        const [live, draft] = await collectionLists(db, tx);
        if (live.list.some((c) => fold(typeof c === "string" ? c : c?.name) === fold(data.name))) refuse(`There's already a collection called ${data.name}.`);
        const books = await booksOf(db, tx, data.books);
        const made = { id: madeId, name: data.name, description: data.description, showInNav: false };
        writeLists(tx, live, draft, (list) => [...list, made], at);
        for (const { ref, book } of books) if (!strings(book.categories).includes(data.name)) tx.update(ref, { categories: [...strings(book.categories), data.name], updatedAt: at });
      },
      async undo({ db, tx, data, madeId, at }) {
        const [live, draft] = await collectionLists(db, tx);
        const mine = live.list.find((c) => c?.id === madeId);
        if (!mine) return [];
        if (mine.name !== data.name) return [{ product: data.name, label: "Collection", reason: gone }];
        const others = (await tx.get(db.collection("books").where("categories", "array-contains", data.name))).docs.filter((d) => !data.books.some((b) => b.id === d.id));
        if (others.length) return [{ product: data.name, label: "Collection", reason: "Other books have been added to it since." }];
        const books = await booksOf(db, tx, data.books);
        writeLists(tx, live, draft, (list) => list.filter((c) => c?.id !== madeId), at);
        for (const { ref, book } of books) if (strings(book.categories).includes(data.name)) tx.update(ref, { categories: strings(book.categories).filter((t) => t !== data.name), updatedAt: at });
        return [];
      },
    },
  };
  async function booksOf(db, tx, books) {
    const out = [];
    for (const { id } of books) { const ref = db.collection("books").doc(id); const snap = await tx.get(ref); if (snap.exists) out.push({ ref, book: snap.data() }); }
    return out;
  }
  /** The live list, and Studio's working copy of it: both, or the next Publish would take the new one away again. */
  async function collectionLists(db, tx) {
    const liveRef = db.collection("settings").doc("website"), draftRef = db.collection("themes").doc("workspace");
    const live = await tx.get(liveRef), draft = await tx.get(draftRef);
    const own = live.exists ? live.data()?.design?.categories : null;
    const list = Array.isArray(own) ? own : [...SHOP_COLLECTIONS];
    return [{ ref: liveRef, list }, draft.exists ? { ref: draftRef, rev: Number(draft.data().rev) || 0, list: Array.isArray(draft.data().draft?.categories) ? draft.data().draft.categories : list } : null];
  }
  function writeLists(tx, live, draft, change, at) {
    tx.set(live.ref, { design: { categories: change(live.list) } }, { mergeFields: ["design.categories"] });
    if (draft) tx.set(draft.ref, { draft: { categories: change(draft.list) }, rev: draft.rev + 1, updatedAt: at, tabId: "assistant", action: "field" }, { mergeFields: ["draft.categories", "rev", "updatedAt", "tabId", "action"] });
  }

  return {
    makers,
    actions: {
      "collection.books": { plan: planCollectionBooks, together: true, summary: collectionSummary },
      "collection.make": { plan: planCollectionMake, summary: (p) => `Make the collection ${p.make.data.name}` },
      "artist.update": { plan: planArtist, summary: (p) => `New words about ${p.name}` },
      "reviews.update": { plan: planReviews, together: true, summary: reviewsSummary },
      "order.note": { plan: planOrderNote, log: "orders", summary: (p) => `Add a note to order ${p.make.data.number}` },
      "discount.update": { plan: planCodeChange, log: "campaigns", together: true, summary: codeSummary },
      "page.draft": { plan: planPage, log: "settings", summary: (p) => (p.make ? (p.make.data.copyOf ? `Draft new words for the page ${p.make.data.copyOf}` : `Draft the page ${p.make.data.title}`) : `New words for the draft page ${p.name}`) },
    },
  };
}

module.exports = { recordActions, creatorsOf, collectionsOf, inCollection, pageHtml, pageWords, reviewWords, matchOrder };
