// Things that look wrong in either app (docs/agent-notes/assistant.md › Spotting trouble): plain checks on both apps' own
// records, no AI. Each has a `key` that stays the same for as long as the same thing is wrong, so the owner can say
// "stop mentioning it" (`adminSecrets/assistant.hushed`), and hears of it again only when it has changed.
//
//   { key, title, sub, action }   action as in the morning note (assistantNote.js)
const { shopDate } = require("./shared/preorder");
const { saleActive } = require("./shared/promotions");
const { plural, copiesOf, dayNo } = require("./assistantJobMath");

const STOPPED_FOR = 30, BEFORE = 90, ENOUGH = 6; // sold at least 6 in the 90 days before the last 30, then none
const VERY_GENEROUS = 50; // percent
const MAX_HUSHED = 200;
const SIGN = { CAD: "$", USD: "US$", EUR: "€", GBP: "£" };
const money = (amount, currency = "CAD") => `${SIGN[currency] ?? `${currency} `}${Number.isInteger(amount) ? amount : Number(amount).toFixed(2)}`;
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const cents = (value) => Math.round(value * 100) / 100;

const OPEN_INVENTORY = { label: "Open inventory", short: "Open", app: true };
const OPEN_BOOKS = { label: "Open Books", short: "Open", tab: "catalog" };

/** Checks on the inventory app's own books, from jobFacts (assistantInventory.js). Small enough to keep with the note. */
function inventoryTrouble(books, today) {
  const now = dayNo(today), out = [];
  for (const b of books) {
    const between = (from, to) => b.sales.filter((s) => { const ago = now - dayNo(s.date); return ago >= from && ago < to; }).reduce((n, s) => n + s.copies, 0);
    const before = between(STOPPED_FOR, STOPPED_FOR + BEFORE);
    if (b.price > 0 && b.unitCost > 0 && b.price < b.unitCost) {
      out.push({ key: `cost|${b.id}|${b.price}|${b.unitCost}`, title: `${b.title} sells for less than it cost`, sub: `${money(b.price, b.currency)} a copy, and each cost ${money(b.unitCost, b.currency)} to print`, action: OPEN_INVENTORY });
    }
    if (b.onHand !== null && b.onHand < 0) {
      out.push({ key: `minus|${b.id}|${b.onHand}`, title: `${b.title} is at minus ${-b.onHand}`, sub: "More left than ever came in, so a delivery is missing or a sale is in twice", action: OPEN_INVENTORY });
    }
    if (b.onHand > 0 && before >= ENOUGH && between(0, STOPPED_FOR) === 0) {
      out.push({ key: `quiet|${b.id}|${b.sales.map((s) => s.date).filter((d) => dayNo(d) <= now).sort().at(-1)}`, title: `${b.title} stopped selling`, sub: `${before} sold in the three months before, none in the last 30 days`, action: { label: "Look into it", short: "Look", ask: `${b.title} stopped selling: ${before} sold in the three months before, none in the last 30 days. What was different? Look at where it sold, its price and any sale or code, and suggest what to try.` } });
    }
    const ahead = b.sales.filter((s) => dayNo(s.date) > now + 1);
    if (ahead.length) {
      out.push({ key: `future|${b.id}|${ahead.map((s) => s.date).sort().at(-1)}`, title: `${plural(ahead.length, "sale")} of ${b.title} ${ahead.length === 1 ? "is" : "are"} dated in the future`, sub: "Counted nowhere until that day. The year is probably wrong", action: OPEN_INVENTORY });
    }
    for (const s of b.shops.filter((x) => x.over > 0)) {
      out.push({ key: `over|${b.id}|${s.shop.toLowerCase()}|${s.over}`, title: `${s.shop} sold more ${b.title} than you sent`, sub: `${copiesOf(s.over)} too many are counted as sold or returned there`, action: OPEN_INVENTORY });
    }
  }
  return out;
}

/** Checks on the website's own books and codes. `appBooks` = the inventory app's, with `unitCost`; `links` = which is which. */
function websiteTrouble({ books, codes, appBooks = [], links = {}, now }) {
  const today = shopDate(now), byId = new Map(appBooks.map((b) => [b.id, b])), out = [], bare = [];
  for (const [id, book] of books) {
    if (book.status !== "published" || book.productType === "giftCard") continue;
    const title = text(book.title, 200) || "A book with no name";
    const editions = (Array.isArray(book.variants) ? book.variants : []).filter(Boolean);
    const prices = editions.length ? editions.map((v) => ({ key: v.id, name: `${title}, ${text(v.name ?? v.title, 60)}`, price: Number(v.price) || 0, link: links[id]?.[v.id] })) : [{ key: "_", name: title, price: Number(book.retailPrice) || 0, link: links[id]?._ }];
    for (const p of prices) {
      if (!(p.price > 0)) { out.push({ key: `noprice|${id}|${p.key}`, title: `${p.name} has no price`, sub: "Shoppers can see its page but can't buy it", action: OPEN_BOOKS }); continue; }
      const cost = byId.get(p.link);
      const on = !editions.length && saleActive(book, now), sells = on ? Number(book.salePrice) : p.price;
      // Only like with like: the website sells in Canadian dollars.
      if (cost?.unitCost > 0 && cost.currency === "CAD" && sells < cost.unitCost) {
        out.push({ about: p.link, key: `webcost|${id}|${p.key}|${sells}|${cost.unitCost}`, title: `${p.name} sells for less than it cost`, sub: `${money(sells)} on the website${on ? " in its sale" : ""}, and each cost ${money(cost.unitCost)} to print`, action: OPEN_BOOKS });
      }
    }
    if (!editions.length && book.isOnSale && Number(book.salePrice) > 0 && Number(book.retailPrice) > 0 && Number(book.salePrice) >= Number(book.retailPrice)) {
      out.push({ key: `sale|${id}|${book.salePrice}|${book.retailPrice}`, title: `The sale on ${title} saves nothing`, sub: `${money(cents(Number(book.salePrice)))} in the sale, ${money(cents(Number(book.retailPrice)))} without it`, action: { label: "End the sale", short: "End", ask: `End the sale on ${title}.` } });
    }
    if (!(Array.isArray(book.photos) && book.photos.some(Boolean)) && !book.coverImage) {
      bare.push({ id, title });
    }
  }
  if (bare.length) {
    out.push({ key: `photo|${bare.map((b) => b.id).sort().join(",")}`.slice(0, 300), title: bare.length === 1 ? `${bare[0].title} has no photo` : `${bare.length} books have no photo`,
      sub: bare.length === 1 ? "Its page is live with an empty cover" : bare.slice(0, 3).map((b) => b.title).join(", ") + (bare.length > 3 ? ` and ${bare.length - 3} more` : ""), action: OPEN_BOOKS });
  }
  for (const d of codes) {
    if ((d.isActive ?? d.active) === false || !d.code || d.expiryDate || d.usageLimit) continue;
    if ((d.type || "percentage") !== "percentage" || !(Number(d.value) >= VERY_GENEROUS)) continue;
    if (d.startDate && String(d.startDate).slice(0, 10) > today) continue;
    const code = text(d.code, 40);
    out.push({ key: `code|${code}|${d.value}`, title: `The code ${code} takes ${d.value}% off and never ends`, sub: `Used ${plural(Number(d.usageCount) || 0, "time")} so far, by anyone who knows it`, action: { label: "End the code", short: "End", ask: `End the code ${code}.` } });
  }
  return out;
}

/** Both apps' findings as one list: a book sold under its cost on the website isn't named a second time for the app. */
const together = (inventory, website) => [...website, ...inventory.filter((t) => !(t.key.startsWith("cost|") && website.some((w) => w.about && t.key.startsWith(`cost|${w.about}|`))))];
const hushedOf = (own) => (Array.isArray(own?.hushed) ? own.hushed : []).filter((h) => h && typeof h.key === "string");
const stillLoud = (found, own) => { const quiet = new Set(hushedOf(own).map((h) => h.key)); return found.filter((t) => !quiet.has(t.key)); };

/** "Stop mentioning": kept with what it said, so the owner can put it back. Returns the whole list, newest first. */
async function hush({ db, now = () => new Date() }, { key, title }, quiet) {
  const ref = db.collection("adminSecrets").doc("assistant");
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const others = hushedOf(snap.exists ? snap.data() : {}).filter((h) => h.key !== key);
    const next = quiet && key ? [{ key: text(key, 300), title: text(title, 200), at: now().toISOString() }, ...others].slice(0, MAX_HUSHED) : others;
    tx.set(ref, { hushed: next }, { merge: true });
    return next;
  });
}

/** For the morning note: the first few by name, the rest behind one line. */
function troubleItems(found, most = 3) {
  const some = found.length > most ? found.slice(0, most - 1) : found;
  const items = some.map(({ key, title, sub, action }) => ({ id: `trouble-${key}`, title, sub, action, hush: key }));
  const rest = found.slice(some.length);
  if (rest.length) items.push({ id: "trouble", title: `${rest.length} more things look wrong`, sub: rest.slice(0, 2).map((t) => t.title).join(". "), action: { label: "See them all", short: "See", ask: "Show me everything that looks wrong in either app.", job: { job: "check" } } });
  return items;
}

module.exports = { inventoryTrouble, websiteTrouble, together, troubleItems, hushedOf, stillLoud, hush };
