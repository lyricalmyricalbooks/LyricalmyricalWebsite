// The shop's change diary (Overview › Visitors › Changes): what changed on the shop and when, written by itself.
//
// The triggers that already watch books and shipping profiles (index.js, catalogChanged) hand each write here. One entry
// per thing, kind and Toronto day in `shopChanges/<day>_<thing>_<kind>`: `was` keeps the day's first values, `now` its
// last, so ten saves of one price are one entry. A part put back the same day stays with `was` equal to `now`, so a save
// that arrives late still lands right; readers leave it out (visitorChanges.ts, cleanDiary). Only what a shopper sees is kept: a price, a photo, a title, a delivery price, the order of the books. Admin-only, no personal data.
"use strict";

const { catalogUnitPrice } = require("./catalogPrice");
const { touchesCatalogFile } = require("./catalogVersion");

const COLLECTION = "shopChanges";
const MAX_PARTS = 40;
const text = v => String(v ?? "").trim().slice(0, 200);
const money = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const shopDay = at => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A photo's own address: a new link to the same file is not a new photo. */
const photoOf = p => (p && p.hidden === true ? "" : text(typeof p === "string" ? p : p && p.url).split("?")[0]);

/** The parts of two sets of values that differ, or null when none do. A part on one side only is left out. */
function moved(before, after, labels = {}) {
  const keys = Object.keys(after).filter(k => k in before && !same(before[k], after[k])).slice(0, MAX_PARTS);
  if (!keys.length) return null;
  const pick = of => Object.fromEntries(keys.map(k => [k, of[k] ?? null]));
  return { was: pick(before), now: pick(after), labels: Object.fromEntries(keys.filter(k => labels[k]).map(k => [k, labels[k]])) };
}

function pricesOf(book, at) {
  const prices = {}, labels = {}, main = money(catalogUnitPrice(book, null, at));
  const editions = Array.isArray(book.variants) ? book.variants.filter(v => v && v.id) : [];
  // A book sold only by edition has no price of its own on the shop.
  if (main !== null && !editions.length) prices.book = main;
  for (const v of editions) { const own = money(v.price); if (own !== null) { prices[`e_${v.id}`] = own; labels[`e_${v.id}`] = text(v.name); } }
  return { prices, labels };
}

/**
 * A dated sale starts and ends with nobody saving the book, so the admin reads those days from its dates. Once the
 * sale is taken off the book, or its dates or price change, they are written down here instead.
 */
function pastSaleDays(id, before, after, at) {
  const key = b => JSON.stringify([b.isOnSale === true, money(b.salePrice), text(b.saleStartsAt), text(b.saleEndsAt)]), sale = money(before.salePrice), full = money(before.retailPrice);
  if (before.isOnSale !== true || !(sale > 0) || (Array.isArray(before.variants) && before.variants.length) || key(before) === key(after)) return [];
  const one = (day, was, now) => (/^\d{4}-\d{2}-\d{2}$/.test(day) && day < shopDay(at) ? [{ kind: "price", thing: id, name: text(before.title), bookId: id, was: { book: was }, now: { book: now }, labels: {}, day }] : []);
  const end = text(before.saleEndsAt).slice(0, 10), next = /^\d{4}-\d{2}-\d{2}$/.test(end) ? new Date(Date.parse(`${end}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : "";
  return [...one(text(before.saleStartsAt).slice(0, 10), full, sale), ...one(next, sale, full)];
}

/** What a shopper would notice between two versions of a published book. Drafts, and a book going on sale or off, aren't changes. */
function bookChanges(id, before, after, at = new Date()) {
  const published = b => touchesCatalogFile(b, null);
  if (!published(before) || !published(after) || after.isTest === true) return [];
  const out = pastSaleDays(id, before, after, at), name = text(after.title), add = (kind, change, thing = id, called = name) => { if (change) out.push({ kind, thing, name: called, bookId: thing === id ? id : null, ...change }); };
  const was = pricesOf(before, at), now = pricesOf(after, at);
  add("price", moved(was.prices, now.prices, now.labels));
  const photos = b => (Array.isArray(b.photos) ? b.photos.map(photoOf).filter(Boolean) : []), old = photos(before), fresh = photos(after);
  add("photo", moved({ first: old[0] || "", all: old.join(" ").slice(0, 1500) }, { first: fresh[0] || "", all: fresh.join(" ").slice(0, 1500) }));
  add("title", moved({ title: text(before.title) }, { title: name }));
  if (!same(before.sortOrder, after.sortOrder)) add("order", { was: {}, now: {}, labels: {} }, "shop", "Shop page");
  return out;
}

/** Each delivery price and fee of a shipping profile, and its free-delivery line. */
function deliveryOf(profile) {
  const prices = {}, labels = {};
  for (const zone of Array.isArray(profile.zones) ? profile.zones : []) for (const rate of Array.isArray(zone && zone.rates) ? zone.rates : []) {
    const key = `${zone.id || zone.name}_${rate.id || rate.name}`, base = money(rate.base), type = rate.type || "flat", place = [zone.name || zone.region, zone.rates.length > 1 ? rate.name : ""].filter(Boolean).join(", ");
    if (base !== null) { prices[key] = base; labels[key] = text(place); }
    // The rest of what the rate charges (src/shared/shippingEngine.ts): only the part its type uses.
    const part = (id, value, words) => { prices[`${key}_${id}`] = value; labels[`${key}_${id}`] = text(`${place}, ${words}`); };
    part("additional", type === "flat" ? money(rate.additional) || 0 : 0, "each extra copy");
    part("perKg", type === "weight" ? money(rate.perKg) || 0 : 0, "each kilo");
    part("percent", type === "percent" ? money(rate.percent) || 0 : 0, "share of the order");
    part("handling", money(rate.handlingFee) || 0, "packing fee");
    part("freeOver", money(rate.freeOver) || null, "free over");
  }
  prices.free = money(profile.freeShippingOver); labels.free = "Free delivery over";
  prices.packing = money(profile.handlingFee) || 0; labels.packing = "Packing fee";
  return { prices, labels };
}
function profileChanges(id, before, after) {
  if (!before || !after) return [];
  const was = deliveryOf(before), now = deliveryOf(after), change = moved(was.prices, now.prices, now.labels);
  return change ? [{ kind: "delivery", thing: id, name: text(after.name) || "Delivery", bookId: null, ...change }] : [];
}

/**
 * One more change onto the day's entry for the same thing. Saves can arrive in any order, so the entry remembers the
 * times of its first and last, and keeps a part that is back as it was.
 */
function mergeEntry(entry, change, at) {
  const time = at.toISOString(), first = !!entry && time < (entry.from || entry.at), last = !entry || time >= entry.at;
  const was = first ? { ...entry.was, ...change.was } : { ...change.was, ...(entry ? entry.was : {}) }, now = last ? { ...(entry ? entry.now : {}), ...change.now } : { ...change.now, ...entry.now }, labels = { ...(entry ? entry.labels : {}), ...change.labels };
  return { kind: change.kind, name: change.name, bookId: change.bookId, was, now, labels, day: change.day || shopDay(at), from: !entry || first ? time : entry.from || entry.at, at: last ? time : entry.at };
}

async function writeDiary(db, changes, at = new Date()) {
  for (const change of changes) {
    const ref = db.collection(COLLECTION).doc(`${change.day || shopDay(at)}_${String(change.thing).replace(/\//g, "-")}_${change.kind}`);
    // Moving books about writes every one of them at once: the day's one entry needs no reading first.
    if (change.kind === "order") { await ref.set(mergeEntry(null, change, at)); continue; }
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref), entry = snap.exists ? snap.data() : null;
      // A day already written down was a save by hand: it says more than the sale's dates.
      if (change.day && entry) return;
      tx.set(ref, mergeEntry(entry, change, at));
    });
  }
}

/** Called by the book and shipping triggers. A diary that can't be written never stops what they are for. */
async function noteChange(db, source, event) {
  try {
    const before = event.data?.before?.data(), after = event.data?.after?.data(), id = Object.values(event.params || {})[0] || "", at = event.time ? new Date(event.time) : new Date();
    await writeDiary(db, source === "books" ? bookChanges(id, before, after, at) : source === "shipping-profiles" ? profileChanges(id, before, after) : [], at);
  } catch (err) { console.error("shopDiary: could not note a change:", err.message); }
}

module.exports = { COLLECTION, bookChanges, profileChanges, mergeEntry, writeDiary, noteChange };
