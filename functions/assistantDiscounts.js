// Every kind of discount the Discounts screen can make, for the Assistant: a code to type or an offer that applies by
// itself; a percentage, an amount, free shipping, buy some get some, more off the more is spent, a free gift; for all
// books or some, with a least and a most, for certain customers, and a whole set of codes that each work once.
// The rules are the screen's own (shared/discountValidation.ts) and checkout checks every one again.
//
//   "discount.create" { code | title + automatic, type, value, …rules, startDate?, expiryDate?, usageLimit? }
//                     { howMany, codeStart?, … }   that many codes, each for one use
//   "discount.update" { code (or the offer's title), on?, …what changes }
"use strict";
const crypto = require("node:crypto");
const { shopDate } = require("./shared/preorder");
const { discountRecord } = require("./shared/discountRecord");
const { validateDiscountDraft } = require("./shared/discountValidation");
const { check } = require("./shared/edge");

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", MAX_SET = 200;
const KINDS = ["percentage", "fixed", "freeship", "bogo", "tiered", "gift"];
const fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const money = (value) => `$${Number.isInteger(Number(value)) ? Number(value) : Number(value).toFixed(2)}`;
const copies = (n) => `${n} ${Number(n) === 1 ? "copy" : "copies"}`;
const off = (type, value) => (type === "fixed" ? `${money(value)} off` : `${Number(value)}% off`);
const isOn = (d) => (d.isActive ?? d.active) !== false;
const isAutomatic = (d) => d.method === "automatic";
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const BLANK = {
  minOrderAmount: null, minQuantity: null, maxDiscountAmount: null, onePerCustomer: false, appliesTo: "all", selectedCategories: [], selectedProducts: [],
  allowedEmailDomains: "", allowedCustomerEmails: "", description: "", buyQuantity: null, getQuantity: null, getDiscountValue: null,
  tiers: null, method: "code", title: "", giftBookId: null, giftVariantId: null,
};
/** A whole discounts/{id} record, the same fields the Discounts screen writes (shared/discountRecord.ts). */
function discountDocument(data, at) {
  const record = { ...BLANK, ...data, isActive: true, usageCount: 0, createdAt: at, updatedAt: at };
  const checked = check(discountRecord, record);
  if (!checked.ok) throw new Error(`discount ${checked.error.path} has the wrong kind of value`);
  return record;
}

/** What shoppers get, in words. `names` = book ids to titles. */
function givesOf(d, names = {}) {
  if (d.type === "freeship") return "Free shipping";
  if (d.type === "bogo") return `Buy ${d.buyQuantity}, get ${d.getQuantity} ${Number(d.getDiscountValue) === 100 ? "free" : `at ${Number(d.getDiscountValue)}% off`}`;
  if (d.type === "tiered") return (d.tiers || []).map((t) => `${off(t.type || "percentage", t.value)} from ${money(t.minSpend)}`).join(", ");
  if (d.type === "gift") return `A free copy of ${names[d.giftBookId] || "a book"}`;
  return off(d.type, d.value);
}
const FOR = (d, names) => (d.appliesTo === "products" ? (d.selectedProducts || []).map((id) => names[id] || "a book no longer in the shop").join(", ") : d.appliesTo === "categories" ? `Books in ${(d.selectedCategories || []).join(", ")}` : "Every book");
/** The rules that can stand beside what it gives: field, name, how its value reads. */
const RULES = [
  ["minOrderAmount", "Smallest order", (v) => (v ? money(v) : "Any")], ["minQuantity", "Fewest copies", (v) => (v ? copies(v) : "Any")], ["maxDiscountAmount", "Takes off at most", (v) => (v ? money(v) : "No limit")],
  ["onePerCustomer", "Once per customer", (v) => (v ? "Yes" : "No")], ["allowedEmailDomains", "Only for email addresses ending in", (v) => v || "Anyone"], ["allowedCustomerEmails", "Only for", (v) => v || "Anyone"], ["description", "Your note", (v) => v || "None"],
];
const WHAT = ["value", "buyQuantity", "getQuantity", "getDiscountValue", "tiers", "giftBookId", "giftVariantId"], WHOM = ["appliesTo", "selectedCategories", "selectedProducts"];

/** `kit` = assistantActions.js's own helpers. `collectionsOf` = assistantRecords.js's. */
function discountActions({ refuse, text, isId, period, money: price, collectionsOf }) {
  const whole = (value, name, least = 1) => { const n = Number(value); if (value === "" || !Number.isInteger(n) || n < least) refuse(`Use a whole-number ${name} of at least ${least}.`); return n; };
  const amount = (value) => (value === null || Number(value) === 0 ? null : price(value));

  async function bookNames({ db, get }, ids) {
    const names = {}, books = {};
    for (const id of [...new Set(ids.filter(Boolean))]) {
      const snap = isId(id) ? await get(db.collection("books").doc(id)) : null;
      if (!snap?.exists) continue;
      books[id] = snap.data(); names[id] = text(snap.data().title, 200);
    }
    return { names, books };
  }

  /** The owner's words for it as the fields a discount keeps. Only what was said. */
  async function fieldsFrom(ctx, request, type) {
    const out = {};
    if (request.value !== undefined && !["percentage", "fixed"].includes(type)) { if (Number(request.value)) refuse("Only a percentage or an amount off has one amount."); }
    else if (request.value !== undefined) {
      out.value = price(request.value);
      if (!(out.value > 0) || (type === "percentage" && out.value > 100)) refuse("Give a discount above 0, and no more than 100 percent.");
    }
    if (type === "bogo") {
      if (request.buy !== undefined) out.buyQuantity = whole(request.buy, "number to buy");
      if (request.get !== undefined) out.getQuantity = whole(request.get, "number to get");
      if (request.getPercentOff !== undefined) out.getDiscountValue = Number(request.getPercentOff);
    }
    if (type === "tiered" && request.steps !== undefined) {
      out.tiers = (Array.isArray(request.steps) ? request.steps : []).map((s) => ({ minSpend: price(s?.from ?? 0), value: price(s?.off), type: s?.kind === "fixed" ? "fixed" : "percentage" })).sort((a, b) => a.minSpend - b.minSpend);
    }
    if (type === "gift" && request.giftBook !== undefined) {
      const id = text(request.giftBook, 128), { books } = await bookNames(ctx, [id]);
      if (!books[id]) refuse("There's no such book to give away.");
      const editions = (Array.isArray(books[id].variants) ? books[id].variants : []).filter(Boolean), said = fold(request.giftEdition);
      const edition = said ? editions.find((v) => v.id === request.giftEdition || fold(v.name) === said) : null;
      if (editions.length && !edition) refuse(`That book has editions. Say which to give: ${editions.map((v) => v.name).join(", ")}.`);
      Object.assign(out, { giftBookId: id, giftVariantId: edition?.id || null });
    }
    if (request.everyBook === true) Object.assign(out, { appliesTo: "all", selectedCategories: [], selectedProducts: [] });
    else if (Array.isArray(request.onlyBooks) && request.onlyBooks.length) {
      const ids = [...new Set(request.onlyBooks.map((b) => text(b, 128)))], { books } = await bookNames(ctx, ids);
      if (ids.some((id) => !books[id])) refuse("Use the ids of books from the book list.");
      Object.assign(out, { appliesTo: "products", selectedProducts: ids, selectedCategories: [] });
    } else if (Array.isArray(request.onlyCollections) && request.onlyCollections.length) {
      const snap = await ctx.get(ctx.db.collection("settings").doc("website")), all = collectionsOf(snap.exists ? snap.data() || {} : {});
      const chosen = request.onlyCollections.map((name) => all.find((c) => c.names.some((n) => fold(n) === fold(name))) || refuse(`There's no collection called ${text(name, 60)}. The shop has ${all.map((c) => c.name).join(", ")}.`));
      Object.assign(out, { appliesTo: "categories", selectedCategories: [...new Set(chosen.map((c) => c.name))], selectedProducts: [] });
    }
    if (request.minOrder !== undefined) out.minOrderAmount = amount(request.minOrder);
    if (request.minCopies !== undefined) out.minQuantity = Number(request.minCopies) === 0 ? null : whole(request.minCopies, "number of copies");
    if (request.most !== undefined) out.maxDiscountAmount = amount(request.most);
    if (request.oncePerCustomer !== undefined) out.onePerCustomer = request.oncePerCustomer === true;
    if (request.onlyEmailEndings !== undefined) {
      const ends = (Array.isArray(request.onlyEmailEndings) ? request.onlyEmailEndings : []).map((e) => fold(e).replace(/^@/, "")).filter(Boolean);
      if (ends.some((e) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(e))) refuse("Give the endings of email addresses, such as university.ca.");
      out.allowedEmailDomains = ends.join(", ");
    }
    if (request.onlyEmails !== undefined) {
      const people = (Array.isArray(request.onlyEmails) ? request.onlyEmails : []).map(fold).filter(Boolean);
      if (people.some((e) => !/^[^\s@,]+@[^\s@,]+\.[a-z]{2,}$/.test(e))) refuse("Give whole email addresses.");
      out.allowedCustomerEmails = people.join(", ");
    }
    if (request.note !== undefined) out.description = text(request.note, 300);
    return out;
  }
  /** The Discounts screen's own rules. A form keeps "" where a record keeps nothing. */
  function sound(record, now, giftBook, savedExpiry = "") {
    const form = { ...BLANK, value: 0, ...record };
    for (const key of ["minOrderAmount", "minQuantity", "maxDiscountAmount", "usageLimit", "startDate", "expiryDate"]) form[key] = form[key] ?? "";
    const wrong = Object.values(validateDiscountDraft(form, shopDate(now), [], giftBook, savedExpiry))[0];
    if (wrong) refuse(wrong.replace(/BOGO quantities must be at least 1 and the discount must be 0–100%/, "Give how many to buy, how many to get, and 1 to 100 percent off those"));
    if (isAutomatic(record) && (record.onePerCustomer || record.allowedEmailDomains || record.allowedCustomerEmails)) refuse("An offer that applies by itself can't tell customers apart. Use a code for that.");
  }
  const everyRow = async ({ db, get }) => (await get(db.collection("discounts").limit(1000))).docs.map((d) => [d.id, d.data()]);

  async function planDiscount(ctx, request) {
    const { db, now } = ctx, automatic = request.automatic === true, many = request.howMany !== undefined;
    const type = request.type === undefined && request.value !== undefined ? "percentage" : request.type;
    if (!KINDS.includes(type)) refuse(`A discount is one of ${KINDS.join(", ")}.`);
    const code = automatic || many ? "" : text(request.code, 40).toUpperCase();
    if (!automatic && !many && !/^[A-Z0-9_-]{3,32}$/.test(code)) refuse("Use 3 to 32 letters, numbers, hyphens or underscores for the code.");
    if (["percentage", "fixed"].includes(type) && request.value === undefined) refuse("Say how much it takes off.");
    const own = await fieldsFrom(ctx, type === "bogo" ? { buy: 1, get: 1, getPercentOff: 100, ...request } : request, type);
    const limit = request.usageLimit === undefined || request.usageLimit === null ? null : whole(request.usageLimit, "limit");
    const { start, end } = period(request.startDate, request.expiryDate, now);
    const data = { code, type, value: 0, ...own, ...(automatic ? { method: "automatic", title: text(request.title, 60) } : {}), startDate: start || null, expiryDate: end || null, usageLimit: many ? 1 : limit };
    const { names, books } = await bookNames(ctx, [data.giftBookId, ...(data.selectedProducts || [])]);
    sound({ ...data, code: many ? "SET" : code }, now, books[data.giftBookId]);
    const rows = await everyRow(ctx), taken = new Set(rows.map(([, d]) => String(d.code || "").toUpperCase()).filter(Boolean));
    if (code && taken.has(code)) refuse(`The code ${code} is already in use.`);
    if (automatic && rows.some(([, d]) => isAutomatic(d) && isOn(d) && fold(d.title) === fold(data.title))) refuse(`There's already an offer called ${data.title}.`);
    const plain = ["percentage", "fixed"].includes(type);
    const rules = [
      ...(automatic ? [["Applies", "By itself, no code to type"]] : []), ...(data.appliesTo && data.appliesTo !== "all" ? [["For", FOR(data, names)]] : []),
      ...RULES.filter(([field]) => data[field]).map(([field, label, show]) => [label, show(data[field])]),
    ];
    if (many) {
      const count = whole(request.howMany, "number of codes"), stem = text(request.codeStart, 20).toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (count > MAX_SET) refuse(`Up to ${MAX_SET} codes can be made at a time.`);
      const stamp = now.toISOString(), lines = [], codes = new Set();
      while (codes.size < count) { const next = `${stem ? `${stem}-` : ""}${Array.from({ length: stem ? 6 : 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("")}`; if (!taken.has(next)) codes.add(next); }
      for (const one of codes) {
        const at = `discounts/${db.collection("discounts").doc().id}`;
        lines.push({ at, path: [], productId: "", variantId: "", field: at, from: null, to: discountDocument({ ...data, code: one }, stamp), label: "Code", product: one, quiet: true });
      }
      const first = lines[0];
      delete first.quiet;
      Object.assign(first, { label: "Codes", product: "New", shown: { from: "", to: `${count}, each for one use, such as ${first.product}` } });
      return { lines, set: { count, gives: givesOf(data, names) }, says: [["Gives", givesOf(data, names)], ...rules, ...(start ? [["Starts", start]] : []), ["Ends", end || "No end date"]] };
    }
    const says = [...(plain ? [] : [["Gives", givesOf(data, names)]]), ...rules];
    return { lines: [], make: { type: "discount", data }, ...(says.length ? { says } : {}) };
  }

  async function planDiscountChange(ctx, request) {
    const { now } = ctx, wanted = fold(request.code);
    if (!wanted) refuse("Say which code.");
    const found = (await everyRow(ctx)).filter(([, d]) => fold(d.code || d.title) === wanted);
    if (!found.length) refuse(`There's no code called ${text(request.code, 40)}.`);
    const [id, discount] = found.find(([, d]) => isOn(d)) || found[0];
    const name = text(discount.code || discount.title, 60), current = { ...discount, isActive: isOn(discount) }, next = { ...current };
    const set = (field, to) => { if (!(same(current[field] ?? null, to)) && !((current[field] ?? null) === null && (to === "" || to === false || (Array.isArray(to) && !to.length)))) next[field] = to; };
    if (request.type !== undefined && request.type !== discount.type) refuse(`${name} can't become another kind of discount. End it and make a new one.`);
    for (const [field, to] of Object.entries(await fieldsFrom(ctx, request, discount.type || "percentage"))) set(field, to);
    if (request.title !== undefined && isAutomatic(discount)) set("title", text(request.title, 60));
    if (request.startDate !== undefined || request.expiryDate !== undefined) {
      const { start, end } = period(request.startDate ?? "", request.expiryDate ?? "", now);
      if (request.startDate !== undefined) set("startDate", start || null);
      if (request.expiryDate !== undefined) set("expiryDate", end || null);
      const first = String(next.startDate || "").slice(0, 10), last = String(next.expiryDate || "").slice(0, 10);
      if (first && last && last < first) refuse("The end date must be on or after the start date.");
    }
    if (request.usageLimit !== undefined) {
      const limit = request.usageLimit === null || request.usageLimit === 0 ? null : whole(request.usageLimit, "limit");
      const used = Number(discount.usageCount) || 0;
      if (limit !== null && limit <= used) refuse(`${name} was already used ${used} ${used === 1 ? "time" : "times"}. Give a higher limit, or switch it off.`);
      set("usageLimit", limit);
    }
    if (request.on !== undefined) {
      const ends = request.expiryDate !== undefined ? "" : String(discount.expiryDate || "").slice(0, 10);
      if (request.on === true && ends && ends < shopDate(now)) refuse(`${name} ended on ${ends}. Give it a new end date as well.`);
      set("isActive", request.on === true);
    }
    const moved = Object.keys(next).filter((field) => !same(current[field], next[field]));
    // Ending a code never waits for the rest of it to be in order.
    if (moved.some((f) => f !== "isActive")) {
      const { books } = await bookNames(ctx, [next.giftBookId]);
      sound({ type: "percentage", ...next }, now, books[next.giftBookId], String(discount.expiryDate || ""));
    }
    const { names } = await bookNames(ctx, [current.giftBookId, next.giftBookId, ...(current.selectedProducts || []), ...(next.selectedProducts || [])]);
    const line = (field, label, extra = {}) => ({ at: `discounts/${id}`, productId: "", variantId: "", field, from: current[field] ?? null, to: next[field] ?? null, label, product: name, ...extra });
    /** One row for what is kept in several fields. */
    const group = (fields, label, say) => { const own = moved.filter((f) => fields.includes(f)); return own.map((field, i) => line(field, label, i ? { quiet: true } : { shown: { from: say(current, names), to: say(next, names) } })); };
    const plain = ["percentage", "fixed", undefined].includes(discount.type);
    const lines = [
      ...(plain ? (moved.includes("value") ? [line("value", "Takes off", { kind: discount.type || "percentage" })] : []) : group(WHAT, "Gives", givesOf)),
      ...group(["title"], "Name", (d) => d.title || "None"), ...group(WHOM, "For", FOR),
      ...RULES.filter(([field]) => moved.includes(field)).map(([field, label, show]) => line(field, label, { shown: { from: show(current[field]), to: show(next[field]) } })),
      ...[["startDate", "Starts"], ["expiryDate", "Ends"], ["usageLimit", "Can be used"], ["isActive", "Working"]].filter(([field]) => moved.includes(field)).map(([field, label]) => line(field, label)),
    ];
    return { lines, name, automatic: isAutomatic(discount) };
  }
  function changeSummary({ lines, name, automatic }) {
    const on = lines.find((l) => l.field === "isActive"), what = automatic ? "offer" : "code";
    if (on) return on.to ? `Switch the ${what} ${name} back on` : `End the ${what} ${name}`;
    return lines.length === 1 && lines[0].field === "expiryDate" ? `New end date for the ${what} ${name}` : `Change the ${what} ${name}`;
  }
  const makeSummary = ({ make, set }) => (set ? `Make ${set.count} codes: ${set.gives.replace(/^./, (c) => c.toLowerCase())}` : make.data.method === "automatic" ? `Start the offer ${make.data.title}` : `Make the code ${make.data.code}`);

  return {
    "discount.create": { plan: planDiscount, log: "campaigns", together: true, summary: makeSummary },
    "discount.update": { plan: planDiscountChange, log: "campaigns", together: true, summary: changeSummary },
  };
}

/** Every discount as the AI may see it. Whose addresses it is for stays out. */
async function discountsForAi({ db }) {
  const [snap, books] = await Promise.all([db.collection("discounts").limit(300).get(), db.collection("books").limit(400).get()]);
  const names = Object.fromEntries(books.docs.map((d) => [d.id, String(d.data().title || "").slice(0, 200)]));
  const all = snap.docs.map((d) => d.data()).filter((d) => d.code || d.title);
  // A set of single-use codes would bury the rest: those still unused are counted, not listed.
  const single = all.filter((d) => Number(d.usageLimit) === 1 && /-[A-Z0-9]{6}$|^[A-Z0-9]{8}$/.test(String(d.code || "")));
  const row = (d) => ({
    ...(isAutomatic(d) ? { offer: String(d.title).slice(0, 60), appliesByItself: true } : { code: String(d.code || d.title).slice(0, 40) }), type: d.type || "percentage", value: d.value ?? 0, gives: givesOf(d, names), on: isOn(d),
    starts: d.startDate || "", ends: d.expiryDate || "", used: Number(d.usageCount) || 0, limit: d.usageLimit ?? null, ...(d.appliesTo && !["all", "catalog"].includes(d.appliesTo) ? { for: FOR(d, names) } : {}),
    ...Object.fromEntries([["minOrder", d.minOrderAmount], ["minCopies", d.minQuantity], ["most", d.maxDiscountAmount], ["oncePerCustomer", d.onePerCustomer], ["onlyEmailEndings", d.allowedEmailDomains], ["onlySomeCustomers", !!d.allowedCustomerEmails]].filter(([, v]) => v)),
  });
  return [...all.filter((d) => !single.includes(d) || single.length < 10).map(row), ...(single.length >= 10 ? [{ singleUseCodes: single.length, used: single.filter((d) => Number(d.usageCount)).length }] : [])];
}

module.exports = { discountActions, discountDocument, discountsForAi, givesOf, KINDS, ALPHABET, MAX_SET };
