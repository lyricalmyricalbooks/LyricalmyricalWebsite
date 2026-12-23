// Every detail of a book page the Assistant may change besides its words, price and stock count (those are in
// assistantActions.js): what the owner's words may say, how each value is checked and kept, and how it reads on the
// card. Same promise as the rest: old beside new, a yes, checked again, an Undo. (Plan of 23 December 2026, step 1.)
//
// Never here: publishing or hiding a book, its photos and files, its web address. "Coming soon" may be switched off
// only while nobody waits for the email that goes out when it is (waitingFor below).
"use strict";
const { parseWeightGrams } = require("./shared/weightGrams");

const PRIVATE = (id) => `books/${id}/private/admin`; // src/app/admin/bookPrivate.ts: shoppers can't read it
const FORMATS = ["Paperback", "Hardcover", "Special Edition", "Box Set", "Zine", "E-book (PDF)", "E-book (EPUB)", "Audiobook"]; // BookEditor.tsx
const DIGITAL = /e-?book|audiobook/i;
const MAX_TAGS = 40;

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const strings = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === "string") : []);
const editionsOf = (book) => (Array.isArray(book.variants) ? book.variants.filter(Boolean) : []);
const isBoxSet = (book) => Array.isArray(book.bundleItems) && book.bundleItems.length > 0;
const isDigital = (book) => DIGITAL.test(String(book.format || ""));

/** The check digit of an ISBN-10 or ISBN-13 (same rule as validIsbn in src/app/admin/catalogImport.ts). */
function validIsbn(value) {
  const d = String(value || "").replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{13}$/.test(d)) return [...d].reduce((t, c, i) => t + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  if (/^\d{9}[\dX]$/.test(d)) return [...d].reduce((t, c, i) => t + (c === "X" ? 10 : Number(c)) * (10 - i), 0) % 11 === 0;
  return false;
}

/** A publication date as the book page keeps it: "2024", "2024-05" or "2024-05-14"; null when it isn't one. */
function publishDay(raw) {
  const m = String(raw ?? "").trim().match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!m) return null;
  const [year, month, day] = m.slice(1).map((n) => (n === undefined ? 0 : Number(n)));
  if (year < 1400 || year > 2200 || (m[2] !== undefined && (month < 1 || month > 12))) return null;
  if (m[3] !== undefined && (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate())) return null;
  return [m[1], m[2] && String(month).padStart(2, "0"), m[3] && String(day).padStart(2, "0")].filter(Boolean).join("-");
}

/** "450", "450 g", "0.45 kg", "1 lb" → what the shipping sums read ("450 g"). "" clears it; null when unreadable. */
function weightText(raw) {
  const said = String(raw ?? "").trim().toLowerCase().replace(/\bgrams?\b/, "g").replace(/\bkilos?\b|\bkilograms?\b/, "kg").replace(/\bpounds?\b/, "lb").replace(/\bounces?\b/, "oz");
  if (!said) return "";
  const grams = parseWeightGrams(said);
  if (!grams || grams <= 0 || grams > 100000) return null;
  return `${Math.round(grams)} g`;
}

const yesNo = (value) => (value === true ? "Yes" : "No");
const listed = (value) => (strings(value).length ? value.join(", ") : "None");
const plain = (value) => (value === null || value === undefined || value === "" ? "None" : String(value));

/** `refuse` = the Assistant's own way of saying no in plain words. */
function bookFields({ refuse, lineFor, money, count }) {
  const words = (field, label, max, { empty = true } = {}) => ({ field, label, read: (raw, { name }) => { const v = text(raw, max); if (!v && !empty) refuse(`Give the ${label.toLowerCase()} for ${name}.`); return v; } });
  const flag = (field, label, over = {}) => ({ field, label, show: yesNo, was: (v) => v === true, read: (raw) => raw === true, ...over });
  const notGift = ({ book, name }, what) => { if (book.productType === "giftCard") refuse(`${name} is a gift card, so ${what} doesn't apply.`); };

  // What the AI may put in `set`, in the order the card shows it.
  const FIELDS = {
    author: words("subtitle", "Author", 200),
    isbn: { field: "isbn", label: "ISBN", edition: true, read: (raw, { name }) => {
      const v = text(raw, 40);
      if (v && !validIsbn(v)) refuse(`${v} isn't a valid ISBN for ${name}: check the digits.`);
      return v;
    } },
    barcode: words("barcode", "Barcode", 40),
    sku: { ...words("sku", "Stock code (SKU)", 80), edition: true },
    format: { field: "format", label: "Format", read: (raw, { book, name }) => {
      const v = FORMATS.find((f) => fold(f) === fold(raw)) || refuse(`Give the format as one of these: ${FORMATS.join(", ")}.`);
      if (DIGITAL.test(v) && !isDigital(book)) refuse(`${name} needs its file before it can be a download. Upload it on the book's page first.`);
      return v;
    } },
    size: words("dimensions", "Size", 60),
    weight: { field: "weight", label: "Weight", edition: true, read: (raw, ctx) => { notGift(ctx, "a weight"); return weightText(raw) ?? refuse("Give the weight in grams or kilos, such as 450 g."); } },
    pages: { field: "pageCount", label: "Pages", read: (raw) => { const n = Number(raw); return Number.isInteger(n) && n >= 0 && n <= 20000 ? n : refuse("Give the pages as a whole number."); } },
    language: words("language", "Language", 60),
    publisher: words("publisher", "Publisher", 120),
    editionText: words("edition", "Edition", 80),
    publicationDate: { field: "publishDate", label: "Publication date", read: (raw) => (text(raw, 20) ? publishDay(raw) ?? refuse("Give the publication date as a year, or as year-month-day.") : "") },
    featured: flag("isFeatured", "Featured"),
    preorder: flag("preorder", "Takes pre-orders", { read: (raw, ctx) => { notGift(ctx, "a pre-order"); return raw === true; } }),
    comingSoon: flag("comingSoon", "Shown as coming soon", { read: (raw, ctx) => { notGift(ctx, "coming soon"); return raw === true; } }),
    countStock: flag("trackInventory", "Stock is counted", { read: (raw, { linkedHere, name, book }) => {
      if (raw !== true && linkedHere) refuse(`${name}'s stock comes from the inventory app, so it has to be counted.`);
      if (isBoxSet(book)) refuse(`${name} is a box set: its stock comes from the books inside it.`);
      return raw === true;
    } }),
    sellWhenSoldOut: flag("allowBackorder", "Sold when out of stock", { read: (raw, { book, name, set }) => {
      if (raw === true && book.trackInventory !== true && set.countStock !== true) refuse(`The shop doesn't count stock for ${name}, so it never sells out.`);
      return raw === true;
    } }),
    chargeTax: flag("chargeTax", "Sales tax added at checkout", { was: (v) => v !== false }),
    customsDescription: words("customsDescription", "Customs description", 120),
    tariffCode: { field: "hsTariffNumber", label: "Customs code", read: (raw) => { const v = text(raw, 20); return !v || /^\d{4}(?:[.\s-]?\d{2}){0,3}$/.test(v) ? v : refuse("A customs code is 4 to 10 digits, like 4901.99."); } },
    printedIn: { field: "customsOriginCountry", label: "Printed in", read: (raw) => { const v = text(raw, 2).toUpperCase(); return !v || (/^[A-Z]{2}$/.test(v) && text(raw, 3).length === 2) ? v : refuse("Give the country as its 2-letter code, such as CA."); } },
  };
  /** The set of shipping rates the owner means: its whole name, or enough of its words that no other set has them all. */
  function ratesCalled(all, said) {
    const words = fold(said).split(" ").filter((w) => w && !["the", "rate", "rates", "shipping", "profile"].includes(w));
    const close = words.length ? all.filter((p) => { const own = fold(p.name).split(" "); return words.every((w) => own.includes(w)); }) : [];
    return all.find((p) => fold(p.name) === fold(said)) || (close.length === 1 ? close[0] : undefined);
  }
  const KEYS = [...Object.keys(FIELDS), "addTags", "removeTags", "shippingProfile", "goesWith", "cost", "shelf", "editionName"];

  /**
   * The lines for one book's `set`. ctx = { db, get, book, productId, variantId, set, linkedHere, trusted }.
   * `trusted`: values the inventory app already holds, taken over as they are (the match job).
   */
  async function linesFor(ctx) {
    const { db, get, book, productId, variantId, set } = ctx;
    const name = text(book.title, 200);
    const own = { ...ctx, name };
    const lines = [];
    const shown = (line, show = plain) => ({ ...line, shown: { from: show(line.from), to: show(line.to) } });
    const push = (field, label, to, { show = plain, was, extra = {}, edition = "" } = {}) => {
      const line = { ...lineFor(book, productId, edition, field, to), label, ...extra };
      // An absent switch reads as what it means, so "off" on a book that never had it is no change.
      const before = was ? was(line.from) : line.from ?? (typeof to === "string" ? "" : null);
      if (JSON.stringify(before) === JSON.stringify(to)) return;
      lines.push(shown(line, was ? (v) => show(was(v)) : show));
    };

    if (variantId) {
      const wrong = KEYS.find((key) => set[key] !== undefined && !FIELDS[key]?.edition && !["editionName", "shelf"].includes(key));
      if (wrong) refuse("That belongs to the book, not to one edition.");
    } else if (set.editionName !== undefined) refuse(`Say which edition of ${name}.`);

    for (const [key, spec] of Object.entries(FIELDS)) {
      if (set[key] === undefined || (ctx.trusted && key === "isbn")) continue;
      push(spec.field, spec.label, spec.read(set[key], own), { show: spec.show, was: spec.was, edition: variantId });
    }
    if (set.isbn !== undefined && ctx.trusted) push("isbn", "ISBN", text(set.isbn, 40), { edition: variantId });

    // One switch turns the other off, as on the book's page.
    const turnedOn = (field) => lines.some((l) => l.field === field && l.to === true);
    if (turnedOn("preorder") && turnedOn("comingSoon")) refuse("A book is either on pre-order or coming soon, not both.");
    if (turnedOn("preorder") && book.comingSoon === true && set.comingSoon === undefined) push("comingSoon", FIELDS.comingSoon.label, false, { show: yesNo, was: (v) => v === true });
    if (turnedOn("comingSoon") && book.preorder === true && set.preorder === undefined) push("preorder", FIELDS.preorder.label, false, { show: yesNo, was: (v) => v === true });

    // The author's own profile follows the name, so the book is on the right person's page.
    if (set.author !== undefined && lines.some((l) => l.field === "subtitle")) {
      const people = (await get(db.collection("authors").limit(400))).docs.map((d) => [d.id, d.data()]);
      const match = people.find(([, a]) => fold(a.name) === fold(set.author));
      if ((match?.[0] || "") !== String(book.authorId || "")) push("authorId", "Author", match?.[0] || "", { extra: { quiet: true } });
    }

    if (set.addTags !== undefined || set.removeTags !== undefined) {
      const now = strings(book.tags), out = strings(set.removeTags).map(fold);
      const next = now.filter((t) => !out.includes(fold(t)));
      for (const raw of strings(set.addTags)) { const tag = text(raw, 60); if (tag && !next.some((t) => fold(t) === fold(tag))) next.push(tag); }
      if (next.length > MAX_TAGS) refuse(`A book can have up to ${MAX_TAGS} tags.`);
      if (next.length !== now.length || next.some((t, i) => t !== now[i])) push("tags", "Tags", next, { show: listed });
    }

    if (set.shippingProfile !== undefined) {
      notGift(own, "shipping");
      const all = (await get(db.collection("shipping-profiles").limit(100))).docs.map((d) => ({ id: d.id, name: text(d.data().name, 80) }));
      const found = ratesCalled(all, set.shippingProfile) || refuse(all.length ? `There are no shipping rates called ${text(set.shippingProfile, 60)}. The shop has ${all.map((p) => p.name).join(", ")}.` : "The shop has no named shipping rates yet.");
      push("shippingProfileId", "Shipping rates", found.id, { show: (id) => all.find((p) => p.id === id)?.name || "The usual rates" });
    }

    if (set.goesWith !== undefined) {
      const ids = [...new Set(strings(set.goesWith))];
      if (ids.length > 12) refuse("Choose up to 12 books to show beside it.");
      if (ids.includes(productId)) refuse(`${name} can't be shown beside itself.`);
      const names = new Map();
      for (const id of [...ids, ...strings(book.relatedBookIds)]) {
        const snap = /^[A-Za-z0-9_-]{1,128}$/.test(id) ? await get(db.collection("books").doc(id)) : null;
        if (snap?.exists) names.set(id, text(snap.data().title, 200)); else if (ids.includes(id)) refuse("There's no such book to show beside it.");
      }
      push("relatedBookIds", "Shown beside it", ids.length ? ids : null, { show: (v) => (Array.isArray(v) ? v.map((id) => names.get(id) || "A book that's gone").join(", ") || "None" : "Chosen by the shop itself") });
    }

    // Kept where shoppers can't read it.
    if (set.cost !== undefined || set.shelf !== undefined) {
      const at = PRIVATE(productId);
      const snap = await get(db.collection("books").doc(productId).collection("private").doc("admin"));
      const kept = snap.exists ? snap.data() : {};
      const edition = variantId ? editionsOf(book).find((v) => v.id === variantId) : null;
      const label = edition ? `${name}, ${text(edition.name ?? edition.title, 80)}` : name;
      const secret = (field, title, to, show, extra = {}) => {
        const from = kept[field] ?? null;
        if (JSON.stringify(from ?? (typeof to === "string" ? "" : null)) !== JSON.stringify(to)) lines.push(shown({ at, create: true, productId, variantId: "", field, from, to, label: title, product: label, ...extra }, show));
      };
      if (set.cost !== undefined) {
        const cost = money(set.cost), cash = (v) => (Number(v) > 0 ? `$${Number(v).toFixed(2)}` : "Not set");
        secret("costPrice", "What a copy costs you", cost, cash);
        // Inventory's own cost for this book wins in the profit figures, so the two are kept alike.
        const other = await get(db.collection("inventoryCosts").doc(productId));
        if (other.exists && other.data().costPrice !== cost) lines.push(shown({ at: `inventoryCosts/${productId}`, productId, variantId: "", field: "costPrice", from: other.data().costPrice ?? null, to: cost, label: "What a copy costs you", product: name, quiet: lines.some((l) => l.field === "costPrice") }, cash));
      }
      if (set.shelf !== undefined) {
        const shelf = text(set.shelf, 60);
        if (!variantId) secret("shelfLocation", "Shelf", shelf, plain);
        else secret("variantShelf", "Shelf", { ...(kept.variantShelf || {}), [variantId]: shelf }, (v) => plain(v?.[variantId]));
      }
    }

    if (set.editionName !== undefined) push("name", "Edition's name", text(set.editionName, 80) || refuse("An edition needs a name."), { edition: variantId });
    return lines;
  }

  /** New editions of one book, and editions taken off it. Each is one line holding the whole edition. */
  function editionLines({ book, productId, links, newId }, { add = [], remove = [] }) {
    const name = text(book.title, 200);
    const now = editionsOf(book), adding = Array.isArray(add) ? add : [], removing = [...new Set(strings(remove))];
    if (!adding.length && !removing.length) return [];
    if (book.productType === "giftCard") refuse(`${name} is a gift card. Its amounts are set on its own page.`);
    if (isBoxSet(book)) refuse(`${name} is a box set, so it has no editions.`);
    if (adding.length > 20) refuse("Add up to 20 editions at a time.");
    if (!now.length && links?.[productId]?._) refuse(`${name}'s stock comes from the inventory app as one count. Give it editions on its own page, then match each one in Inventory.`);
    if (!now.length && adding.length === 1) refuse(`${name} has no editions yet, and once it has one, shoppers choose between editions only. Give at least two, such as Standard and Signed.`);
    const names = new Set(now.filter((v) => !removing.includes(v.id)).map((v) => fold(v.name ?? v.title)));
    const lines = adding.map((raw) => {
      const title = text(raw?.name, 80) || refuse("Give each edition's name.");
      if (names.has(fold(title))) refuse(`${name} already has an edition called ${title}.`);
      names.add(fold(title));
      const price = money(raw.price ?? book.retailPrice ?? "");
      if (!price) refuse(`Give the price of ${title}.`);
      const stock = raw.stock === undefined ? 0 : count(raw.stock), weight = raw.weight === undefined ? String(book.weight || "") : weightText(raw.weight) ?? refuse("Give the weight in grams or kilos, such as 450 g.");
      const edition = { id: newId(), name: title, price, stock, stockLevel: stock, photoUrl: "", sku: text(raw.sku, 80), weight };
      return { productId, variantId: edition.id, field: "edition", from: null, to: edition, label: "New edition", product: `${name}, ${title}`, shown: { from: "", to: `$${price.toFixed(2)}, ${stock} ${stock === 1 ? "copy" : "copies"}` } };
    });
    for (const id of removing) {
      const at = now.findIndex((v) => v.id === id);
      if (at < 0) refuse("That edition isn't on the book any more.");
      const edition = now[at], title = text(edition.name ?? edition.title, 80);
      if (links?.[productId]?.[id]) refuse(`${name}, ${title} is matched to the inventory app. Unmatch it in Inventory first.`);
      lines.push({ productId, variantId: id, field: "edition", from: edition, to: null, place: at, label: "Edition", product: `${name}, ${title}`, shown: { from: `$${Number(edition.price || 0).toFixed(2)}, ${Number(edition.stockLevel ?? edition.stock) || 0} left`, to: "Taken off the book" } });
    }
    if (now.length && removing.length === now.length && !adding.length) refuse(`That would leave ${name} with no editions. Say what it should cost without them on its own page.`);
    return lines;
  }
  return { KEYS, linesFor, editionLines };
}

/** How many people would be emailed if this book stopped being "coming soon" (onBookRestocked in index.js). */
async function waitingFor(get, db, bookId) {
  const snap = await get(db.collection("stockAlerts").where("bookId", "==", bookId).limit(500));
  return snap.docs.filter((d) => ["waiting", "sending"].includes(d.data().status)).length;
}

/** One book's details for a look-up: only what is filled in, and what it costs when that was read too. */
function detailsOf(book, kept = {}, cost = null) {
  const out = {
    author: text(book.subtitle || book.authorName, 200), isbn: text(book.isbn, 40), barcode: text(book.barcode, 40), sku: text(book.sku, 80), format: text(book.format, 60), size: text(book.dimensions, 60), weight: text(book.weight, 40),
    pages: Number(book.pageCount) || 0, language: text(book.language, 60), publisher: text(book.publisher, 120), editionText: text(book.edition, 80), publicationDate: text(book.publishDate, 20), tags: strings(book.tags).slice(0, MAX_TAGS),
    featured: book.isFeatured === true, preorder: book.preorder === true, comingSoon: book.comingSoon === true, sellWhenSoldOut: book.allowBackorder === true,
    ...(book.trackInventory === true ? {} : { stockNotCounted: true }), ...(book.chargeTax === false ? { noSalesTax: true } : {}),
    customsDescription: text(book.customsDescription, 120), tariffCode: text(book.hsTariffNumber, 20), printedIn: text(book.customsOriginCountry, 2),
    shelf: text(kept.shelfLocation, 60), cost: Number(cost ?? kept.costPrice ?? book.costPrice) || 0, goesWith: strings(book.relatedBookIds),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
}

module.exports = { bookFields, detailsOf, waitingFor, validIsbn, publishDay, weightText, FORMATS };
